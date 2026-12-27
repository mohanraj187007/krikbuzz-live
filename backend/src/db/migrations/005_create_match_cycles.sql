CREATE TABLE IF NOT EXISTS match_cycles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  match_id VARCHAR(64) NOT NULL,
  cycle_number INT UNSIGNED NOT NULL,
  status ENUM('live', 'completed') NOT NULL DEFAULT 'live',
  batting_first_team_id VARCHAR(64) NOT NULL,
  chasing_team_id VARCHAR(64) NOT NULL,
  winner_team_id VARCHAR(64) NULL,
  result_text VARCHAR(255) NULL,
  started_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  completed_at TIMESTAMP(3) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_match_cycles_match_number (match_id, cycle_number),
  KEY idx_match_cycles_match_status (match_id, status),
  CONSTRAINT fk_match_cycles_match FOREIGN KEY (match_id) REFERENCES matches (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
