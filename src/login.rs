use std::{error::Error, path::PathBuf};

use crate::database;

pub fn login(state_dir: PathBuf, handle: &str) -> Result<(), Box<dyn Error>> {
    let db = database::open(&state_dir.join("db.sqlite"))?;
    Ok(())
}
