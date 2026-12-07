CREATE TABLE IF NOT EXISTS rules (id TEXT PRIMARY KEY, keyword_key TEXT NOT NULL UNIQUE, config TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS deliveries (event_id TEXT NOT NULL, action TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('pending','sent','failed','simulated')), created_at INTEGER NOT NULL DEFAULT (unixepoch()), PRIMARY KEY(event_id,action));
