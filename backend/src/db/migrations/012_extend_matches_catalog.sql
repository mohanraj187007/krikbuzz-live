-- Backward-compatible extension of `matches` to support global categories,
-- tournaments, venues, scheduling, and explicit simulation metadata.
-- Existing rows (including match ID `demo`) keep working untouched.
ALTER TABLE matches
  ADD COLUMN category VARCHAR(32) NOT NULL DEFAULT 'international',
  ADD COLUMN tournament_name VARCHAR(120) NOT NULL DEFAULT 'International T20',
  ADD COLUMN venue VARCHAR(160) NOT NULL DEFAULT 'Wankhede Stadium, Mumbai',
  ADD COLUMN match_status VARCHAR(24) NOT NULL DEFAULT 'live',
  ADD COLUMN scheduled_at TIMESTAMP NULL DEFAULT NULL,
  ADD COLUMN is_simulated TINYINT(1) NOT NULL DEFAULT 1;
