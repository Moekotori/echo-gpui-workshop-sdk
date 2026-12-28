//! Versioned contract for a local ECHO Core and its controllers.
pub mod frame;
pub mod profile;
pub mod workshop;

use std::{
    env,
    ffi::OsString,
    fmt,
    path::{Path, PathBuf},
};

use serde::{Deserialize, Serialize};
use uuid::Uuid;

pub const VERSION: u32 = 1;
pub const WORKSPACE_REVISION: u32 = 4;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct WorkspaceCapabilities {
    pub revision: u32,
    pub library_routes: bool,
    pub output_settings: bool,
    pub network_output: bool,
    pub dsp_editor: bool,
    pub playback_zones: u8,
    pub playlist_updates: bool,
    pub command_receipts: bool,
    pub batch_commands: bool,
    pub workshop_sources: bool,
    pub songbook_queue: bool,
    pub listening_audio: bool,
    pub workshop_source_details: bool,
    pub workshop_search_selection: bool,
    pub workshop_commands: bool,
    pub workshop_controller: bool,
    pub workshop_app_providers: bool,
    pub workshop_discovery: bool,
    pub signal_levels: bool,
    pub playback_meters: bool,
    pub quit_workspace: bool,
    pub lyrics_folders: bool,
    pub rhythm: bool,
    pub vocal_separation: bool,
}

impl WorkspaceCapabilities {
    pub const CURRENT: Self = Self {
        revision: WORKSPACE_REVISION,
        library_routes: true,
        output_settings: true,
        network_output: true,
        dsp_editor: true,
        playback_zones: 2,
        playlist_updates: true,
        command_receipts: true,
        batch_commands: true,
        workshop_sources: true,
        songbook_queue: true,
        listening_audio: true,
        workshop_source_details: true,
        workshop_search_selection: true,
        workshop_commands: true,
        workshop_controller: true,
        workshop_app_providers: true,
        workshop_discovery: true,
        signal_levels: true,
        playback_meters: true,
        quit_workspace: true,
        lyrics_folders: true,
        rhythm: true,
        vocal_separation: true,
    };

    pub fn supports_desktop(self) -> bool {
        self.revision == WORKSPACE_REVISION
            && self.library_routes
            && self.output_settings
            && self.command_receipts
            && self.batch_commands
    }
}
pub const PAGE_SIZE: usize = 50;

macro_rules! id {
    ($name:ident) => {
        #[derive(Clone, Copy, Debug, Eq, Hash, PartialEq, Serialize, Deserialize)]
        #[serde(transparent)]
        pub struct $name(pub Uuid);
    };
}

id!(CoreId);
id!(RunId);
id!(CommandId);

impl CommandId {
    pub fn new() -> Self {
        Self(Uuid::new_v4())
    }
}

/// Stable within a Core. Zone 1 is independent of the configured output device.
#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize, Deserialize)]
#[serde(transparent)]
pub struct ZoneId(pub u32);

impl Default for ZoneId {
    fn default() -> Self { MAIN_ZONE }
}

pub const MAIN_ZONE: ZoneId = ZoneId(1);
pub const SECOND_ZONE: ZoneId = ZoneId(2);

/// The run namespace prevents counters being reused across Core restarts.
#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize, Deserialize)]
pub struct PlaybackId {
    #[serde(default)]
    pub zone: ZoneId,
    pub run: RunId,
    pub sequence: u64,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize, Deserialize)]
pub struct QueueVersion {
    #[serde(default)]
    pub zone: ZoneId,
    pub run: RunId,
    pub revision: u64,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize, Deserialize)]
pub struct Target {
    pub core: CoreId,
    pub run: RunId,
    pub zone: ZoneId,
}

/// Conditions a control on the state observed by its caller.
#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize, Deserialize)]
pub struct Boundary {
    pub command_revision: u64,
    pub playback: Option<PlaybackId>,
    pub queue: QueueVersion,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize, Deserialize)]
pub struct Command {
    pub id: CommandId,
    pub target: Target,
    pub expected: Boundary,
    pub action: Action,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize, Deserialize)]
#[serde(tag = "action", rename_all = "snake_case")]
pub enum Action {
    Play {
        ids: Vec<String>,
        index: usize,
    },
    PlayAlbum {
        id: String,
        start: Option<String>,
    },
    /// Indices are zero-based and scoped to the command's expected queue version.
    PlayQueueItem {
        index: usize,
    },
    RemoveQueueItem {
        index: usize,
    },
    MoveQueueItem {
        from: usize,
        to: usize,
    },
    Resume,
    Pause,
    Previous,
    Next,
    Stop,
    Seek {
        position_ms: u64,
    },
    Volume {
        percent: u8,
    },
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum State {
    Idle,
    Loading,
    Playing,
    Paused,
    Stopped,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Playback {
    pub state: State,
    pub track: Option<Track>,
    pub position_ms: u64,
    pub duration_ms: u64,
    pub volume: f32,
    pub volume_control_enabled: bool,
    pub error: Option<String>,
    pub queue: QueueState,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct QueueState {
    pub revision: u64,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Track {
    pub title: String,
    pub artist: String,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Queue {
    pub items: Vec<Track>,
    pub total: usize,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Category {
    Songs,
    Albums,
    Playlists,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Entry {
    pub id: String,
    pub title: String,
    pub subtitle: String,
    pub playable: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Page {
    pub entries: Vec<Entry>,
    pub has_next: bool,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Snapshot {
    #[serde(default)]
    pub playlist_revision: u64,
    pub target: Target,
    pub boundary: Boundary,
    pub track_id: Option<String>,
    pub queue_position: Option<usize>,
    pub playback: Playback,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub workspace: Option<WorkspaceCapabilities>,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ErrorCode {
    WrongTarget,
    StaleState,
    InvalidRequest,
    Busy,
    Unavailable,
    Superseded,
    PlaybackFailed,
    CommandIdConflict,
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize, Deserialize)]
pub struct Error {
    pub code: ErrorCode,
    pub message: String,
}

impl Error {
    pub fn new(code: ErrorCode, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
        }
    }
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.message)
    }
}

impl std::error::Error for Error {}

/// Discovery record published only after the owning process binds its endpoint.
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Endpoint {
    pub version: u32,
    pub target: Target,
    pub address: String,
}

pub fn discovery_path(database: &Path) -> PathBuf {
    let mut path = OsString::from(database.as_os_str());
    path.push(".protection");
    PathBuf::from(path).join("core-ipc.json")
}

pub fn app_data_root() -> PathBuf {
    let home = env::var_os("HOME").map(PathBuf::from).unwrap_or_else(|| PathBuf::from("."));
    if cfg!(target_os = "macos") {
        home.join("Library/Application Support")
    } else if cfg!(windows) {
        env::var_os("LOCALAPPDATA")
            .or_else(|| env::var_os("APPDATA"))
            .map(PathBuf::from)
            .unwrap_or(home)
    } else {
        env::var_os("XDG_DATA_HOME").map(PathBuf::from).unwrap_or_else(|| home.join(".local/share"))
    }
}

pub fn database_override() -> Option<PathBuf> {
    env::var_os("ECHO_GPUI_DB").filter(|path| !path.is_empty()).map(PathBuf::from)
}

pub fn default_database() -> PathBuf {
    #[cfg(debug_assertions)]
    if let Some(root) = env::var_os("ECHO_GPUI_PROFILE_ROOT")
        .map(PathBuf::from)
        .filter(|path| path.is_absolute())
    {
        return root.join("library.sqlite");
    }
    app_data_root().join("ECHO GPUI/library.sqlite")
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Request {
    pub version: u32,
    pub target: Target,
    pub operation: Operation,
}

pub const CANCEL_WORKSPACE_SCAN: u8 = b'c';

/// One demand-driven subscription per playing zone and desktop. The socket
/// is bound to the Core run and is discarded on seek, pause or song change.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct MeterRequest {
    pub sequence: u64,
    pub seek: u64,
    pub spectrum: bool,
    pub headroom: bool,
    pub lyrics: bool,
}

#[derive(Debug, Serialize, Deserialize)]
pub enum MeterUpdate {
    Spectrum { input: Vec<f32>, output: Vec<f32>, levels: Option<[i16; 2]> },
    Headroom(Option<[Option<i16>; 5]>),
    LyricOnsets([u64; 6]),
    Heartbeat,
}

#[derive(Debug, Serialize, Deserialize)]
pub enum AlbumLoudnessEvent {
    Progress(usize, usize),
    Finished(Result<Vec<String>, String>),
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum Operation {
    /// Stream progress and the terminal result until the requester disconnects.
    WorkspaceAlbumLoudness { id: String, force: bool },
    WorkspaceScan { task: serde_json::Value },
    Status,
    ShareLibrary,
    SubscribeWorkshopDiscovery,
    ServeWorkshopApp { app: String, contributions: workshop::AppContributions },
    ServeWorkshopSources {
        plugin: String,
        sources: Vec<workshop::Source>,
        /// Granted by the desktop when it authorizes the original plugin package.
        #[serde(default, skip_serializing_if = "std::ops::Not::not")]
        source_relay: bool,
    },
    Subscribe,
    SubscribeSignalLevels,
    SubscribePlaybackMeters { request: MeterRequest },
    /// A same-user, zone-scoped stream of framed room controls and encoded Opus packets.
    ListeningAudio,
    Catalog {
        category: Category,
        parent: Option<String>,
        page: u32,
        search: String,
    },
    Queue {
        page: u32,
        expected: Option<QueueVersion>,
    },
    Submit(Command),
    SubmitWorkspace {
        id: CommandId,
        expected: Boundary,
        payload_len: u32,
    },
    HistoryExport { query: serde_json::Value, labels: serde_json::Value },
    TrackTags { bytes: u32 },
    Workspace(WorkspaceRequest),
    /// An idle main workspace can yield its lease only after a failed transport probe.
    ReleaseStalledWorkspace { expected: Boundary },
    /// An explicit user request to exit the desktop and its background Core.
    QuitWorkspace,
    Shutdown,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(tag = "request", rename_all = "snake_case")]
pub enum WorkspaceRequest {
    Subscribe {
        #[serde(default, skip_serializing_if = "std::ops::Not::not")]
        paged: bool,
        #[serde(default, skip_serializing_if = "std::ops::Not::not")]
        deltas: bool,
        /// Only a desktop that provides its own tray may replace the Core icon.
        #[serde(default, skip_serializing_if = "std::ops::Not::not")]
        desktop: bool,
    },
    Catalog {
        query: serde_json::Value,
        descending: bool,
    },
    Album {
        source: serde_json::Value,
        id: String,
    },
    Track {
        source: serde_json::Value,
        id: String,
    },
    Queue {
        page: u32,
        version: QueueVersion,
    },
    /// Resolve a shared thumbnail on the owning Core. No media grants cross IPC.
    QueueCover { version: QueueVersion, index: usize, track_id: String },
    WorkshopHost { app: String, method: String, input: serde_json::Value },
    WorkshopCommands { caller: String, action: workshop::Commands },
    WorkshopCatalog { action: workshop::Catalog, caller: String, input: serde_json::Value },
    EchoLink { operation: serde_json::Value },
    LastFmStatus { after: Option<u64> },
    LastFmAction { action: serde_json::Value },
    PrivateListening { enabled: bool },
    NetworkSettings { settings: serde_json::Value },
    BrowserAudio { enabled: Option<bool> },
    QueueItems { version: QueueVersion, offset: usize, limit: usize },
    QueueOccurrence { version: QueueVersion, occurrence: u64 },
    SavedQueues,
    QueueFilter {
        version: QueueVersion,
        query: String,
    },
    QueueSearch {
        version: QueueVersion,
        query: String,
        source: serde_json::Value,
        remote_id: Option<String>,
    },
    QueueSavePlaylist {
        id: CommandId,
        version: QueueVersion,
    },
    PlaylistTreeEdit { operation: serde_json::Value },
    Library {
        operation: serde_json::Value,
    },
    Output {
        operation: serde_json::Value,
    },
    Control {
        expected: Boundary,
        control: serde_json::Value,
    },
}

impl WorkspaceRequest {
    /// An admitted SQLite backup or staged restore runs to completion on the maintenance
    /// worker. Both peers keep the existing request open until the worker replies.
    pub fn waits_for_library_snapshot(&self) -> bool {
        let Self::Library { operation } = self else { return false };
        operation.as_str() == Some("BackupLibrary")
            || operation.as_object().is_some_and(|fields| fields.len() == 1
                && fields.get("RestoreLibrary").is_some_and(serde_json::Value::is_string))
    }

    pub fn workspace_timeout_override(&self) -> Option<std::time::Duration> {
        // Network handoff can include two separately bounded exchanges:
        // establishing the session, then loading and starting the stream.
        if let Self::Output { operation } = self
            && operation.get("SelectNetworkDevice").and_then(|device| device.get("id"))
                .is_some_and(serde_json::Value::is_string)
        {
            return Some(std::time::Duration::from_secs(36));
        }
        self.echo_link_timeout()
    }

    pub fn echo_link_timeout(&self) -> Option<std::time::Duration> {
        let Self::EchoLink { operation } = self else { return None };
        let transfer = operation.get("Send").is_some() || operation.get("Save").is_some();
        // The transfer owner enforces a size-dependent deadline plus receiver confirmation.
        Some(std::time::Duration::from_secs(if transfer { 24 * 3600 + 3 * 60 } else { 18 }))
    }
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum Response {
    Snapshot(Snapshot),
    ListeningAudioReady,
    WorkshopSourcesReady,
    WorkshopAppReady,
    WorkshopDiscovery { bytes: u32 },
    SharedLibrary {
        port: u16,
    },
    Catalog(Page),
    Queue {
        version: QueueVersion,
        queue: Queue,
    },
    Accepted {
        id: CommandId,
    },
    HistoryExport { bytes: u32 },
    TrackTagsReady,
    TrackTagsResult { bytes: u32 },
    WorkspaceUploadReady {
        id: CommandId,
    },
    Completed {
        id: CommandId,
        result: Result<(), Error>,
    },
    Workspace {
        value: serde_json::Value,
    },
    WorkspaceProgress {
        position_ms: u64,
    },
    SignalLevels {
        levels: Option<[i16; 2]>,
    },
    PlaybackMeter { update: MeterUpdate },
    ShuttingDown,
    Rejected(Error),
}
