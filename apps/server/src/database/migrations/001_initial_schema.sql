-- LangTa Initial MySQL Schema (Migration 001)
-- Charset: utf8mb4, UTC timestamps, PK/FK/Unique/Indexes

CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(64) PRIMARY KEY,
  applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) PRIMARY KEY,
  username VARCHAR(32) NOT NULL UNIQUE,
  email VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  status ENUM('active', 'disabled') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id CHAR(36) PRIMARY KEY,
  display_name VARCHAR(64) NOT NULL,
  avatar_key VARCHAR(64) NOT NULL DEFAULT 'default',
  preferred_language VARCHAR(16) NOT NULL DEFAULT 'vi',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_settings (
  user_id CHAR(36) PRIMARY KEY,
  graphics_settings JSON NOT NULL,
  audio_settings JSON NOT NULL,
  gameplay_settings JSON NOT NULL,
  accessibility_settings JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_settings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS auth_sessions (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  session_token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMP NOT NULL,
  revoked_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_used_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sessions_user (user_id),
  INDEX idx_sessions_expires (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS game_worlds (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  world_name VARCHAR(80) NOT NULL,
  world_seed VARCHAR(80) NOT NULL,
  world_region ENUM('bac_bo', 'trung_bo', 'nam_bo') NOT NULL DEFAULT 'bac_bo',
  world_width INT NOT NULL,
  world_height INT NOT NULL,
  world_status ENUM('active', 'archived') NOT NULL DEFAULT 'active',
  generation_version INT NOT NULL DEFAULT 1,
  latest_save_revision INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  last_played_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_worlds_user (user_id, world_status),
  CONSTRAINT fk_worlds_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS game_saves (
  id CHAR(36) PRIMARY KEY,
  world_id CHAR(36) NOT NULL,
  save_revision INT NOT NULL,
  save_type ENUM('manual', 'autosave', 'recovery', 'import') NOT NULL DEFAULT 'manual',
  schema_version INT NOT NULL,
  game_data_version VARCHAR(32) NOT NULL,
  simulation_version VARCHAR(32) NOT NULL,
  snapshot_data LONGTEXT NOT NULL,
  snapshot_checksum CHAR(8) NOT NULL,
  game_tick INT NOT NULL,
  game_day INT NOT NULL,
  village_level INT NOT NULL,
  population INT NOT NULL,
  idempotency_key VARCHAR(128) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_world_revision (world_id, save_revision),
  UNIQUE KEY uq_world_idempotency (world_id, idempotency_key),
  INDEX idx_saves_world_created (world_id, created_at),
  CONSTRAINT fk_saves_world FOREIGN KEY (world_id) REFERENCES game_worlds(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
