CREATE TABLE IF NOT EXISTS match_state (
  match_id VARCHAR(64) NOT NULL,
  current_cycle_id BIGINT UNSIGNED NULL,
  last_seq BIGINT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('live', 'completed') NOT NULL DEFAULT 'live',
  state_json JSON NOT NULL,
  lease_owner VARCHAR(128) NULL,
  lease_expires_at DATETIME(3) NULL,
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (match_id),
  CONSTRAINT fk_match_state_match FOREIGN KEY (match_id) REFERENCES matches (id) ON DELETE CASCADE,
  CONSTRAINT fk_match_state_cycle FOREIGN KEY (current_cycle_id) REFERENCES match_cycles (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
