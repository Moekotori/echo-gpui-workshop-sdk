//! Bounded length-prefixed JSON over the local byte stream.
use std::io;

use serde::{Serialize, de::DeserializeOwned};
use tokio::io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt};

// Embedded pictures total up to 32 MiB, plus tag descriptors and the operation envelope.
pub const MAX_TAG_PAYLOAD: usize = 34 * 1024 * 1024;

pub fn validate_tag_size(size: usize) -> io::Result<()> {
    if size == 0 || size > MAX_TAG_PAYLOAD {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "Invalid Core tag payload size",
        ));
    }
    Ok(())
}

pub const MAX_HISTORY_EXPORT: usize = 16 * 1024 * 1024;
pub const MAX_FRAME: usize = 512 * 1024;
pub const MAX_WORKSPACE_CONTROL: usize = 32 * 1024 * 1024;

pub fn validate_workspace_control_size(size: usize) -> io::Result<()> {
    if size == 0 || size > MAX_WORKSPACE_CONTROL {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "Core playback command exceeds the workspace payload size limit",
        ));
    }
    Ok(())
}

pub struct BoundedPayload<const LIMIT: usize>(Vec<u8>);

impl<const LIMIT: usize> BoundedPayload<LIMIT> {
    pub fn new() -> Self {
        Self(Vec::new())
    }
    pub fn into_bytes(self) -> Vec<u8> {
        self.0
    }
}

impl<const LIMIT: usize> io::Write for BoundedPayload<LIMIT> {
    fn write(&mut self, bytes: &[u8]) -> io::Result<usize> {
        if bytes.len() > LIMIT - self.0.len() {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "Core payload exceeds size limit",
            ));
        }
        self.0.extend_from_slice(bytes);
        Ok(bytes.len())
    }
    fn flush(&mut self) -> io::Result<()> {
        Ok(())
    }
}

pub fn encode_workspace_control(value: &impl Serialize) -> io::Result<Vec<u8>> {
    encode_json::<MAX_WORKSPACE_CONTROL>(value)
}

pub fn encode_json<const LIMIT: usize>(value: &impl Serialize) -> io::Result<Vec<u8>> {
    let mut payload = BoundedPayload::<LIMIT>::new();
    serde_json::to_writer(&mut payload, value).map_err(io::Error::other)?;
    Ok(payload.into_bytes())
}

/// Used only after a SubmitWorkspace header has been accepted by the transport.
pub async fn read_workspace_control(
    stream: &mut (impl AsyncRead + Unpin),
    size: usize,
) -> io::Result<Vec<u8>> {
    validate_workspace_control_size(size)?;
    let mut bytes = vec![0; size];
    stream.read_exact(&mut bytes).await?;
    Ok(bytes)
}

pub async fn write_workspace_control(
    stream: &mut (impl AsyncWrite + Unpin),
    bytes: &[u8],
) -> io::Result<()> {
    validate_workspace_control_size(bytes.len())?;
    stream.write_all(bytes).await?;
    stream.flush().await
}

pub async fn read<T: DeserializeOwned>(stream: &mut (impl AsyncRead + Unpin)) -> io::Result<T> {
    let size = stream.read_u32().await? as usize;
    if size == 0 || size > MAX_FRAME {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "invalid Core frame size",
        ));
    }
    let mut bytes = vec![0; size];
    stream.read_exact(&mut bytes).await?;
    serde_json::from_slice(&bytes).map_err(io::Error::other)
}

pub async fn write<T: Serialize>(
    stream: &mut (impl AsyncWrite + Unpin),
    value: &T,
) -> io::Result<()> {
    let bytes = serde_json::to_vec(value).map_err(io::Error::other)?;
    if bytes.len() > MAX_FRAME {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "Core frame too large",
        ));
    }
    stream.write_u32(bytes.len() as u32).await?;
    stream.write_all(&bytes).await?;
    stream.flush().await
}
