//! Workshop service discovery and the dedicated music-provider connection.
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Source {
    pub id: String,
    pub title: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub capabilities: Option<SourceCapabilities>,
    /// Older provider connections only understand search, browse and resolve.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub catalog_details: bool,
    #[serde(default)]
    pub browse: bool,
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Catalog {
    List,
    Labels,
    Search,
    Browse,
    Detail,
    AlbumShelf,
    TrackLike,
}

#[derive(Serialize, Deserialize)]
pub struct Call {
    pub method: Method,
    pub input: serde_json::Value,
}

#[derive(Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Method {
    Search,
    Browse,
    Detail,
    AlbumShelf,
    TrackLike,
    Resolve,
    ReleaseStream,
}

impl Method {
    pub fn name(self) -> &'static str {
        match self {
            Self::Search => "contribution.search",
            Self::Browse => "contribution.browse",
            Self::Detail => "contribution.detail",
            Self::AlbumShelf => "contribution.albumShelf",
            Self::TrackLike => "contribution.trackLike",
            Self::Resolve => "contribution.resolve",
            Self::ReleaseStream => "contribution.releaseStream",
        }
    }
}

/// Calls address a command registered by an active plugin in the Core process.
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Commands {
    List,
    Invoke {
        plugin_id: String,
        command_id: String,
        input: serde_json::Value,
    },
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CommandDescriptor<S = String> {
    pub plugin_id: S,
    pub command_id: S,
    pub title: S,
}

/// A single, consistent view of both public registries, shared by all zones.
#[derive(Debug, Serialize, Deserialize)]
pub struct DiscoverySnapshot {
    pub revision: u64,
    pub sources: Vec<SourceDescriptor>,
    pub commands: Vec<CommandDescriptor>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SourceDescriptor<S = String> {
    pub plugin: S,
    pub provider: S,
    pub title: S,
    pub browse: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub capabilities: Option<SourceCapabilities>,
}

/// Static, public operations only. Identities and session settings stay with the provider.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SourceCapabilities {
    pub session: bool,
    pub stream: bool,
    pub detail: bool,
    pub album_shelf: bool,
    pub track_like: bool,
}

pub const MAX_DISCOVERY_BYTES: usize = 32 * 1024 * 1024;

#[derive(Debug, Serialize, Deserialize)]
pub struct ServiceCommand {
    pub id: String,
    pub title: String,
}

/// Published atomically for the lifetime of one same-user IPC connection.
#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct AppContributions {
    pub sources: Vec<Source>,
    pub commands: Vec<ServiceCommand>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum ProviderEvent {
    Released,
    Call {
        id: u64,
        method: String,
        input: serde_json::Value,
    },
    Cancel {
        id: u64,
    },
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ProviderReply {
    pub id: u64,
    #[serde(flatten)]
    pub result: ProviderResult,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(untagged)]
pub enum ProviderResult {
    Error { error: String },
    Value { value: serde_json::Value },
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(untagged)]
pub enum ProviderMessage {
    Reply(ProviderReply),
    Control(ProviderControl),
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum ProviderControl {
    Release,
}
