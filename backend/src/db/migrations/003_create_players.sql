CREATE TABLE IF NOT EXISTS players (
  id VARCHAR(64) NOT NULL,
  team_id VARCHAR(64) NOT NULL,
  name VARCHAR(120) NOT NULL,
  role ENUM('batter', 'bowler', 'allrounder', 'keeper') NOT NULL DEFAULT 'batter',
  batting_order TINYINT UNSIGNED NOT NULL,
  can_bowl TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_players_team_order (team_id, batting_order),
  CONSTRAINT fk_players_team FOREIGN KEY (team_id) REFERENCES teams (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
