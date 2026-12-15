CREATE TABLE IF NOT EXISTS accounts (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL COLLATE NOCASE UNIQUE,
    display_name TEXT,
    password_hash TEXT NOT NULL,
    auth_version INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS runs (
    id INTEGER PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES accounts(id),
    run_id TEXT NOT NULL,
    score INTEGER NOT NULL,
    wave INTEGER NOT NULL,
    defeated INTEGER NOT NULL,
    combat_ms INTEGER NOT NULL,
    finished_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (account_id, run_id)
);

CREATE INDEX IF NOT EXISTS runs_recent ON runs(account_id, id DESC);
