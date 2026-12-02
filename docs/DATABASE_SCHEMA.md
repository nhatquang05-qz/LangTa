# Lược đồ Cơ sở dữ liệu MySQL (Phase 8.1)

Tệp migration chuẩn: `apps/server/src/database/migrations/001_initial_schema.sql` (InnoDB, `utf8mb4_unicode_ci`, UTC timestamps).

## Danh sách bảng

- `schema_migrations`: theo dõi phiên bản migration đã áp dụng.
- `users`: `id` (CHAR 36 PK), `username` (UNIQUE), `email` (UNIQUE), `password_hash`, `status`, timestamps.
- `user_profiles`: `user_id` (PK/FK → `users.id`), `display_name`, `avatar_key`, `preferred_language`.
- `user_settings`: `user_id` (PK/FK), 4 cột JSON (`graphics_settings`, `audio_settings`, `gameplay_settings`, `accessibility_settings`).
- `auth_sessions`: `id`, `user_id` (FK), `session_token_hash` (CHAR 64 UNIQUE), `expires_at`, `revoked_at`, `last_used_at`.
- `game_worlds`: `id`, `user_id` (FK), `world_name`, `world_seed`, `world_region`, `world_width`, `world_height`, `world_status`, `generation_version`, `latest_save_revision`.
- `game_saves`: `id`, `world_id` (FK), `save_revision` (UNIQUE cùng `world_id`), `save_type`, `schema_version`, `game_data_version`, `simulation_version`, `snapshot_data` (LONGTEXT), `snapshot_checksum`, `game_tick`, `game_day`, `village_level`, `population`, `idempotency_key` (UNIQUE cùng `world_id`).

## Lệnh Migration

- `npm run db:status`: xem trạng thái các migration.
- `npm run db:migrate`: áp dụng migration theo transaction (từ chối chạy tự động trên `NODE_ENV=production`).
- `npm run db:seed`: hướng dẫn khởi tạo tài khoản phát triển an toàn.
