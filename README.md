# Làng Ta

Game web 2D về xây dựng làng, quản lý tài nguyên, đời sống làng nghề và bản sắc văn hóa Việt Nam.

## Chạy dự án trên Windows PowerShell

Yêu cầu Node.js 24+ và npm 11+ (tùy chọn MySQL 8+ nếu chạy lưu trữ đám mây với DB thật).

```powershell
npm install
npm run dev
```

Chạy backend server (tùy chọn, mặc định cổng `4000`):

```powershell
Copy-Item .env.example .env
npm run dev:server
```

## Cấu hình MySQL & Migrations

1. Tạo cơ sở dữ liệu MySQL local (ví dụ `CREATE DATABASE langta_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`).
2. Sao chép `.env.example` thành `.env` và điền `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `SESSION_SECRET`.
3. Chạy kiểm tra và áp dụng migration:

```powershell
npm run db:status
npm run db:migrate
```

_(Lưu ý: không cần MySQL hay đăng nhập để chơi chế độ Khách — Guest Mode lưu cục bộ trên IndexedDB trình duyệt)._

## Lệnh kiểm tra toàn monorepo

| Lệnh                                      | Tác dụng                                                                    |
| ----------------------------------------- | --------------------------------------------------------------------------- |
| `npm run dev`                             | Chạy Vite client tại `http://localhost:5173/`                               |
| `npm run dev:server`                      | Chạy Express backend tại `http://localhost:4000/`                           |
| `npm run typecheck`                       | Kiểm tra TypeScript strict cho `packages/*`, `apps/client` và `apps/server` |
| `npm run lint`                            | Kiểm tra ESLint toàn monorepo                                               |
| `npm run format:check` / `npm run format` | Kiểm tra / định dạng Prettier                                               |
| `npm test`                                | Chạy toàn bộ test simulation, game-data, integration và server HTTP         |
| `npm run build`                           | Build production cho packages và client                                     |

Xem tài liệu chi tiết trong thư mục `docs/` ([PROGRESS.md](docs/PROGRESS.md), [MILESTONE_3_5_PROGRESS.md](docs/MILESTONE_3_5_PROGRESS.md), [BACKEND_ARCHITECTURE.md](docs/BACKEND_ARCHITECTURE.md), [SAVE_LOAD_SYSTEM.md](docs/SAVE_LOAD_SYSTEM.md), [REGION_SYSTEM.md](docs/REGION_SYSTEM.md), [WEATHER_SYSTEM.md](docs/WEATHER_SYSTEM.md)).
