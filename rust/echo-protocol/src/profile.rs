//! Location records shared by the desktop, local Core and command-line clients.

use std::{
    fs::{self, File, Metadata, OpenOptions},
    io::{self, Read},
    path::{Path, PathBuf},
};

use serde::{Deserialize, Serialize, de::DeserializeOwned};

const RECORD_LIMIT: u64 = 64 * 1024;
pub const MIGRATION_RECEIPT: &str = "migration-origin.json";

#[derive(Clone, Deserialize, PartialEq, Eq, Serialize)]
#[serde(untagged)]
pub enum Location {
    Initial(PathBuf),
    Migrated { folder: PathBuf, nonce: [u8; 16] },
}

impl Location {
    pub fn folder(&self) -> &Path {
        match self {
            Self::Initial(folder) | Self::Migrated { folder, .. } => folder,
        }
    }
}

#[derive(Clone, Deserialize, Serialize)]
pub struct Migration {
    pub source: PathBuf,
    pub parent: PathBuf,
    pub nonce: [u8; 16],
}

pub fn location_path(default_database: &Path) -> PathBuf {
    default_database.with_file_name("data-folder.json")
}

pub fn selected_folder(default_database: &Path) -> io::Result<Option<PathBuf>> {
    read_location(default_database)?
        .as_deref()
        .map(validate_location)
        .transpose()
}

pub fn read_location(default_database: &Path) -> io::Result<Option<Vec<u8>>> {
    read_record(&location_path(default_database))
}

pub fn validate_location(contents: &[u8]) -> io::Result<PathBuf> {
    let (path, nonce) = match decode(contents)? {
        Location::Initial(path) => (path, None),
        Location::Migrated { folder, nonce } => (folder, Some(nonce)),
    };
    if !path.is_absolute() {
        return Err(io::ErrorKind::InvalidData.into());
    }
    let check = || -> io::Result<()> {
        if !path.metadata()?.is_dir() {
            return Err(io::ErrorKind::NotADirectory.into());
        }
        if let Some(nonce) = nonce {
            check_migrated_folder(&path, nonce)?;
        }
        Ok(())
    };
    check()
        .map_err(|error| io::Error::new(error.kind(), format!("{error} · {}", path.display())))?;
    Ok(path)
}

fn check_migrated_folder(folder: &Path, nonce: [u8; 16]) -> io::Result<()> {
    if !read_json::<Migration>(&folder.join(MIGRATION_RECEIPT))?
        .is_some_and(|receipt| receipt.nonce == nonce)
    {
        return Err(io::Error::other(
            "迁移目标的身份记录不匹配，请检查原磁盘是否已连接",
        ));
    }
    // Library Protection can restore a missing database in a verified folder.
    let database = regular_metadata(&folder.join("library.sqlite"));
    match safe_metadata(&folder.join("library.sqlite.protection")) {
        Ok(metadata) if metadata.is_dir() => match database {
            Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(()),
            result => result.map(|_| ()),
        },
        Ok(_) => Err(io::ErrorKind::InvalidData.into()),
        Err(error) if error.kind() == io::ErrorKind::NotFound => database.map(|_| ()),
        Err(error) => Err(error),
    }
}

pub fn read_json<T: DeserializeOwned>(path: &Path) -> io::Result<Option<T>> {
    read_record(path)?.as_deref().map(decode).transpose()
}

fn read_record(path: &Path) -> io::Result<Option<Vec<u8>>> {
    let file = match File::open(path) {
        Ok(file) => file,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(None),
        Err(error) => return Err(error),
    };
    let mut contents = Vec::new();
    file.take(RECORD_LIMIT + 1).read_to_end(&mut contents)?;
    Ok(Some(contents))
}

fn decode<T: DeserializeOwned>(contents: &[u8]) -> io::Result<T> {
    if contents.len() as u64 > RECORD_LIMIT {
        return Err(io::ErrorKind::InvalidData.into());
    }
    serde_json::from_slice(contents).map_err(Into::into)
}

pub fn lock_location(default_database: &Path) -> io::Result<File> {
    try_lock(&default_database.with_file_name("data-folder-migration.lock"))
}

pub fn try_lock(path: &Path) -> io::Result<File> {
    reject_link_if_present(path)?;
    let file = OpenOptions::new()
        .read(true)
        .write(true)
        .create(true)
        .truncate(false)
        .open(path)?;
    file.try_lock().map_err(|error| match error {
        fs::TryLockError::WouldBlock => {
            io::Error::other("数据目录正在使用。请退出其他 ECHO 实例和后台共享后重试。")
        }
        fs::TryLockError::Error(error) => error,
    })?;
    Ok(file)
}

pub fn safe_metadata(path: &Path) -> io::Result<Metadata> {
    let metadata = fs::symlink_metadata(path)?;
    #[cfg(windows)]
    let reparse = {
        use std::os::windows::fs::MetadataExt;
        metadata.file_attributes() & 0x400 != 0
    };
    #[cfg(not(windows))]
    let reparse = false;
    if reparse || !(metadata.is_file() || metadata.is_dir()) {
        return Err(io::Error::other(format!(
            "数据目录含符号链接、重解析点或特殊文件 · {}",
            path.display()
        )));
    }
    Ok(metadata)
}

pub fn reject_link_if_present(path: &Path) -> io::Result<()> {
    match regular_metadata(path) {
        Ok(_) => Ok(()),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(error),
    }
}

pub fn regular_metadata(path: &Path) -> io::Result<Metadata> {
    let metadata = safe_metadata(path)?;
    if !metadata.is_file() {
        return Err(io::Error::other(format!(
            "预期为普通文件 · {}",
            path.display()
        )));
    }
    Ok(metadata)
}
