mod aggregate;
mod lock;
mod publish;

use std::{error::Error, path::PathBuf};

use crate::database;

pub async fn sync(
    state_dir: PathBuf,
    idle_timeout: i64,
    dry_run: bool,
) -> Result<(), Box<dyn Error>> {
    let Some(lock) = lock::acquire_sync_lock(&state_dir.join("sync.lock"))? else {
        log::info!("sync already running, skipping");
        return Ok(());
    };

    let mut conn = database::open(&state_dir.join("db.sqlite"))?;

    let synced_heartbeats = aggregate::aggregate_heartbeats(&mut conn, idle_timeout)?;
    log::info!("synced {} heartbeats", synced_heartbeats);

    if dry_run {
        log::info!("dry run, skipped pushing to pds")
    } else {
        let pushed_summaries =
            publish::sync_dirty_summaries(state_dir.join("auth.json"), &mut conn).await?;
        log::info!("pushed {} daily summary entries to pds", pushed_summaries);
    }

    lock.unlock()?;

    Ok(())
}
