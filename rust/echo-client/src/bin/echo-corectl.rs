#[path = "echo_corectl/owner.rs"]
mod owner;
#[path = "echo_corectl/sdk.rs"]
mod sdk;

use std::{
    env, io,
    path::{Path, PathBuf},
    process::ExitCode,
};

use echo_client::Client;
use echo_protocol::{Action, Category, MAIN_ZONE, SECOND_ZONE, WorkspaceRequest};
use serde_json::{Value, json};

const USAGE: &str = "\
Usage: echo-corectl [--db DATABASE] [--zone 1|2] COMMAND
       echo-corectl DATABASE [--zone 1|2] COMMAND

Library and playback
  search [--page N] [TEXT]      List matching tracks and their IDs as JSON
  play TRACK_ID...             Play tracks in the given order
  play-first TEXT              Play the first playable search result
  status | queue               Read the current playback status or queue
  pause | resume | stop | next | previous
  remove INDEX                 Remove a zero-based queue index

Outputs and playlists
  outputs                      List outputs and their IDs as JSON
  output DEVICE_ID              Select an output by ID
  playlists [--page N] [TEXT]   List local playlists and their IDs as JSON
  playlist-export ID FILE       Export a local playlist, e.g. to .m3u8

Core and Workshop
  shutdown                     Shut down the Core from zone 1
  workshop list | workshop invoke PLUGIN COMMAND [JSON]
  sdk APP describe | call METHOD [JSON] | session | watch | watch-discovery [--reconnect] | provide
  owner describe | session | watch-workspace | watch-signal-levels
  owner scan JSON | album-loudness ID [--force] | track-tags INPUT OUTPUT

The database defaults to ECHO_GPUI_DB or the configured ECHO GPUI profile.
Commands connect to a running local Core. Errors go to stderr with a nonzero exit status.";

#[tokio::main(flavor = "current_thread")]
async fn main() -> ExitCode {
    if let Err(error) = run().await {
        eprintln!("echo-corectl: {error}");
        return ExitCode::FAILURE;
    }
    ExitCode::SUCCESS
}

async fn run() -> io::Result<()> {
    let mut args = env::args_os().skip(1).peekable();
    if args.peek().is_none()
        || args
            .peek()
            .is_some_and(|arg| arg == "--help" || arg == "-h")
    {
        println!("{USAGE}");
        return Ok(());
    }
    let database = match args.peek().and_then(|arg| arg.to_str()) {
        Some("--db") => {
            args.next();
            Some(PathBuf::from(
                args.next()
                    .filter(|arg| !arg.is_empty())
                    .ok_or_else(|| io::Error::other("--db requires a database path"))?,
            ))
        }
        Some(
            "--zone" | "status" | "queue" | "outputs" | "output" | "search" | "play" | "play-first"
            | "pause" | "resume" | "stop" | "next" | "previous" | "remove" | "shutdown"
            | "playlists" | "playlist-export" | "workshop" | "sdk" | "owner",
        ) => None,
        _ => args.next().map(PathBuf::from),
    };
    let args = args
        .map(|arg| arg.into_string().map_err(|_| io::Error::other(USAGE)))
        .collect::<io::Result<Vec<_>>>()?;
    let words = args.iter().map(String::as_str).collect::<Vec<_>>();
    let (zone, command) = match words.as_slice() {
        ["--zone", "1", rest @ ..] => (MAIN_ZONE, rest),
        ["--zone", "2", rest @ ..] => (SECOND_ZONE, rest),
        ["--zone", ..] => return Err(io::Error::other("--zone requires 1 or 2")),
        other => (MAIN_ZONE, other),
    };
    if matches!(command, ["--help" | "-h"]) {
        println!("{USAGE}");
        return Ok(());
    }
    let database = match database.or_else(echo_protocol::database_override) {
        Some(database) => database,
        None => {
            let default = echo_protocol::default_database();
            echo_protocol::profile::selected_folder(&default)?
                .map_or(default, |folder| folder.join("library.sqlite"))
        }
    };
    let client = Client::new(database).in_zone(zone);
    let action = match command {
        ["sdk", app, args @ ..] => return sdk::run(&client, app, args).await,
        ["owner", args @ ..] => return owner::run(&client, args).await,
        ["workshop", "list"] => return print(json!(client.list_workshop_commands().await?)),
        ["workshop", "invoke", plugin, name, args @ ..] if args.len() <= 1 => {
            let input = args
                .first()
                .map(|raw| serde_json::from_str(raw))
                .transpose()?
                .unwrap_or(Value::Null);
            let caller = format!("echo.corectl.{}", std::process::id());
            return print(
                client
                    .invoke_workshop_command(&caller, plugin, name, input)
                    .await?,
            );
        }
        ["status"] => return print(json!(client.status().await?)),
        ["shutdown"] if zone == MAIN_ZONE => return client.shutdown().await,
        ["queue"] => return print(json!(client.queue(1, None).await?)),
        ["search" | "playlists", args @ ..] => {
            let category = if command[0] == "search" {
                Category::Songs
            } else {
                Category::Playlists
            };
            let (page, text) = search_args(args)?;
            return print(json!(client.catalog(category, None, page, text).await?));
        }
        ["playlist-export", id, file] => {
            // Interpret relative paths in the caller's working directory.
            let path = std::path::absolute(Path::new(file))?;
            let operation = json!({"ExportLocalPlaylistById": [id, path]});
            let tracks = client
                .workspace(WorkspaceRequest::Library { operation }, None)
                .await?;
            return print(json!({"tracks": tracks, "path": path}));
        }
        ["outputs"] | ["output", _] => {
            let operation = match command {
                ["output", id] => json!({"SelectDevice": {"id": id}}),
                _ => json!("Devices"),
            };
            return print(
                client
                    .workspace(WorkspaceRequest::Output { operation }, None)
                    .await?,
            );
        }
        ["play", ids @ ..] if !ids.is_empty() => Action::Play {
            ids: ids.iter().map(|id| (*id).to_owned()).collect(),
            index: 0,
        },
        ["play-first", query @ ..] => Action::Play {
            ids: vec![first_track(&client, query.join(" ")).await?],
            index: 0,
        },
        ["pause"] => Action::Pause,
        ["resume"] => Action::Resume,
        ["stop"] => Action::Stop,
        ["next"] => Action::Next,
        ["previous"] => Action::Previous,
        ["remove", index] => Action::RemoveQueueItem {
            index: index
                .parse()
                .map_err(|_| io::Error::other("expected zero-based queue index"))?,
        },
        _ => return Err(io::Error::other(USAGE)),
    };
    client
        .submit(&client.status().await?, action)
        .await?
        .complete()
        .await
}

fn search_args(args: &[&str]) -> io::Result<(u32, String)> {
    let (page, text) = match args {
        ["--page", page, text @ ..] => (
            page.parse()
                .ok()
                .filter(|page| (1..=100_000).contains(page))
                .ok_or_else(|| io::Error::other("--page requires a number from 1 to 100000"))?,
            text,
        ),
        ["--page"] => return Err(io::Error::other("--page requires a page number")),
        _ => (1, args),
    };
    Ok((page, text.strip_prefix(&["--"]).unwrap_or(text).join(" ")))
}

async fn first_track(client: &Client, text: String) -> io::Result<String> {
    if text.trim().is_empty() {
        return Err(io::Error::other("play-first requires a search query"));
    }
    for page in 1..=100_000 {
        let result = client
            .catalog(Category::Songs, None, page, text.clone())
            .await?;
        if let Some(track) = result.entries.into_iter().find(|track| track.playable) {
            return Ok(track.id);
        }
        if !result.has_next {
            break;
        }
    }
    Err(io::Error::new(
        io::ErrorKind::NotFound,
        "no playable track matched the search",
    ))
}

fn print(value: Value) -> io::Result<()> {
    println!("{}", serde_json::to_string_pretty(&value)?);
    Ok(())
}
