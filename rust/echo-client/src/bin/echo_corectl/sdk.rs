//! Line-delimited JSON for external applications. A session serves requests in order.
#[path = "provide.rs"]
mod provide;

use echo_client::Client;
use serde_json::{Value, json};
use std::io::{self, BufRead, Read, Write};

pub(super) async fn run(client: &Client, app: &str, args: &[&str]) -> io::Result<()> {
    if matches!(args, ["watch-discovery"] | ["watch-discovery", "--reconnect"]) {
        return watch_discovery(client, args.len() == 2).await;
    }
    if args == ["provide"] {
        return provide::run(client, app).await;
    }
    if args != ["watch"]
        && !client
            .status()
            .await?
            .workspace
            .is_some_and(|caps| caps.workshop_controller)
    {
        return Err(io::Error::new(
            io::ErrorKind::Unsupported,
            "请更新独立 Core 以使用外部应用 SDK。",
        ));
    }
    match args {
        ["describe"] => super::print(
            client
                .workshop_host(app, "host.describe", Value::Null)
                .await?,
        ),
        ["call", method, payload @ ..] if payload.len() <= 1 => {
            let input = payload
                .first()
                .map(|s| serde_json::from_str(s))
                .transpose()?
                .unwrap_or(Value::Null);
            super::print(client.workshop_host(app, method, input).await?)
        }
        ["session"] => session(client, app).await,
        ["watch"] => {
            let mut subscription = client.subscribe().await?;
            loop {
                write_line(serde_json::to_vec(&subscription.next().await?)?)?;
            }
        }
        _ => Err(io::Error::other(super::USAGE)),
    }
}

async fn session(client: &Client, app: &str) -> io::Result<()> {
    let mut input = io::stdin().lock();
    let mut line = Vec::new();
    let limit = echo_protocol::frame::MAX_FRAME;
    loop {
        line.clear();
        if (&mut input)
            .take(limit as u64 + 1)
            .read_until(b'\n', &mut line)?
            == 0
        {
            return Ok(());
        }
        if line.len() > limit {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "SDK request exceeds the Core frame limit",
            ));
        }
        let response = match serde_json::from_slice::<Value>(&line) {
            Ok(mut request) if request["method"].is_string() => {
                let payload = request.get_mut("input").map_or(Value::Null, Value::take);
                let method = request["method"].as_str().unwrap();
                match client.workshop_host(app, method, payload).await {
                    Ok(result) => json!({"value": result}),
                    Err(e) => json!({"error": e.to_string()}),
                }
            }
            _ => json!({"error": "Expected a JSON object with a method string"}),
        };
        write_line(serde_json::to_vec(&response)?)?;
    }
}

pub(super) fn write_line(mut bytes: Vec<u8>) -> io::Result<()> {
    let mut out = io::stdout().lock();
    bytes.push(b'\n');
    out.write_all(&bytes)?;
    out.flush()
}

// A newline requests one update. Watching stdin separately releases the IPC slot
// when an application exits while waiting for an idle registry to change.
async fn watch_discovery(client: &Client, reconnect: bool) -> io::Result<()> {
    let mut changes = client.watch_workshop_discovery(reconnect);
    let (demand, mut requests) = tokio::sync::mpsc::channel(1);
    let (exited, mut closed) = tokio::sync::oneshot::channel();
    std::thread::Builder::new()
        .name("echo-discovery-stdin".into())
        .spawn(move || {
            let mut input = io::stdin().lock();
            let mut byte = [0];
            while input.read_exact(&mut byte).is_ok() && byte == [b'\n'] {
                if demand.blocking_send(()).is_err() {
                    break;
                }
            }
            let _ = exited.send(());
        })?;
    while requests.recv().await.is_some() {
        tokio::select! {
            _ = &mut closed => break,
            result = changes.next() => write_line(serde_json::to_vec(&result?)?)?,
        }
    }
    Ok(())
}
