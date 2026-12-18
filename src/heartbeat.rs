use std::{error::Error, path::PathBuf};

use crate::database;

// Keep free of any network calls, this should not take more than 10ms
pub fn heartbeat(
    state_dir: PathBuf,
    lang: &str,
    project: &str,
    is_write: bool,
) -> Result<(), Box<dyn Error>> {
    let conn = database::open(&state_dir.join("db.sqlite"))?;

    conn.execute(
        "INSERT INTO heartbeats (lang, project, is_write)
              VALUES (?1, ?2, ?3)",
        (lang, project, is_write),
    )?;

    Ok(())
}
