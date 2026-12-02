-- LangTa Online, Social, Marketplace, Cooperative & Events Schema (Migration 002)
-- Charset: utf8mb4, UTC timestamps, PK/FK/Unique/Indexes

ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS bio VARCHAR(280) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS selected_title VARCHAR(64) NOT NULL DEFAULT 'Trưởng xóm',
  ADD COLUMN IF NOT EXISTS visibility ENUM('public', 'friends', 'private') NOT NULL DEFAULT 'public',
  ADD COLUMN IF NOT EXISTS allow_friend_requests TINYINT(1) NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS allow_village_visits TINYINT(1) NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS friend_requests (
  id CHAR(36) PRIMARY KEY,
  from_user_id CHAR(36) NOT NULL,
  to_user_id CHAR(36) NOT NULL,
  status ENUM('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_fr_to_status (to_user_id, status),
  INDEX idx_fr_from_status (from_user_id, status),
  CONSTRAINT fk_fr_from FOREIGN KEY (from_user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_fr_to FOREIGN KEY (to_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS friendships (
  user_a CHAR(36) NOT NULL,
  user_b CHAR(36) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_a, user_b),
  CONSTRAINT fk_friend_a FOREIGN KEY (user_a) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_friend_b FOREIGN KEY (user_b) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS blocked_users (
  blocker_id CHAR(36) NOT NULL,
  blocked_id CHAR(36) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (blocker_id, blocked_id),
  CONSTRAINT fk_block_blocker FOREIGN KEY (blocker_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_block_blocked FOREIGN KEY (blocked_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS public_village_snapshots (
  id CHAR(36) PRIMARY KEY,
  owner_user_id CHAR(36) NOT NULL UNIQUE,
  village_name VARCHAR(80) NOT NULL,
  region_id ENUM('bac_bo', 'trung_bo', 'nam_bo') NOT NULL,
  schema_version INT NOT NULL DEFAULT 1,
  snapshot_json LONGTEXT NOT NULL,
  likes_count INT NOT NULL DEFAULT 0,
  published_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_pub_village_owner FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS online_wallets (
  user_id CHAR(36) PRIMARY KEY,
  online_coins INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_wallet_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS online_inventories (
  user_id CHAR(36) NOT NULL,
  resource_id VARCHAR(64) NOT NULL,
  quantity INT NOT NULL DEFAULT 0,
  escrow_quantity INT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, resource_id),
  CONSTRAINT fk_online_inv_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS marketplace_listings (
  id CHAR(36) PRIMARY KEY,
  seller_user_id CHAR(36) NOT NULL,
  resource_id VARCHAR(64) NOT NULL,
  quantity INT NOT NULL,
  remaining_quantity INT NOT NULL,
  unit_price INT NOT NULL,
  status ENUM('ACTIVE', 'PARTIALLY_SOLD', 'SOLD_OUT', 'CANCELLED', 'EXPIRED') NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NOT NULL,
  INDEX idx_market_active (status, resource_id, unit_price),
  CONSTRAINT fk_listing_seller FOREIGN KEY (seller_user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS online_transactions (
  id CHAR(36) PRIMARY KEY,
  kind VARCHAR(32) NOT NULL,
  user_id CHAR(36) NOT NULL,
  counterparty_user_id CHAR(36) NULL,
  resource_id VARCHAR(64) NULL,
  quantity INT NULL,
  coin_delta INT NOT NULL DEFAULT 0,
  idempotency_key VARCHAR(128) NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_tx_user_created (user_id, created_at),
  CONSTRAINT fk_tx_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cooperatives (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  description VARCHAR(280) NOT NULL DEFAULT '',
  emblem VARCHAR(32) NOT NULL DEFAULT 'bamboo',
  leader_user_id CHAR(36) NOT NULL,
  level INT NOT NULL DEFAULT 1,
  member_capacity INT NOT NULL DEFAULT 20,
  public_visibility TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_coop_leader FOREIGN KEY (leader_user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cooperative_members (
  cooperative_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  role ENUM('LEADER', 'DEPUTY', 'MEMBER') NOT NULL DEFAULT 'MEMBER',
  contribution_points INT NOT NULL DEFAULT 0,
  joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (cooperative_id, user_id),
  UNIQUE KEY uq_coop_single_membership (user_id),
  CONSTRAINT fk_cm_coop FOREIGN KEY (cooperative_id) REFERENCES cooperatives(id) ON DELETE CASCADE,
  CONSTRAINT fk_cm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  category VARCHAR(32) NOT NULL,
  title VARCHAR(100) NOT NULL,
  message VARCHAR(280) NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notif_user_read (user_id, is_read, created_at),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS beta_feedback (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NULL,
  category ENUM('bug', 'suggestion', 'balance', 'ui') NOT NULL,
  description VARCHAR(1000) NOT NULL,
  game_version VARCHAR(32) NOT NULL,
  diagnostics_json JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
