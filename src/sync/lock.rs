use std::{
    fs::{File, OpenOptions, TryLockError},
    io,
    path::Path,
};

pub(super) fn acquire_sync_lock(file_lock: &Path) -> Result<Option<File>, io::Error> {
    let file = OpenOptions::new()
        .create(true)
        .read(true)
        .write(true)
        .open(file_lock)?;

    match file.try_lock() {
        Ok(_) => Ok(Some(file)),
        Err(TryLockError::WouldBlock) => Ok(None), // lock not acquired
        Err(TryLockError::Error(err)) => return Err(err),
    }
}
