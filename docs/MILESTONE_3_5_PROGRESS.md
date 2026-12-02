# Tiến độ Mega Milestone 3–5 (Phase 7.1 – 9.2)

Cập nhật lần cuối: 2026-12-02

- **Current phase:** Hoàn thành toàn bộ Phase 7.1 – 9.2
- **Current task:** Hoàn tất kiểm chứng cuối & báo cáo tổng kết
- **Completed phases:** Phase 7.1 (Village Progression), Phase 7.2 (Research & Technology), Phase 8.1 (Backend & Database), Phase 8.2 (Save & Load), Phase 9.1 (Vietnamese Culture), Phase 9.2 (Weather & Seasons)
- **Completed tasks:**
  - `packages/shared`: `progression.ts`, `culture.ts`, `persistence.ts`, mở rộng `VillageState` & `GameEvent`.
  - `packages/game-data`: `progressionData.ts` (EXP, 14 thành tựu, 5 nâng cấp, 10 modifiers, 6 power specs), `cultureData.ts` (3 vùng miền, 5 lễ hội).
  - `packages/simulation`: `progression/{unlocks,system}.ts`, `research/system.ts`, `culture/system.ts`, `weather/system.ts`, `persistence/snapshot.ts`, `generateRegionalWorld`.
  - `apps/server`: Express + TypeScript + `mysql2`, `.env.example`, `001_initial_schema.sql`, `migrate.ts`, `store.ts`, `security.ts`, `app.ts`, `server.ts`.
  - `apps/client`: `apiClient.ts`, `localSaveDb.ts` (IndexedDB), `ProgressionPanel.tsx`, `CultureWeatherPanel.tsx`, `SaveAccountPanel.tsx`, `WorldScene.ts` (rain overlay), `App.tsx` (Region selector + 3 panel buttons).
  - Kiểm thử: 80/80 tests PASS (gồm Scenarios A–L, mô phỏng 30 ngày / 43.200 ticks, HTTP/Auth/Cloud Save/Conflict/Security server tests) + 6/6 Browser Smoke Tests PASS (0 console/page errors).
  - Tài liệu: 18 tài liệu thiết kế mới + cập nhật `README.md`, `PROGRESS.md`, `CHANGELOG.md`, `DECISIONS.md`.
- **Pending tasks:** Không có trong phạm vi Phase 7.1–9.2 (Phase 10–11 ngoài phạm vi).
- **Database migration status:** Đã tạo `001_initial_schema.sql` và CLI `db:migrate`/`db:status`/`db:seed`; chưa chạy trên MySQL live vì máy local chưa cài `mysql` server (đã ghi rõ trong báo cáo và hướng dẫn).
- **Save schema version:** `v2` (hỗ trợ migration tự động từ `v1` → `v2`).
- **Latest test results:** 80/80 Node.js tests PASS · 6/6 Browser Smoke Tests PASS · typecheck/lint/format/build PASS.
- **Blockers:** Không có blocker code; MySQL live integration test cần cấu hình MySQL local theo `.env.example`.
- **Next implementation step:** Chờ người dùng review, commit và chuyển sang Phase 10 khi sẵn sàng.
