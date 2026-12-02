# Kiến trúc Backend (`apps/server` · Phase 8.1)

## 1. Ngăn xếp công nghệ

- Node.js 24 + Express 5 + TypeScript strict + `mysql2/promise` + workspace `@langta/shared` & `@langta/simulation`.
- Server không phụ thuộc `apps/client` hay Phaser.

## 2. Cấu trúc thư mục

- `apps/server/src/config/env.ts`: đọc và xác thực biến môi trường (`PORT`, `CLIENT_ORIGIN`, `SESSION_SECRET`, `DB_*`).
- `apps/server/src/database/`: `pool.ts`, `migrate.ts`, `migrations/001_initial_schema.sql`.
- `apps/server/src/repositories/store.ts`: `ServerRepository` interface và `InMemoryServerRepository` cho dev/test không phụ thuộc MySQL live.
- `apps/server/src/utils/security.ts`: `scrypt` password hashing + `timingSafeEqual`, HMAC-SHA256 session token hashing, input validators.
- `apps/server/src/app.ts` & `server.ts`: Express REST API `/api/v1`, security headers, strict CORS, rate limiting, error handler.

## 3. Ranh giới tin cậy (Trust Boundary)

- Client vẫn chạy single-player simulation. Snapshot do client gửi lên server được xem là dữ liệu không đáng tin cậy; server kiểm tra cấu trúc, checksum và ownership nhưng **không** tuyên bố chống gian lận (anti-cheat) cho bảng xếp hạng hay giao dịch online.
