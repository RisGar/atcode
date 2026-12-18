use std::path::Path;
use std::time::Duration;

use include_dir::{Dir, include_dir};
use rusqlite::Connection;
use rusqlite_migration::Migrations;

static MIGRATION_DIR: Dir<'static> = include_dir!("$CARGO_MANIFEST_DIR/migrations");

pub fn open(path: &Path) -> Result<Connection, Box<dyn std::error::Error>> {
    let mut conn = Connection::open(path)?;

    conn.busy_timeout(Duration::from_secs(5))?;

    conn.pragma_update(None, "journal_mode", "WAL")?;
    conn.pragma_update(None, "synchronous", "NORMAL")?;

    let migrations = Migrations::from_directory(&MIGRATION_DIR).expect("invalid migrations dir");

    migrations.to_latest(&mut conn)?;

    Ok(conn)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn migrations_are_valid() {
        let migrations =
            Migrations::from_directory(&MIGRATION_DIR).expect("invalid migrations dir");
        assert!(migrations.validate().is_ok());
    }

    #[test]
    fn open_applies_all_migrations() {
        let conn = open(Path::new(":memory:")).unwrap();

        for table in ["heartbeats", "daily_summaries", "meta"] {
            let found: i64 = conn
                .query_row(
                    "SELECT count(*) FROM sqlite_master WHERE type = 'table' AND name = ?1",
                    [table],
                    |row| row.get(0),
                )
                .unwrap();
            assert_eq!(found, 1, "missing table {table}");
        }
    }
}
