-- One bounded set of counters for this demo. No transcripts and no raw IPs.
CREATE TABLE IF NOT EXISTS kratko_quota (
  bucket text PRIMARY KEY,
  used integer NOT NULL CHECK (used > 0)
);
