# Hướng dẫn Triển khai (Deployment Guide · v0.1.0-beta.1)

## Phương án A — Static Frontend + Node.js Backend + Managed MySQL

1. Build client: `npm run build` → triển khai `apps/client/dist` lên CDN / Static Hosting.
2. Triển khai `apps/server` trên Node.js 24+ với biến môi trường `NODE_ENV=production`, `CLIENT_ORIGIN=https://<domain-client>`, `SESSION_SECRET` (≥ 32 ký tự), `DB_*`.
3. Chạy migration `001_initial_schema.sql` và `002_online_social.sql` thủ công trên MySQL (có bản sao lưu trước khi chạy).

## Phương án B — VPS + Nginx Reverse Proxy + MySQL

- Dùng Nginx phục vụ `apps/client/dist` qua HTTPS (TLS 1.2+) và proxy `/api/` + `/health` về `http://127.0.0.1:4000` kèm `proxy_set_header X-Forwarded-Proto $scheme;`.
- Chạy `apps/server` bằng systemd hoặc PM2 với graceful shutdown (`SIGINT`/`SIGTERM`).

## Phương án C — Docker Compose (tùy chọn)

- Có thể đóng gói 3 dịch vụ: `mysql:8`, `server` (`node apps/server/src/server.ts`), `nginx` phục vụ `apps/client/dist`. Không bắt buộc Docker cho phát triển local.
