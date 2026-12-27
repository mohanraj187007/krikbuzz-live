CREATE TABLE IF NOT EXISTS chat_messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  match_id VARCHAR(64) NOT NULL,
  cycle_id BIGINT UNSIGNED NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  author_name VARCHAR(120) NOT NULL,
  text VARCHAR(500) NOT NULL,
  moderation_category VARCHAR(64) NOT NULL DEFAULT 'safe',
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_chat_messages_match_id (match_id, id),
  CONSTRAINT fk_chat_match FOREIGN KEY (match_id) REFERENCES matches (id) ON DELETE CASCADE,
  CONSTRAINT fk_chat_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
