use super::{Client, DiscoverySubscription};
use echo_protocol::workshop::DiscoverySnapshot;
use std::{io, time::Duration};

/// A demand-driven registry watch. Reconnection always starts with a full snapshot.
pub struct DiscoveryWatch {
    client: Client,
    subscription: Option<DiscoverySubscription>,
    reconnect: bool,
}

impl Client {
    pub fn watch_workshop_discovery(&self, reconnect: bool) -> DiscoveryWatch {
        DiscoveryWatch {
            client: self.clone(),
            subscription: None,
            reconnect,
        }
    }
}

impl DiscoveryWatch {
    pub async fn next(&mut self) -> io::Result<DiscoverySnapshot> {
        let mut delay = Duration::from_millis(200);
        loop {
            // Keep the socket local to this read so cancelling a partially read
            // frame drops the socket. A later read starts from a fresh directory.
            let result = async {
                let mut stream = match self.subscription.take() {
                    Some(stream) => stream,
                    None => self.client.subscribe_workshop_discovery().await?,
                };
                let snapshot = stream.next().await?;
                self.subscription = Some(stream);
                Ok(snapshot)
            }
            .await;
            match result {
                Err(error) if self.reconnect && transient(&error) => {
                    tokio::time::sleep(delay).await;
                    delay = (delay * 2).min(Duration::from_secs(5));
                }
                other => return other,
            }
        }
    }
}

fn transient(error: &io::Error) -> bool {
    use io::ErrorKind::*;
    matches!(
        error.kind(),
        NotFound
            | ConnectionRefused
            | ConnectionReset
            | ConnectionAborted
            | NotConnected
            | BrokenPipe
            | UnexpectedEof
            | TimedOut
            | Interrupted
    ) || error
        .get_ref()
        .and_then(|e| e.downcast_ref::<echo_protocol::Error>())
        .is_some_and(|e| {
            matches!(
                e.code,
                echo_protocol::ErrorCode::WrongTarget | echo_protocol::ErrorCode::Busy
            )
        })
}
