-- Anonymous by design: no user table and no personal data column.
CREATE TABLE session (
  id TEXT PRIMARY KEY CHECK (length(id) = 64), -- HMAC-SHA256 of the cookie. The cookie itself is never stored.
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX session_expires ON session (expires_at);

CREATE TABLE saved_plan (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES session (id) ON DELETE CASCADE,
  city TEXT NOT NULL CHECK (length(city) <= 60),
  locality TEXT NOT NULL CHECK (length(locality) <= 48),
  plan TEXT NOT NULL CHECK (length(plan) <= 60000), -- Validated on write and again on read.
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX saved_plan_session ON saved_plan (session_id, created_at);

-- Short-lived cache, pending plans and daily totals.
CREATE TABLE kv (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX kv_expires ON kv (expires_at);
