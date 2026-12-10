-- 002_rate_limit_counters.sql
-- Shared PostgreSQL counter store for stateless serverless rate limiting

CREATE TABLE IF NOT EXISTS rate_limit_counters (
  bucket_key VARCHAR(200) PRIMARY KEY,
  hits INTEGER NOT NULL DEFAULT 1,
  reset_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_reset_at
  ON rate_limit_counters (reset_at);
