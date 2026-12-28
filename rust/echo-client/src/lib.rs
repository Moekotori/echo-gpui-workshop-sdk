//! Controller for the local Core. Each operation uses an independent connection.
pub mod workshop;

use std::{
    fs::File,
    future::Future,
    io::{self, Read},
    path::{Path, PathBuf},
    sync::Arc,
    time::Duration,
};

use echo_protocol::{
    Action, Category, Command, CommandId, Endpoint, Operation, Page, Queue, QueueVersion, Request,
    Response, Snapshot, Target, VERSION, WorkspaceRequest, discovery_path, frame,
};
use tokio::time::timeout;

#[cfg(unix)]
type Stream = tokio::net::UnixStream;
#[cfg(windows)]
type Stream = tokio::net::windows::named_pipe::NamedPipeClient;

#[derive(Clone)]
pub struct Client {
    database: Arc<PathBuf>,
    zone: echo_protocol::ZoneId,
}

impl Client {
    pub fn new(database: PathBuf) -> Self {
        Self {
            database: Arc::new(database),
            zone: echo_protocol::MAIN_ZONE,
        }
    }

    pub fn in_zone(mut self, zone: echo_protocol::ZoneId) -> Self {
        self.zone = zone;
        self
    }

    pub fn zone(&self) -> echo_protocol::ZoneId {
        self.zone
    }

    pub fn database(&self) -> &Path {
        &self.database
    }

    pub fn address(&self) -> &str {
        self.database.to_str().unwrap_or("Local Core")
    }

    pub async fn status(&self) -> io::Result<Snapshot> {
        match self.query(Operation::Status).await? {
            Response::Snapshot(value) => Ok(value),
            _ => Err(invalid_response()),
        }
    }

    pub async fn require_workspace(&self) -> io::Result<Snapshot> {
        let snapshot = self.status().await?;
        if !snapshot
            .workspace
            .is_some_and(|capabilities| capabilities.supports_desktop())
        {
            return Err(io::Error::new(
                io::ErrorKind::Unsupported,
                "独立 Core 版本与当前桌面工作区不兼容，请使用同一发行版本的 Core",
            ));
        }
        Ok(snapshot)
    }

    pub async fn share_library(&self) -> io::Result<u16> {
        match self.query(Operation::ShareLibrary).await? {
            Response::SharedLibrary { port } => Ok(port),
            _ => Err(invalid_response()),
        }
    }

    pub async fn subscribe(&self) -> io::Result<Subscription> {
        Ok(Subscription(self.open(Operation::Subscribe).await?))
    }

    pub async fn workspace_album_loudness(&self, id: String, force: bool) -> io::Result<WorkspaceSubscription> {
        self.open(Operation::WorkspaceAlbumLoudness { id, force }).await.map(WorkspaceSubscription)
    }

    /// Cancelling sends a single signal. Keep reading until the Core confirms the outcome.
    pub async fn workspace_scan(
        &self,
        task: serde_json::Value,
        cancel: impl Future<Output = ()>,
        mut receive: impl FnMut(serde_json::Value) -> io::Result<bool>,
    ) -> io::Result<()> {
        use tokio::io::AsyncWriteExt;
        let stream = self.open(Operation::WorkspaceScan { task }).await?;
        let (mut reader, mut writer) = tokio::io::split(stream);
        let read = async move {
            loop {
                let Response::Workspace { value } = response(&mut reader).await? else {
                    return Err(invalid_response());
                };
                if receive(value)? { return Ok(()); }
            }
        };
        tokio::pin!(read);
        tokio::select! {
            result = &mut read => result,
            () = cancel => {
                writer.write_all(&[echo_protocol::CANCEL_WORKSPACE_SCAN]).await?;
                read.await
            }
        }
    }

    pub async fn workspace_subscribe(&self) -> io::Result<WorkspaceSubscription> {
        self.subscribe_workspace(false, false, false).await
    }

    pub async fn workspace_subscribe_paged(&self) -> io::Result<WorkspaceSubscription> {
        self.subscribe_workspace(true, false, false).await
    }

    pub async fn workspace_subscribe_updates(&self) -> io::Result<WorkspaceSubscription> {
        self.subscribe_workspace(true, true, false).await
    }

    pub async fn desktop_workspace(&self) -> io::Result<WorkspaceSubscription> {
        self.subscribe_workspace(true, true, true).await
    }

    pub async fn subscribe_signal_levels(&self) -> io::Result<SignalLevelsSubscription> {
        self.open(Operation::SubscribeSignalLevels).await.map(SignalLevelsSubscription)
    }

    pub async fn listening_audio(
        &self,
        target: Target,
    ) -> io::Result<impl tokio::io::AsyncRead + tokio::io::AsyncWrite + Unpin + use<>> {
        let mut stream = self.open_target(Operation::ListeningAudio, Some(target)).await?;
        match deadline(response(&mut stream)).await? {
            Response::ListeningAudioReady => Ok(stream),
            _ => Err(invalid_response()),
        }
    }

    pub async fn playback_meters(
        &self, target: Target, request: echo_protocol::MeterRequest,
    ) -> io::Result<PlaybackMeters> {
        self.open_target(Operation::SubscribePlaybackMeters { request }, Some(target))
            .await.map(PlaybackMeters)
    }

    async fn subscribe_workspace(&self, paged: bool, deltas: bool, desktop: bool) -> io::Result<WorkspaceSubscription> {
        self.open(Operation::Workspace(WorkspaceRequest::Subscribe { paged, deltas, desktop }))
            .await
            .map(WorkspaceSubscription)
    }

    pub async fn workspace(
        &self,
        request: WorkspaceRequest,
        target: Option<Target>,
    ) -> io::Result<serde_json::Value> {
        // A queue save carries a stable id, so a lost response can be recovered
        // against the same Core and queue version even if playback has advanced.
        if let WorkspaceRequest::QueueSavePlaylist { id, version } = request {
            let save = || self.workspace_once(WorkspaceRequest::QueueSavePlaylist { id, version }, target);
            return match save().await {
                Err(error) if matches!(error.kind(), io::ErrorKind::UnexpectedEof
                    | io::ErrorKind::ConnectionReset | io::ErrorKind::BrokenPipe | io::ErrorKind::TimedOut) => save().await,
                result => result,
            };
        }
        self.workspace_once(request, target).await
    }

    async fn workspace_once(
        &self,
        request: WorkspaceRequest,
        target: Option<Target>,
    ) -> io::Result<serde_json::Value> {
        let wait_for_snapshot = request.waits_for_library_snapshot();
        let budget = request.workspace_timeout_override().map_or(Duration::from_secs(20), |time| time + Duration::from_secs(2));
        let mut stream = self.open_target(Operation::Workspace(request), target).await?;
        let reply = if wait_for_snapshot {
            response(&mut stream).await?
        } else {
            timeout(budget, response(&mut stream)).await??
        };
        match reply {
            Response::Workspace { value } => Ok(value),
            _ => Err(invalid_response()),
        }
    }

    pub async fn history_export(
        &self,
        query: serde_json::Value,
        labels: serde_json::Value,
    ) -> io::Result<String> {
        use tokio::io::AsyncReadExt;
        let mut stream = self.open(Operation::HistoryExport { query, labels }).await?;
        let Response::HistoryExport { bytes } = timeout(Duration::from_secs(20), response(&mut stream)).await?? else {
            return Err(invalid_response());
        };
        if bytes as usize > frame::MAX_HISTORY_EXPORT {
            return Err(invalid_response());
        }
        let mut markdown = vec![0; bytes as usize];
        timeout(Duration::from_secs(8), stream.read_exact(&mut markdown)).await??;
        String::from_utf8(markdown).map_err(|error| io::Error::new(io::ErrorKind::InvalidData, error))
    }

    pub async fn track_tags(&self, payload: &[u8]) -> io::Result<Vec<u8>> {
        self.track_tags_target(payload, None).await
    }

    pub async fn track_tags_target(&self, payload: &[u8], target: Option<Target>) -> io::Result<Vec<u8>> {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        frame::validate_tag_size(payload.len())?;
        let mut stream = self
            .open_target(Operation::TrackTags {
                bytes: payload.len() as u32,
            }, target)
            .await?;
        if !matches!(
            deadline(response(&mut stream)).await?,
            Response::TrackTagsReady
        ) {
            return Err(invalid_response());
        }
        timeout(Duration::from_secs(20), async {
            stream.write_all(payload).await?;
            let Response::TrackTagsResult { bytes } = response(&mut stream).await? else {
                return Err(invalid_response());
            };
            frame::validate_tag_size(bytes as usize)?;
            let mut result = vec![0; bytes as usize];
            stream.read_exact(&mut result).await?;
            Ok(result)
        })
        .await?
    }

    pub async fn catalog(
        &self,
        category: Category,
        parent: Option<String>,
        page: u32,
        search: String,
    ) -> io::Result<Page> {
        match self
            .query(Operation::Catalog {
                category,
                parent,
                page,
                search,
            })
            .await?
        {
            Response::Catalog(value) => Ok(value),
            _ => Err(invalid_response()),
        }
    }

    pub async fn queue(&self, page: u32, expected: Option<QueueVersion>) -> io::Result<Queue> {
        self.versioned_queue(page, expected)
            .await
            .map(|(_, queue)| queue)
    }

    pub async fn versioned_queue(
        &self,
        page: u32,
        expected: Option<QueueVersion>,
    ) -> io::Result<(QueueVersion, Queue)> {
        match self.query(Operation::Queue { page, expected }).await? {
            Response::Queue { version, queue } => Ok((version, queue)),
            _ => Err(invalid_response()),
        }
    }

    pub async fn submit(&self, observed: &Snapshot, action: Action) -> io::Result<Accepted> {
        self.submit_command(Command {
            id: CommandId::new(),
            target: observed.target,
            expected: observed.boundary,
            action,
        })
        .await
    }

    pub async fn submit_command(&self, command: Command) -> io::Result<Accepted> {
        let id = command.id;
        let mut stream = self.open(Operation::Submit(command)).await?;
        match deadline(response(&mut stream)).await? {
            Response::Accepted { id: accepted } if id == accepted => Ok(Accepted { id, stream }),
            _ => Err(invalid_response()),
        }
    }

    pub async fn submit_workspace(
        &self,
        id: CommandId,
        target: Target,
        expected: echo_protocol::Boundary,
        payload: &[u8],
    ) -> io::Result<Accepted> {
        frame::validate_workspace_control_size(payload.len())?;
        let mut stream = self
            .open_target(
                Operation::SubmitWorkspace {
                    id,
                    expected,
                    payload_len: payload.len() as u32,
                },
                Some(target),
            )
            .await?;
        match deadline(response(&mut stream)).await? {
            Response::WorkspaceUploadReady { id: ready } if ready == id => {}
            _ => return Err(invalid_response()),
        }
        timeout(
            Duration::from_secs(8),
            frame::write_workspace_control(&mut stream, payload),
        )
        .await??;
        match deadline(response(&mut stream)).await? {
            Response::Accepted { id: accepted } if id == accepted => Ok(Accepted { id, stream }),
            _ => Err(invalid_response()),
        }
    }

    pub async fn shutdown(&self) -> io::Result<()> {
        let observed = self.status().await?;
        self.shutdown_target(observed.target).await
    }

    /// Never substitute an unconditional shutdown, including when talking to an older Core.
    pub async fn release_stalled_workspace(&self, observed: &Snapshot) -> io::Result<bool> {
        let mut stream = self.open_target(
            Operation::ReleaseStalledWorkspace { expected: observed.boundary },
            Some(observed.target),
        ).await?;
        match timeout(Duration::from_secs(5), response(&mut stream)).await?? {
            Response::ShuttingDown => Ok(true),
            Response::Snapshot(_) => Ok(false),
            _ => Err(invalid_response()),
        }
    }

    /// Stop the specific Core run selected by the caller.
    pub async fn shutdown_target(&self, target: Target) -> io::Result<()> {
        self.stop_target(Operation::Shutdown, target).await
    }

    pub async fn quit_workspace(&self, target: Target) -> io::Result<()> {
        self.stop_target(Operation::QuitWorkspace, target).await
    }

    async fn stop_target(&self, operation: Operation, target: Target) -> io::Result<()> {
        let mut stream = self.open_target(operation, Some(target)).await?;
        match deadline(response(&mut stream)).await? {
            Response::ShuttingDown => Ok(()),
            _ => Err(invalid_response()),
        }
    }

    async fn query(&self, operation: Operation) -> io::Result<Response> {
        let mut stream = self.open(operation).await?;
        deadline(response(&mut stream)).await
    }

    async fn open(&self, operation: Operation) -> io::Result<Stream> {
        self.open_target(operation, None).await
    }

    async fn open_target(
        &self,
        operation: Operation,
        expected: Option<Target>,
    ) -> io::Result<Stream> {
        deadline(async {
            let database = self.database.clone();
            let endpoint = tokio::task::spawn_blocking(move || discover(&database))
                .await
                .map_err(io::Error::other)??;
            let target = Target { zone: self.zone, ..endpoint.target };
            if expected.is_some_and(|expected| expected != target) {
                return Err(io::Error::other(echo_protocol::Error::new(
                    echo_protocol::ErrorCode::WrongTarget,
                    "Core restarted before the request",
                )));
            }
            let mut stream = connect(&endpoint).await?;
            frame::write(
                &mut stream,
                &Request {
                    version: VERSION,
                    target,
                    operation,
                },
            )
            .await?;
            Ok(stream)
        })
        .await
    }
}

pub struct Subscription(Stream);

pub struct WorkspaceSubscription(Stream);

pub struct SignalLevelsSubscription(Stream);

pub struct PlaybackMeters(Stream);

impl PlaybackMeters {
    pub async fn next(&mut self) -> io::Result<echo_protocol::MeterUpdate> {
        match response(&mut self.0).await? {
            Response::PlaybackMeter { update } => Ok(update),
            _ => Err(invalid_response()),
        }
    }
}

impl SignalLevelsSubscription {
    pub async fn next(&mut self) -> io::Result<Option<[i16; 2]>> {
        match response(&mut self.0).await? {
            Response::SignalLevels { levels } => Ok(levels),
            _ => Err(invalid_response()),
        }
    }
}

pub enum WorkspaceUpdate {
    Snapshot(serde_json::Value),
    Progress { position_ms: u64 },
    Quit,
}

impl WorkspaceSubscription {
    pub async fn next(&mut self) -> io::Result<serde_json::Value> {
        match response(&mut self.0).await? {
            Response::Workspace { value } => Ok(value),
            _ => Err(invalid_response()),
        }
    }

    pub async fn next_update(&mut self) -> io::Result<WorkspaceUpdate> {
        match response(&mut self.0).await? {
            Response::Workspace { value } => Ok(WorkspaceUpdate::Snapshot(value)),
            Response::WorkspaceProgress { position_ms } => Ok(WorkspaceUpdate::Progress { position_ms }),
            Response::ShuttingDown => Ok(WorkspaceUpdate::Quit),
            _ => Err(invalid_response()),
        }
    }
}

impl Subscription {
    /// After an error, open a new subscription to rediscover the Core.
    pub async fn next(&mut self) -> io::Result<Snapshot> {
        match response(&mut self.0).await? {
            Response::Snapshot(value) => Ok(value),
            _ => Err(invalid_response()),
        }
    }
}

pub struct Accepted {
    pub id: CommandId,
    stream: Stream,
}

impl Accepted {
    pub async fn complete(mut self) -> io::Result<()> {
        match timeout(Duration::from_secs(20), response(&mut self.stream)).await?? {
            Response::Completed { id, result } if self.id == id => result.map_err(io::Error::other),
            _ => Err(invalid_response()),
        }
    }
}

async fn response(stream: &mut (impl tokio::io::AsyncRead + Unpin)) -> io::Result<Response> {
    match frame::read(stream).await? {
        Response::Rejected(error) => Err(io::Error::other(error)),
        value => Ok(value),
    }
}

async fn deadline<T>(f: impl Future<Output = io::Result<T>>) -> io::Result<T> {
    timeout(Duration::from_secs(3), f).await?
}

fn invalid_response() -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, "invalid Core response")
}

fn discover(database: &Path) -> io::Result<Endpoint> {
    let path = database
        .canonicalize()
        .unwrap_or_else(|_| database.to_owned());
    let record = discovery_path(&path);
    #[cfg(unix)]
    {
        use std::os::unix::fs::MetadataExt;
        let directory = record.parent().ok_or_else(invalid_response)?;
        let info = std::fs::symlink_metadata(directory)?;
        // SAFETY: geteuid takes no arguments and has no memory preconditions.
        if !info.is_dir() || info.uid() != unsafe { libc::geteuid() } || info.mode() & 0o077 != 0 {
            return Err(io::Error::new(
                io::ErrorKind::PermissionDenied,
                "Core discovery directory is not private",
            ));
        }
    }
    let endpoint: Endpoint =
        serde_json::from_reader(File::open(record)?.take(8192)).map_err(io::Error::other)?;
    if endpoint.version != VERSION {
        return Err(io::Error::new(
            io::ErrorKind::Unsupported,
            "unsupported Core IPC version",
        ));
    }
    Ok(endpoint)
}

#[cfg(unix)]
async fn connect(endpoint: &Endpoint) -> io::Result<Stream> {
    let stream = Stream::connect(&endpoint.address).await?;
    // SAFETY: geteuid takes no arguments and has no memory preconditions.
    if stream.peer_cred()?.uid() != unsafe { libc::geteuid() } {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "unexpected Core peer",
        ));
    }
    Ok(stream)
}

#[cfg(windows)]
async fn connect(endpoint: &Endpoint) -> io::Result<Stream> {
    use tokio::net::windows::named_pipe::ClientOptions;
    use windows_sys::Win32::Foundation::ERROR_PIPE_BUSY;

    let expected = format!(r"\\.\pipe\echo-core-{}", endpoint.target.run.0);
    if endpoint.address != expected {
        return Err(invalid_response());
    }
    loop {
        match ClientOptions::new().open(&endpoint.address) {
            Err(error) if error.raw_os_error() == Some(ERROR_PIPE_BUSY as i32) => {
                tokio::time::sleep(Duration::from_millis(15)).await;
            }
            result => return result,
        }
    }
}
