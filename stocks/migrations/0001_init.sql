-- Everything the user writes is one record. Deleting only marks it, so it can be undone.
CREATE TABLE records (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  ticker TEXT,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE images (id TEXT PRIMARY KEY, mime TEXT NOT NULL, data BLOB NOT NULL, created_at INTEGER NOT NULL);
-- Market data cache, safe to empty at any time.
CREATE TABLE cache (key TEXT PRIMARY KEY, data TEXT NOT NULL, fetched_at INTEGER NOT NULL);
CREATE TABLE login_fails (ip TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX login_fails_ip ON login_fails (ip, at);
