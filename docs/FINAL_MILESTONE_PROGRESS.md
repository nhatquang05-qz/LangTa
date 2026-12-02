# Tiến độ Final Milestone — Phase 10 & Phase 11 (v0.1.0-beta.1)

Cập nhật lần cuối: 2026-12-03

- **Current phase:** Hoàn thành Phase 10.1–10.5 & Phase 11.1–11.8 (`v0.1.0-beta.1`)
- **Current task:** Kiểm tra cuối cùng & lập báo cáo 38 mục
- **Completed tasks:**
  - Phase 10.1–10.5: `packages/shared/src/online.ts`, `packages/simulation/src/economy/merchant.ts`, `apps/server/src/database/migrations/002_online_social.sql`, `apps/server/src/modules/online.ts`, `tests/server/online.test.mjs`.
  - Phase 11.1–11.8: CSS Design Tokens + sửa wrap header mobile (`App.css`), `MainMenuModal.tsx`, `CommunityPanel.tsx`, `GuidePanel.tsx`, `assetManifest.ts`, `audioManager.ts`, `quests.ts`, `tests/simulation/final-qa.test.mjs` (100-day / 144,000-tick simulation), `.github/workflows/ci.yml` và toàn bộ bộ tài liệu Beta Release.
- **Pending tasks:** Không có trong phạm vi code; còn hạng mục vận hành cần người dùng thực hiện (chạy migration trên MySQL thật, vẽ pixel art/thu âm nhạc dân tộc chính thức, rà soát pháp lý).
- **Database migration status:** Đã hoàn thiện `001_initial_schema.sql` và `002_online_social.sql`; chưa chạy trên MySQL live vì máy local không có MySQL server.
- **Save schema version:** `v2` (tương thích ngược `v1 → v2`).
- **Asset status:** Procedural Pixel-style Graphics + `AssetManifest` (2 nhóm `crops_paddy_stages`, `animals_rural_pack` đánh dấu `pending_pixel_art`).
- **Latest test results:** 83/83 Node.js tests PASS (gồm 100-day sim & concurrent marketplace) · 5/5 Browser E2E PASS (0 console/page errors) · typecheck/lint/format/build PASS.
- **Known bugs:** Không còn Critical/High bug.
- **Blockers:** Chưa có MySQL server trên máy local để chạy live DB integration test (`BETA_CANDIDATE_WITH_BLOCKERS`).
- **Next implementation step:** Chờ người dùng review, commit và chuẩn bị hạ tầng MySQL/art cho phát hành công khai.
