//! A dedicated, full-duplex stdio connection. EOF releases even an idle registration.
use echo_client::Client;
use echo_protocol::workshop::{ProviderControl, ProviderEvent, ProviderMessage};
use std::io::{self, BufRead, Read};
use tokio::sync::mpsc;

pub(super) async fn run(client: &Client, app: &str) -> io::Result<()> {
    if !client
        .status()
        .await?
        .workspace
        .is_some_and(|caps| caps.workshop_app_providers)
    {
        return Err(io::Error::new(
            io::ErrorKind::Unsupported,
            "请更新独立 Core 以注册应用提供方。",
        ));
    }
    let (send, mut lines) = mpsc::channel(1);
    std::thread::Builder::new()
        .name("echo-provider-stdin".into())
        .spawn(move || {
            let mut input = io::stdin().lock();
            loop {
                let mut line = Vec::new();
                let limit = echo_protocol::frame::MAX_FRAME;
                let result = match (&mut input)
                    .take(limit as u64 + 1)
                    .read_until(b'\n', &mut line)
                {
                    Ok(0) => break,
                    Ok(n) if n > limit => Err(io::Error::new(
                        io::ErrorKind::InvalidData,
                        "Provider line exceeds 512 KiB",
                    )),
                    Ok(_) => Ok(line),
                    Err(e) => Err(e),
                };
                let stop = result.is_err();
                if send.blocking_send(result).is_err() || stop {
                    break;
                }
            }
        })?;
    let manifest = lines
        .recv()
        .await
        .ok_or_else(|| io::Error::other("Expected provider manifest"))??;
    let (mut events, mut replies) = client
        .register_workshop_app(app, serde_json::from_slice(&manifest)?)
        .await?;
    super::write_line(br#"{"type":"ready"}"#.to_vec())?;
    let output = async {
        loop {
            let event = events.next().await?;
            super::write_line(serde_json::to_vec(&event)?)?;
            if matches!(event, ProviderEvent::Released) {
                return Ok(());
            }
        }
    };
    let input = async {
        while let Some(line) = lines.recv().await {
            match serde_json::from_slice(&line?)? {
                ProviderMessage::Reply(reply) => replies.send(reply).await?,
                ProviderMessage::Control(ProviderControl::Release) => {
                    replies.release().await?;
                    return std::future::pending().await; // Output completes on the Core acknowledgement.
                }
            }
        }
        Ok(())
    };
    tokio::select! { result = output => result, result = input => result }
}
