# ECHO Core owner wire reference

Generated from the ECHO Core protocol at SDK export. Start with the [owner access guide](owner.md) for JSON examples and serialization rules.

## Core workspace requests

```rust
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
```


## Library operations

```rust
pub(crate) enum Operation {
    #[cfg(target_os = "macos")]
    MacosLocalTrack(String),
    #[cfg(target_os = "macos")]
    MacosFilter(Vec<crate::catalog::Entry>),
    SearchSmartPage(crate::catalog::SmartRules, u32, usize),
    PreviewSmartPage(crate::catalog::SmartRules, u32),
    PlaylistItems(String, u32, u32),
    PlaylistSummaries(u32, u32, String),
    PlaylistSummary(String),
    CatalogSummary,
    ResolveTrackAudio(Source, String, String),
    OriginalRevision,
    MigrateLegacyPlaylist(String),
    ExportLiked(Source, String, std::path::PathBuf),
    ApplyAlbumGrouping(crate::AlbumGroupingStrategy),
    AlbumGrouping,
    ApplyCreditRules(crate::ArtistCreditRules),
    ArtistCreditRules(Source),
    TrackArtistCredits(String, crate::TrackArtistCreditAction),
    EditAlbum(Source, String, crate::AlbumEdit),
    MergeAlbums(String, String, crate::MergeCover, bool),
    MergeSelectedAlbums(crate::AlbumMergeRequest),
    PreviewDeleteMusic(crate::DeleteTarget),
    DeleteMusic(crate::DeleteTarget),
    RefreshLibrary,
    FolderWall(String),
    EditLinks(Source, Vec<String>, Vec<String>),
    LinkedGroup(Source, String),
    PlaybackBan(Source, String, Option<bool>),
    BrowseGenres(crate::catalog::GenreQuery),
    ValidateLocalMv(std::path::PathBuf),
    SaveLocalMv(std::path::PathBuf, crate::local_mv::Preferences),
    BindLocalMv(crate::CatalogTrack, Option<std::path::PathBuf>),
    LocalMv(crate::local_mv::Lookup),
    LocalMvCatalog(Option<std::path::PathBuf>, Option<std::path::PathBuf>),
    RemoveFolder(std::path::PathBuf),
    FolderWatch(Source, std::path::PathBuf, Option<bool>),
    FolderWatchPolling(Source),
    LastScanReport(std::path::PathBuf),
    AnalyzeMissingOnScan(Option<bool>),
    RelocateFolder(std::path::PathBuf, std::path::PathBuf),
    PreviewScanIgnores(std::path::PathBuf),
    PreviewLegacyScanIgnores(std::path::PathBuf),
    ProbeFolder(std::path::PathBuf),
    FolderImportOptions(std::path::PathBuf),
    RegisterFolders(Vec<std::path::PathBuf>),
    HistoryPreferences,
    SaveHistoryPreferences(history::Filters),
    Collection(Source, crate::catalog::CollectionEdit),
    SetAlbumHidden(String, bool),
    HiddenContent(crate::HiddenKind, u32),
    FolderExtras(std::path::PathBuf),
    HistoryAlternatives(crate::listening_history::AlternativeSearch),
    EditionSummaries(Source, Vec<String>),
    CompareEditions(Source, [String; 2], u32),
    AlbumPanel(Source, String, crate::AlbumPanel),
    JapaneseSearch(Option<bool>),
    TrackLocation(Source, String),
    SongProfile(String),
    TrackGenre(String),
    RandomLocalTracks,
    RandomSongDraw(crate::catalog::Query, Option<usize>, Option<String>),
    RestoreLibrary(std::path::PathBuf),
    LibraryBackupStatus,
    SetAutomaticBackup(bool),
    BackupLibrary,
    Dropbox(crate::DropboxAction),
    TrackVersions(Source, String),
    EditTrackVersions { id: String, revision: u64, edit: crate::TrackVersionEdit },
    TextRecordings(crate::TextTrack,i64),
    PreviewTextPlaylist(String),
    CreateTextPlaylist(crate::TextPlaylist),
    CreateQueuePlaylist { revision: u64, title: String, group: Option<crate::GroupId> },
    QueuePlaylistSelection { revision: u64, indices: Vec<usize> },
    ManageQueueSection {
        revision: u64,
        current: Option<usize>,
        expected_played: usize,
        #[serde(default)]
        shuffled: bool,
        section: crate::QueueSection,
        action: crate::QueueSectionAction,
    },
    SmartRules(String),
    SmartPreview(crate::catalog::SmartRules,Option<String>,usize),
    PlaylistRecovery(u32),
    InspectPlaylist(String,crate::InspectionCursor),
    SavedSegments(u32,String),
    PlaybackBookmarks(crate::CatalogTrack, u64, crate::BookmarkAction),
    EditSegment(crate::SegmentEdit),
    PlaylistBackupSetting(Option<bool>),
    PlaylistBackupVersions,
    ImportPlaylists(Vec<std::path::PathBuf>),
    CreateFilePlaylist(crate::PlaylistFileDraft),
    ReviewPlaylistFile(crate::FileReviewRequest),
    AddPlaylistAudio(String, Vec<std::path::PathBuf>, Option<String>),
    MatchPlaylist(String),
    ExportPlaylist(Source, crate::catalog::Entry, std::path::PathBuf),
    ExportLocalPlaylistById(String, std::path::PathBuf),
    BackupPlaylist(Source, String, std::path::PathBuf),
    PortablePlaylist(Source, crate::catalog::Entry, std::path::PathBuf, crate::PortableOptions),
    ContainingPlaylists(crate::PlaylistNeedle, Option<crate::GroupId>, u32),
    PlaylistGroups(u32, Option<String>),
    SimilarLocalTracks(String),
    ListeningMix(crate::MixRecipe, Option<String>),
    MatchSimilarRecordings(String, Vec<(String, String)>),
    SearchNavigation(Source, String),
    SearchLyrics(String),
    SearchLyricsPage(String, i64),
    LyricsFolders,
    LyricsIdentity(i64, String),
    SearchRelated(Source, String, Vec<crate::catalog::Entry>),
    ArtistByName(Source, String),
    ArtistArtworkIds(Source, String, String),
    ArtistPortrait(Source, String),
    SaveArtistPortrait(Source, String, String, String),
    ArtistFacts(Source, String, String),
    ArtistMusicCredits(Source, String),
    ListenLater(crate::discovery::LaterEdit),
    AlbumCounts(Box<crate::catalog::Query>, Vec<crate::catalog::Filter>),
    IndexAttachments(String, bool),
    CatalogFacets(Source, crate::catalog::Facet),
    SearchFolderTree(Source, String),
    FolderSettings(Source),
    FolderHealth(folder_health::Query),
    Enrichment(echo_library::enrichment::Query),
    FillMissingLyrics(String, echo_library::ProviderLyrics),
    UpgradeWordTiming(String, echo_library::ProviderLyrics),
    ReviseLyrics(String, Box<echo_library::LyricsRevision>),
    InspectLyrics(String, bool),
    FolderChildren {
        source: Source,
        root: String,
        parent: String,
        after: Option<String>,
        include_summary: bool,
        #[serde(default, skip_serializing_if = "std::ops::Not::not")]
        summary_only: bool,
    },
    Home(Source),
    HomeActivity(Source),
    HomeSections(echo_library::HomeSectionsQuery),
    HomeDaily(Source),
    HomeYear(Source, u16),
    HomeSample(Source),
    HomeRecommendations(Source),
    HomeResume(String),
    ExcludeHomeTrack(Source, String),
    History(history::Query),
    HistorySearch(Source, String),
    HistoryExport(history::Query, history::ExportLabels),
    HistoryQueue,
    HistoryStatistics(history::Query, history::StatisticsSelection),
    HistoryMaintain(Source, bool),
    HistoryMaintainAll(bool),
    WidgetActivity(history::WidgetActivity),
    ArtistForRelease(Source, String, String),
    Yearbook(u16),
}
```


## Playlist tree edits

```rust
pub(crate) enum PlaylistTreeEdit {
    Manage(crate::catalog::CollectionEdit),
    Group(crate::GroupEdit),
    AddTracks { playlist: String, tracks: Vec<String> },
}
```


## Output operations

```rust
pub(crate) enum Operation {
    VocalSeparation(Option<bool>),
    Devices,
    NetworkDevices,
    SelectNetworkDevice { id: Option<String> },
    SelectDevice { id: String },
    DeviceVolumePolicy { id: String, edit: VolumePolicyEdit },
    Update(OutputEdit),
    ResetEngine,
}
```


## Output edits

```rust
pub(crate) enum OutputEdit {
    Replace(OutputSettings),
    Processing(dsp::DspOutputField),
    SrcRate(Option<SrcRate>),
    ComputeBackend(ConversionStage, ConversionBackend),
    Route(output::RouteEdit),
    TestBassSpeaker { device_id: String, channel: u8 },
    DefaultDeviceFallback(bool),
}
```


## Playback controls

```rust
pub enum Control {
    PlaySavedSegment {
        source: crate::catalog::Source,
        id: String,
    },
    QueuePlaylist(crate::catalog::Query),
    PlayPlaylist {
        query: crate::catalog::Query,
        track: Option<String>,
    },
    PlayCollection(Vec<Media>),
    Play {
        items: Vec<Media>,
        index: usize,
    },
    PlayRemoteDirectory {
        items: Vec<Media>,
        index: usize,
        cursor: crate::remote::QueueCursor,
    },
    PlaySongbook {
        items: Vec<Media>,
        index: usize,
        cursor: crate::workshop::SongbookCursor,
    },
    PlayFrom {
        items: Vec<Media>,
        index: usize,
        position: f64,
    },
    Insert {
        item: Media,
        next: bool,
    },
    PlayInQueue(Media),
    PlayInterlude(Media),
    PlayInterludeFrom { item: Media, position: f64 },
    /// Queue copies in selection order and consume them without disturbing the source rows.
    QueueInterludes { queue_id: u64, indices: Vec<usize> },
    InsertFirst(Vec<Media>),
    InsertAt { queue_id: u64, offset: usize, items: Vec<Media> },
    InsertBatch {
        items: Vec<Media>,
        next: bool,
    },
    Toggle,
    Pause,
    SetTrackPaused { instance: u64, paused: bool },
    ToggleReverse { instance: u64 },
    RestartPlayingTrack { instance: u64 },
    AdvanceAfterRemoval { instance: u64 },
    DesktopSessionLock { locked: bool, instance: u64, revision: u64 },
    BroadcastControl {
        id: String,
        offset: Option<f64>,
    },
    Resume,
    Previous,
    Next,
    SetMode(PlaybackMode),
    SetShuffle(bool),
    SetRepeat(RepeatMode),
    CycleRepeat,
    ToggleShuffle,
    ToggleRepeatOne,
    SetShuffleAvoidRecent(usize),
    SetShuffleRule(ShuffleRule),
    SetAvoidInstrumental(bool),
    /// Compatibility command for older Core clients.
    SetAutoFill(bool),
    SetQueueRefill(bool),
    SetPlaylistAdvance(bool),
    SetAlbumAdvance(bool),
    SetPlaybackBehavior(PlaybackBehavior),
    SetAutomaticTrackLinks(bool),
    #[cfg(target_os = "macos")]
    SetMacosPauseOnDisconnect(bool),
    SetRadioRules(crate::RadioRules),
    RadioFeedback {
        candidate: RadioNext,
        keep: bool,
    },
    ReduceRadioFrequency {
        kind: crate::RadioFrequency,
        value: String,
    },
    SetGapless(bool),
    SetSmartTransition,
    SetAutomixEnabled(bool),
    SetAutomixVersion(AutomixVersion),
    ReplaceWithHistory {
        queue_id: u64,
        tracks: Vec<Media>,
    },
    Jump {
        queue_id: u64,
        index: usize,
    },
    RemoveCatalogTracks {
        source: Source,
        ids: Vec<String>,
    },
    EditQueue {
        queue_id: u64,
        edit: QueueEdit,
    },
    ReplaceWithHomeSample {
        queue_id: u64,
        source: Source,
        tracks: Vec<crate::catalog::Entry>,
    },
    ReplaceWithLocalSample {
        queue_id: u64,
        tracks: Vec<crate::catalog::Entry>,
    },
    RefreshSavedQueues,
    SaveQueue {
        queue_id: u64,
    },
    ResumeQueueSnapshot {
        queue_id: u64,
        snapshot_id: u64,
    },
    RestoreQueue {
        queue_id: u64,
        snapshot_id: u64,
    },
    UndoDeleteSavedQueue { snapshot_id: u64 },
    DeleteSavedQueue {
        snapshot_id: u64,
    },
    /// Request (`true`) or release (`false`) live signal levels. Requests are
    /// counted, so every `true` must be paired with one `false`.
    SignalMeter(bool),
    Stop,
    Seek(f64),
    SeekBy(f64),
    SeekTrack { instance: u64, position: f64 },
    SeekTrackBy { instance: u64, offset: f64 },
    TuneRadioStation { instance: u64, station: Arc<crate::BroadcastTrack> },
    Volume(i8),
    SetVolume(u8),
    SetSoftwareVolume(SoftwareVolume),
    PreviewVolume(u8),
    SteamGameVolume(Option<u8>),
    SetFixedVolume(bool),
    SetDlnaComputerVolume(bool),
    DlnaVolume(u8),
    SetVolumePreference(VolumePreference),
    RememberDeviceVolume(bool),
    RememberTrackRate(bool),
    SetSpeed(u16, SpeedMode),
    SetSpeedMode(SpeedMode),
    SetPlaybackRate(u16),
    AdjustPlaybackRate(i16),
    CycleSegmentLoop,
    JumpHighlight { instance:u64 },
    EditRhythm(RhythmEdit),
    EditSegmentLoop { instance: u64, edit: SegmentLoopEdit },
    ToggleQueueStop { queue_id: u64, index: usize },
    SetStopPlan(Option<StopPlan>),
    SetPlaylistRule(PlaylistRule),
    StartSleepTimer {
        minutes: u64,
        action: SleepAction,
        fade: bool,
    },
    SleepAfterTrack {
        instance: u64,
        action: SleepAction,
        fade: bool,
    },
    CancelSleepTimer,
    /// Play temporary copies now, preserving the original queue and its order.
    PlayQueueSelection { queue_id: u64, indices: Vec<usize> },
}
```


## Echo Link operations

```rust
pub(crate) enum Operation {
    Action(EchoLinkAction),
    PhonePresence,
    Remember(Option<String>),
    Pair(String),
    Remote(String, Option<EchoLinkRemoteAction>),
    Tracks(String, String, u32),
    PhonePlay(String, String),
    // The catalog cover is optional on the wire for older two-field requests.
    PlayInterlude(
        String,
        String,
        #[serde(default, skip_serializing_if = "Option::is_none")] Option<String>,
    ),
    Page(String, crate::SharedLibraryQuery),
    Facets(String, crate::catalog::Facet),
    Locate(String, crate::SharedLibraryQuery, crate::SharedLookup),
    EnqueueCollection(String, crate::SharedLibraryQuery, bool),
    Cover(String, String, u32),
    Play {
        device: String,
        query: crate::SharedLibraryQuery,
        selected: String,
    },
    Enqueue(String, Vec<crate::SharedLibraryEntry>, bool),
    Targets,
    DownloadName(String, String),
    Save {
        device: String,
        song: String,
        path: PathBuf,
    },
    Send {
        device: String,
        path: PathBuf,
        desktop: bool,
    },
    Offer,
    Respond(uuid::Uuid, Option<PathBuf>),
}
```


## Folder scan tasks

```rust
pub(crate) enum Task {
    ProbeFolder(PathBuf, FolderProbe),
    RelocateFolder(PathBuf, PathBuf),
    Folder(PathBuf, FolderMode),
    LegacyFolder {
        root: PathBuf,
        revision: Option<String>,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        database: Option<PathBuf>,
    },
    ImportAudio {
        paths: Vec<PathBuf>,
        destination: Option<PathBuf>,
    },
    Resume {
        root: PathBuf,
        rediscover: bool,
    },
    Watch {
        root: PathBuf,
        paths: Vec<PathBuf>,
        full: bool,
        #[serde(default)]
        baseline: bool,
        excluded: Vec<PathBuf>,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        identity: Option<String>,
        #[serde(default)]
        legacy_database: Option<PathBuf>,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        source: Option<crate::catalog::Source>,
    },
}
```


## Folder scan modes

```rust
pub(crate) enum FolderMode {
    Import(Option<echo_library::FolderScanProfile>),
    SteamSoundtrack(String),
    ImportWithOptions(
        Option<echo_library::FolderScanProfile>,
        echo_library::FolderImportOptions,
    ),
    Changes(Option<String>),
}
```


## Track tag operations

```rust
pub(crate) enum Operation {
    Dsp(Box<super::dsp::Operation>),
    // Timed lyrics, like artwork, can exceed the JSON frame limit.
    Lyrics(Box<super::lyrics::Operation>),
    CurrentArtwork(echo_protocol::PlaybackId),
    CurrentStage(echo_protocol::PlaybackId),
    Album { album: String, track: String, patch: Arc<crate::AlbumTagPatch> },
    Read {
        source: Source,
        id: String,
    },
    Write {
        #[serde(default)]
        batch: Option<String>,
        source: Source,
        id: String,
        revision: TrackTagRevision,
        patch: Arc<[(TrackTag, Vec<String>)]>,
        custom: TrackCustomFields,
        cover: TrackCoverEdit,
    },
    Reload {
        source: Source,
        id: String,
    },
    OriginalCover {
        source: Source,
        id: String,
    },
    UndoSummary,
    UndoBatch(String),
    WriteVersions,
    DiscardWrites(Vec<String>),
    Resolve {
        path: PathBuf,
        version: String,
        retry: bool,
    },
    Pictures {
        source: Source,
        id: String,
        revision: TrackTagRevision,
        index: Option<usize>,
    },
    Rename {
        request: TrackRename,
        preview: bool,
    },
    FillMissing {
        id: String,
        patch: Vec<(TrackTag, Vec<String>)>,
        cover: Option<crate::TrackCoverDraft>,
    },
    Relocate {
        requests: Vec<TrackRelocation>,
        preview: bool,
    },
}
```
