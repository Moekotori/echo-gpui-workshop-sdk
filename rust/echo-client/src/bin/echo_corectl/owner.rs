//! Same-user Core operations for applications acting on behalf of the local owner.
use std::{
    fs::{self, File, OpenOptions},
    future::pending,
    io::{self, BufRead, Read, Write},
};

use echo_client::{Client, WorkspaceUpdate};
use echo_protocol::{
    AlbumLoudnessEvent, Boundary, Command, CommandId, Error, Target, WorkspaceRequest, frame,
};
use serde::Deserialize;
use serde_json::{Value, json};

use super::sdk::write_line;

const MAX_OWNER_LINE: usize = frame::MAX_WORKSPACE_CONTROL + 8192;

#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
enum Request {
    Describe,
    Status,
    Workspace {
        request: WorkspaceRequest,
        target: Option<Target>,
    },
    Submit {
        command: Command,
    },
    Control {
        id: CommandId,
        target: Target,
        expected: Boundary,
        control: Value,
    },
    HistoryExport {
        query: Value,
        labels: Value,
    },
    ShareLibrary,
    Shutdown {
        target: Target,
    },
}

impl Request {
    async fn execute(self, client: &Client) -> io::Result<Value> {
        Ok(match self {
            Self::Describe => describe(client).await?,
            Self::Status => serde_json::to_value(client.status().await?)?,
            Self::Workspace { request, target } => {
                if matches!(request, WorkspaceRequest::Subscribe { .. }) {
                    return Err(io::Error::new(
                        io::ErrorKind::InvalidInput,
                        "use owner watch-workspace to subscribe",
                    ));
                }
                client.workspace(request, target).await?
            }
            Self::Submit { command } => {
                let accepted = client.submit_command(command).await?;
                let id = accepted.id;
                accepted.complete().await?;
                json!({ "id": id })
            }
            Self::Control {
                id,
                target,
                expected,
                control,
            } => {
                let payload = frame::encode_workspace_control(&control)?;
                client
                    .submit_workspace(id, target, expected, &payload)
                    .await?
                    .complete()
                    .await?;
                json!({ "id": id })
            }
            Self::HistoryExport { query, labels } => {
                Value::String(client.history_export(query, labels).await?)
            }
            Self::ShareLibrary => json!({ "port": client.share_library().await? }),
            Self::Shutdown { target } => {
                client.shutdown_target(target).await?;
                Value::Null
            }
        })
    }
}

pub(super) async fn run(client: &Client, args: &[&str]) -> io::Result<()> {
    match args {
        ["describe"] => write_line(serde_json::to_vec(&describe(client).await?)?),
        ["session"] => session(client).await,
        ["watch-workspace"] => watch_workspace(client).await,
        ["watch-signal-levels"] => watch_levels(client).await,
        ["scan", task] => {
            let mut failure = None;
            client
                .workspace_scan(serde_json::from_str(task)?, pending(), |mut event| {
                    write_line(serde_json::to_vec(&event)?)?;
                    let Some(finished) = event.get_mut("Finished") else {
                        return Ok(false);
                    };
                    failure =
                        serde_json::from_value::<Result<Value, String>>(finished.take())?.err();
                    Ok(true)
                })
                .await?;
            failure.map_or(Ok(()), |message| Err(io::Error::other(message)))
        }
        ["album-loudness", id] | ["album-loudness", id, "--force"] => {
            let mut events = client
                .workspace_album_loudness((*id).into(), args.len() == 3)
                .await?;
            loop {
                let event: AlbumLoudnessEvent = serde_json::from_value(events.next().await?)?;
                write_line(serde_json::to_vec(&event)?)?;
                if let AlbumLoudnessEvent::Finished(result) = event {
                    return result.map(drop).map_err(io::Error::other);
                }
            }
        }
        ["track-tags", input, output] => track_tags(client, input, output).await,
        _ => Err(io::Error::new(io::ErrorKind::InvalidInput, super::USAGE)),
    }
}

async fn describe(client: &Client) -> io::Result<Value> {
    let snapshot = client.require_workspace().await?;
    Ok(json!({
        "protocol": 1,
        "workspace": snapshot.workspace,
        "target": snapshot.target,
        "operations": ["describe", "status", "workspace", "submit", "control", "history_export", "share_library", "shutdown"],
        "streams": ["watch-workspace", "watch-signal-levels", "scan", "album-loudness"],
        "binary": ["track-tags"],
        "maxRequestBytes": MAX_OWNER_LINE,
    }))
}

async fn session(client: &Client) -> io::Result<()> {
    client.require_workspace().await?;
    let mut input = io::stdin().lock();
    let mut line = Vec::new();
    loop {
        line.clear();
        if (&mut input)
            .take((MAX_OWNER_LINE + 1) as u64)
            .read_until(b'\n', &mut line)?
            == 0
        {
            return Ok(());
        }
        if line.len() > MAX_OWNER_LINE {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "owner request exceeds the size limit",
            ));
        }
        let result = match serde_json::from_slice::<Request>(&line) {
            Ok(request) => request.execute(client).await,
            Err(error) => Err(io::Error::new(io::ErrorKind::InvalidInput, error)),
        };
        let reply = match result {
            Ok(value) => json!({ "value": value }),
            Err(error) => {
                let code = error
                    .get_ref()
                    .and_then(|source| source.downcast_ref::<Error>())
                    .map(|error| error.code);
                json!({ "error": error.to_string(), "code": code })
            }
        };
        write_line(serde_json::to_vec(&reply)?)?;
    }
}

async fn watch_workspace(client: &Client) -> io::Result<()> {
    let mut updates = client.workspace_subscribe_updates().await?;
    loop {
        let value = match updates.next_update().await? {
            WorkspaceUpdate::Quit => return Ok(()),
            WorkspaceUpdate::Snapshot(value) => json!({ "type": "snapshot", "value": value }),
            WorkspaceUpdate::Progress { position_ms } => {
                json!({ "type": "progress", "position_ms": position_ms })
            }
        };
        write_line(serde_json::to_vec(&value)?)?;
    }
}

async fn watch_levels(client: &Client) -> io::Result<()> {
    let mut updates = client.subscribe_signal_levels().await?;
    loop {
        write_line(serde_json::to_vec(&updates.next().await?)?)?;
    }
}

async fn track_tags(client: &Client, input: &str, output: &str) -> io::Result<()> {
    let mut payload = Vec::new();
    File::open(input)?
        .take((frame::MAX_TAG_PAYLOAD + 1) as u64)
        .read_to_end(&mut payload)?;
    frame::validate_tag_size(payload.len())?;
    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(output)?;
    let result = async { file.write_all(&client.track_tags(&payload).await?) }.await;
    drop(file);
    if result.is_err() {
        let _ = fs::remove_file(output);
    }
    result
}
