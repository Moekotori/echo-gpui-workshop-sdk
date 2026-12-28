mod discovery;
pub use discovery::DiscoveryWatch;

use std::{future::Future, io, time::Duration};

use echo_protocol::{
    Operation, Response, WorkspaceRequest, frame,
    workshop::{Call, CommandDescriptor, Commands, Source},
};
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    time::timeout,
};

use super::{Client, Stream, deadline, invalid_response, response};

pub struct Connection(Stream);

impl Client {
    /// Invoke a public Workshop host method in this client's zone. Discover methods
    /// and limits with host.describe. The app ID identifies the caller to services.
    pub async fn workshop_host(
        &self,
        app: &str,
        method: &str,
        input: serde_json::Value,
    ) -> io::Result<serde_json::Value> {
        self.workspace(
            WorkspaceRequest::WorkshopHost {
                app: app.into(),
                method: method.into(),
                input,
            },
            None,
        )
        .await
    }

    /// Discover commands registered by plugins running in the local Core.
    pub async fn list_workshop_commands(&self) -> io::Result<Vec<CommandDescriptor>> {
        let request = WorkspaceRequest::WorkshopCommands {
            caller: String::new(),
            action: Commands::List,
        };
        serde_json::from_value(self.workspace(request, None).await?).map_err(|_| invalid_response())
    }

    /// Use a stable, distinct caller ID for the app. Commands may modify data and are sent once.
    pub async fn invoke_workshop_command(
        &self,
        caller: &str,
        plugin: &str,
        command: &str,
        input: serde_json::Value,
    ) -> io::Result<serde_json::Value> {
        self.workspace(
            WorkspaceRequest::WorkshopCommands {
                caller: caller.into(),
                action: Commands::Invoke {
                    plugin_id: plugin.into(),
                    command_id: command.into(),
                    input,
                },
            },
            None,
        )
        .await
    }

    pub async fn serve_workshop_sources(
        &self,
        plugin: String,
        sources: Vec<Source>,
    ) -> io::Result<Connection> {
        self.serve_desktop_sources(plugin, sources, false).await
    }

    pub async fn serve_desktop_sources(
        &self,
        plugin: String,
        sources: Vec<Source>,
        source_relay: bool,
    ) -> io::Result<Connection> {
        let mut stream = self
            .open(Operation::ServeWorkshopSources { plugin, sources, source_relay })
            .await?;
        match deadline(response(&mut stream)).await? {
            Response::WorkshopSourcesReady => Ok(Connection(stream)),
            _ => Err(invalid_response()),
        }
    }
}

impl Connection {
    pub async fn serve<F, Fut>(&mut self, mut invoke: F) -> io::Result<()>
    where
        F: FnMut(Call) -> Fut,
        Fut: Future<Output = Result<serde_json::Value, String>>,
    {
        loop {
            let call = frame::read(&mut self.0).await?;
            // One outstanding request per connection. EOF also cancels the plugin callback.
            let result = tokio::select! {
                result = invoke(call) => result,
                _ = self.0.read_u8() => return Err(io::ErrorKind::ConnectionAborted.into()),
            };
            let write = frame::write(&mut self.0, &result);
            match timeout(Duration::from_secs(2), write).await? {
                Err(e) if e.kind() == io::ErrorKind::InvalidData => {
                    let result: Result<serde_json::Value, String> =
                        Err("音源响应超过 Core IPC 大小限制。".into());
                    timeout(Duration::from_secs(2), frame::write(&mut self.0, &result)).await??;
                }
                other => other?,
            }
        }
    }
}

pub struct ProviderEvents(tokio::io::ReadHalf<Stream>);
pub struct ProviderReplies(tokio::io::WriteHalf<Stream>);

impl Client {
    /// Register all contributions under the public app ID. Keep both halves alive
    /// while serving. A separate Client connection can be used for nested host calls.
    pub async fn register_workshop_app(
        &self,
        app: &str,
        contributions: echo_protocol::workshop::AppContributions,
    ) -> io::Result<(ProviderEvents, ProviderReplies)> {
        let mut stream = self
            .open(Operation::ServeWorkshopApp {
                app: app.into(),
                contributions,
            })
            .await?;
        match deadline(response(&mut stream)).await? {
            Response::WorkshopAppReady => {
                let (read, write) = tokio::io::split(stream);
                Ok((ProviderEvents(read), ProviderReplies(write)))
            }
            _ => Err(invalid_response()),
        }
    }
}

impl ProviderEvents {
    pub async fn next(&mut self) -> io::Result<echo_protocol::workshop::ProviderEvent> {
        frame::read(&mut self.0).await
    }
}

impl ProviderReplies {
    /// Await ProviderEvent::Released on the reader before reusing this app ID.
    pub async fn release(&mut self) -> io::Result<()> {
        deadline(frame::write(
            &mut self.0,
            &echo_protocol::workshop::ProviderControl::Release,
        ))
        .await
    }

    pub async fn send(&mut self, reply: echo_protocol::workshop::ProviderReply) -> io::Result<()> {
        use echo_protocol::workshop::{ProviderReply, ProviderResult};
        match deadline(frame::write(&mut self.0, &reply)).await {
            Err(err) if err.kind() == io::ErrorKind::InvalidData => {
                deadline(frame::write(
                    &mut self.0,
                    &ProviderReply {
                        id: reply.id,
                        result: ProviderResult::Error {
                            error: "提供方应答超过 Core IPC 大小限制。".into(),
                        },
                    },
                ))
                .await
            }
            result => result,
        }
    }
}

/// Registry updates for all zones. Drop to unsubscribe; open again after a Core restart.
pub struct DiscoverySubscription(Stream);

impl Client {
    pub async fn subscribe_workshop_discovery(&self) -> io::Result<DiscoverySubscription> {
        if !self
            .status()
            .await?
            .workspace
            .is_some_and(|caps| caps.workshop_discovery)
        {
            return Err(io::Error::new(
                io::ErrorKind::Unsupported,
                "请更新独立 Core 以订阅音源和服务命令。",
            ));
        }
        self.open(Operation::SubscribeWorkshopDiscovery)
            .await
            .map(DiscoverySubscription)
    }
}

impl DiscoverySubscription {
    /// First returns the current directory. Later reads wait for a change and coalesce
    /// intervening updates. If this future is cancelled, drop the subscription.
    pub async fn next(&mut self) -> io::Result<echo_protocol::workshop::DiscoverySnapshot> {
        deadline(self.0.write_u8(b'\n')).await?;
        let Response::WorkshopDiscovery { bytes } = response(&mut self.0).await? else {
            return Err(invalid_response());
        };
        let size = bytes as usize;
        if size == 0 || size > echo_protocol::workshop::MAX_DISCOVERY_BYTES {
            return Err(invalid_response());
        }
        let mut payload = vec![0; size];
        deadline(self.0.read_exact(&mut payload)).await?;
        serde_json::from_slice(&payload).map_err(io::Error::other)
    }
}
