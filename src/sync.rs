use std::{error::Error, path::PathBuf};

use jiff::{Timestamp, tz::TimeZone};
use rusqlite::{Connection, OptionalExtension, TransactionBehavior};

use crate::database;

#[derive(Debug)]
struct Heartbeat {
    id: i64,
    timestamp: i64,
    lang: String,
    project: String,
}

#[derive(Debug)]
struct PrevBeat {
    timestamp: i64,
    lang: String,
    project: String,
}

fn day_of_timestamp(timestamp: i64) -> String {
    Timestamp::from_second(timestamp)
        .expect("valid unix timestamp")
        .to_zoned_datetime(TimeZone::UTC)
        .date()
        .to_string()
}

fn aggregate_heartbeats(conn: &mut Connection, idle_timeout: i64) -> Result<usize, Box<dyn Error>> {
    let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;

    let unsynced: Vec<Heartbeat> = {
        let mut stmt = tx.prepare(
            "SELECT id, timestamp, lang, project
                  FROM heartbeats
                  WHERE synced = 0
                  ORDER BY timestamp ASC, id ASC",
        )?;

        stmt.query_map([], |row| {
            Ok(Heartbeat {
                id: row.get(0)?,
                timestamp: row.get(1)?,
                lang: row.get(2)?,
                project: row.get(3)?,
            })
        })?
        .collect::<rusqlite::Result<Vec<_>>>()?
    };

    if unsynced.is_empty() {
        return Ok(0);
    }

    let mut prev: Option<PrevBeat> = {
        let get_meta = |key: &str| -> rusqlite::Result<Option<String>> {
            tx.query_row(
                "SELECT value
                  FROM meta 
                  WHERE key = ?1",
                [key],
                |row| row.get(0),
            )
            .optional()
        };

        match (
            get_meta("last_hb_timestamp")?,
            get_meta("last_hb_lang")?,
            get_meta("last_hb_project")?,
        ) {
            (Some(timestamp), Some(lang), Some(project)) => {
                timestamp.parse::<i64>().ok().map(|timestamp| PrevBeat {
                    timestamp,
                    lang,
                    project,
                })
            }
            _ => None,
        }
    };

    {
        // prepare a sqlite statement which will insert or update properly: https://sqlite.org/lang_upsert.html
        let mut upsert = tx.prepare(
            "INSERT INTO daily_summaries
                    (day, lang, project, duration_seconds, heartbeat_count, last_ts, rkey, pds_dirty)
                  VALUES
                    (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1)
                  ON CONFLICT(day, lang, project) DO UPDATE SET
                    duration_seconds = duration_seconds + excluded.duration_seconds,
                    heartbeat_count  = heartbeat_count + excluded.heartbeat_count,
                    last_ts          = MAX(last_ts, excluded.last_ts),
                    pds_dirty        = 1",
        )?;

        for hb in &unsynced {
            // credit gap to previous hb if it exists
            if let Some(ref p) = prev {
                let gap = hb.timestamp - p.timestamp;
                let day = day_of_timestamp(p.timestamp);
                let rkey = format!("{day}");

                if gap > 0 && gap <= idle_timeout {
                    upsert.execute((
                        &day,
                        &p.lang,
                        &p.project,
                        gap,  // increase prev entry by gap
                        0i64, // heartbeat could be on different day, so is counted separately
                        p.timestamp,
                        &rkey,
                    ))?;
                }
            }

            let day = day_of_timestamp(hb.timestamp);
            let rkey = format!("{day}");

            // set increase hb count and set timestamp for current hb
            upsert.execute((
                &day,
                &hb.lang,
                &hb.project,
                0i64, // don't increase the duration as we do that for the last entry
                1i64, // heartbeat + 1
                hb.timestamp,
                &rkey,
            ))?;

            // increment hb in rust (pushed to db later)
            prev = Some(PrevBeat {
                timestamp: hb.timestamp,
                lang: hb.lang.clone(),
                project: hb.project.clone(),
            })
        }
    }

    // push final "prev" into db
    if let Some(p) = prev {
        let mut set_meta =
            tx.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES (?1, ?2)")?;

        set_meta.execute(("last_hb_timestamp", p.timestamp.to_string()))?;
        set_meta.execute(("last_hb_lang", &p.lang))?;
        set_meta.execute(("last_hb_project", &p.project))?;
    };

    // mark processed rows as synced
    let max_heartbeat_id = unsynced.iter().map(|h| h.id).max().unwrap(); // can't be empty because it is check before
    tx.execute(
        "UPDATE heartbeats
              SET synced = 1
              WHERE synced = 0 AND id <= ?1",
        [max_heartbeat_id],
    )?;

    tx.commit()?;

    Ok(unsynced.len())
}

fn sync_dirty_summaries(conn: &mut Connection) -> Result<usize, Box<dyn Error>> {
    // todo!("query all pds_dirty summaries");
    // todo!("authenticate with app password");
    // todo!("sync to PDS with deterministic rkey to prevent duplicates");
    // todo!("set pds_pushed=1 on success");

    Ok(0)
}

pub fn sync(state_dir: PathBuf, idle_timeout: i64, dry_run: bool) -> Result<(), Box<dyn Error>> {
    // TODO: Prevent overlapping sync runs

    let mut conn = database::open(&state_dir.join("db.sqlite"))?;

    let _ = aggregate_heartbeats(&mut conn, idle_timeout)?;

    if dry_run {
        return Ok(());
    }

    let _ = sync_dirty_summaries(&mut conn)?;

    Ok(())
}
