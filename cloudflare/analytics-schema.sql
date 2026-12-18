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
