mod aggregate;
mod publish;

use std::{error::Error, path::PathBuf};

use crate::database;

pub async fn sync(
    state_dir: PathBuf,
    idle_timeout: i64,
    dry_run: bool,
) -> Result<(), Box<dyn Error>> {
    // TODO: Prevent overlapping sync runs

    let mut conn = database::open(&state_dir.join("db.sqlite"))?;

    let synced_heartbeats = aggregate::aggregate_heartbeats(&mut conn, idle_timeout)?;
    log::info!("synced {} heartbeats", synced_heartbeats);

    if dry_run {
        return Ok(());
    }

    let pushed_summaries =
        publish::sync_dirty_summaries(state_dir.join("auth.json"), &mut conn).await?;
    log::info!("pushed {} daily summary entries to pds", pushed_summaries);

    Ok(())
}
