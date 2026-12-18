-- Raw heartbeats appended by `atcode beat`
CREATE TABLE IF NOT EXISTS heartbeats (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp   INTEGER NOT NULL DEFAULT (unixepoch()),
    lang        TEXT    NOT NULL,             -- Neovim filetype, e.g. 'rust', 'lua'
    project     TEXT    NOT NULL,             -- Basename or local hash (no full paths)
    is_write    INTEGER NOT NULL DEFAULT 0,   -- 1 if triggered by BufWritePost, else 0
    synced      INTEGER NOT NULL DEFAULT 0    -- 0 = pending rollup, 1 = processed
);

CREATE INDEX IF NOT EXISTS idx_heartbeats_unsynced
    ON heartbeats (synced, ts)
    WHERE synced = 0;

-- Aggregated daily rollups pushed to your PDS via putRecord
-- Keying by (day, lang, project) makes re-syncing idempotent
CREATE TABLE IF NOT EXISTS daily_summaries (
    day              TEXT    NOT NULL,        -- 'YYYY-MM-DD' (UTC or your local TZ)
    lang             TEXT    NOT NULL,
    project          TEXT    NOT NULL,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    heartbeat_count  INTEGER NOT NULL DEFAULT 0,
    last_ts          INTEGER NOT NULL,        -- Latest heartbeat timestamp folded in
    rkey             TEXT    NOT NULL,        -- ATProto record key (e.g. '2026-12-18' or deterministic hash)
    pds_dirty        INTEGER NOT NULL DEFAULT 1, -- 1 = needs putRecord to PDS
    synced_at        INTEGER,                 -- Last successful PDS upload (Unix epoch)
    PRIMARY KEY (day, lang, project)
);

CREATE INDEX IF NOT EXISTS idx_daily_dirty
    ON daily_summaries (pds_dirty)
    WHERE pds_dirty = 1;

-- Simple key-value metadata (last sync cursor, local salt for hashing project names, etc.)
CREATE TABLE IF NOT EXISTS meta (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
