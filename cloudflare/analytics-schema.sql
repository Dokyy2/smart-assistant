CREATE TABLE IF NOT EXISTS daily_stats (
    day TEXT PRIMARY KEY,
    visits INTEGER NOT NULL DEFAULT 0,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    duration_sessions INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS hourly_stats (
    day TEXT NOT NULL,
    hour INTEGER NOT NULL CHECK(hour BETWEEN 0 AND 23),
    visits INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (day, hour)
);

CREATE TABLE IF NOT EXISTS service_stats (
    day TEXT NOT NULL,
    hour INTEGER NOT NULL CHECK(hour BETWEEN 0 AND 23),
    service_name TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (day, hour, service_name)
);

CREATE TABLE IF NOT EXISTS lifetime_stats (
    id INTEGER PRIMARY KEY CHECK(id = 1),
    visits INTEGER NOT NULL DEFAULT 0
);

INSERT OR IGNORE INTO lifetime_stats (id, visits)
SELECT 1, COALESCE(SUM(visits), 0) FROM daily_stats;

CREATE TABLE IF NOT EXISTS active_sessions (
    session_id TEXT PRIMARY KEY,
    last_seen INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS active_sessions_last_seen_idx ON active_sessions(last_seen);

CREATE TABLE IF NOT EXISTS content_feedback (
    day TEXT NOT NULL,
    target TEXT NOT NULL CHECK(target IN ('office', 'hospital')),
    answer TEXT NOT NULL CHECK(answer IN ('helpful', 'needs_update')),
    count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (day, target, answer)
);

