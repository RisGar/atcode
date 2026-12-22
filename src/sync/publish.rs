use std::collections::BTreeMap;
use std::{error::Error, path::PathBuf, sync::Arc};

use jacquard::{
    client::{
        Agent, AgentSessionExt, FileAuthStore,
        credential_session::{CredentialResumeResult, CredentialSession},
    },
    identity::JacquardResolver,
    session::SessionHint,
    types::string::{Datetime, RecordKey, Rkey},
};
use jacquard_lexicon::schema::LexiconSchema;
use jiff::Timestamp;
use rusqlite::Connection;

use crate::lexicons::{DailySummary, Entry, LANG_MAX_LEN, PROJECT_MAX_LEN};

#[derive(Debug)]
struct SummaryPerLanguage {
    day: String,
    lang: String,
    project: String,
    duration_seconds: i64,
    heartbeat_count: i64,
    last_ts: i64,
}

/// fit project & language names into max limit in atproto lexicon
fn fit_len(s: &str, n: usize) -> String {
    let mut s = s.to_owned();
    s.truncate(s.floor_char_boundary(n));
    s
}
fn build_record_structure(
    (day, summaries): (&str, &[SummaryPerLanguage]),
) -> Result<(RecordKey<Rkey>, DailySummary<String>), Box<dyn Error>> {
    let entries = summaries
        .iter()
        .map(|summary| Entry {
            lang: fit_len(&summary.lang, LANG_MAX_LEN),
            project: fit_len(&summary.project, PROJECT_MAX_LEN),
            duration_seconds: summary.duration_seconds,
            heartbeat_count: summary.heartbeat_count,
        })
        .collect::<Vec<_>>();

    let last_ts: Datetime =
        Timestamp::from_second(summaries.iter().map(|s| s.last_ts).max().unwrap_or(0))?
            .to_string()
            .parse()?;

    let daily_summary = DailySummary {
        day: day.into(),
        total_duration_seconds: summaries.iter().map(|s| s.duration_seconds).sum(),
        entries,
        updated_at: last_ts,
    };

    daily_summary
        .validate()
        .map_err(|err| format!("invalid daily summary for {day}: {err}"))?;

    let rkey: RecordKey<Rkey> = RecordKey::any_owned(day)?;

    Ok((rkey, daily_summary))
}

pub(super) async fn sync_dirty_summaries(
    auth_store: PathBuf,
    conn: &mut Connection,
) -> Result<usize, Box<dyn Error>> {
    let dirty_summaries = {
        let mut stmt = conn.prepare("SELECT day, lang, project, duration_seconds, heartbeat_count, last_ts
                                                       FROM daily_summaries
                                                       WHERE day IN (SELECT DISTINCT day FROM daily_summaries WHERE pds_pushed = 0)
                                                       ORDER BY day, lang, project")?; // pick out all summaries from each day where there is somthing not synced yet

        stmt.query_map([], |row| {
            Ok(SummaryPerLanguage {
                day: row.get(0)?,
                lang: row.get(1)?,
                project: row.get(2)?,
                duration_seconds: row.get(3)?,
                heartbeat_count: row.get(4)?,
                last_ts: row.get(5)?,
            })
        })?
        .collect::<rusqlite::Result<Vec<_>>>()?
    };

    if dirty_summaries.is_empty() {
        return Ok(0);
    }

    let store = FileAuthStore::try_new(auth_store)?;
    let resolver = JacquardResolver::default();

    let session = CredentialSession::new(Arc::new(store), Arc::new(resolver));
    if matches!(
        session.resume(&SessionHint::any()).await?,
        CredentialResumeResult::LoginRequired(_) // either `Resumed` (success) or this
    ) {
        return Err("please run `atcode login --handle <alice.bsky.social>` to login".into());
    }

    let agent = Agent::from(session);

    let by_day = dirty_summaries.into_iter().fold(
        BTreeMap::<String, Vec<SummaryPerLanguage>>::new(),
        |mut map, summary| {
            map.entry(summary.day.clone()).or_default().push(summary);
            map
        },
    );

    let mut pushed = 0;
    for (day, summaries) in by_day {
        let (rkey, record) = build_record_structure((&day, &summaries))?;
        agent.put_record(rkey, record).await?;

        conn.execute(
            "UPDATE daily_summaries
                       SET pds_pushed = 1, synced_at = unixepoch()
                       WHERE day = ?1 ",
            [&day],
        )?;

        pushed += summaries.len();
    }

    Ok(pushed)
}
