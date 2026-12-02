# Kế hoạch Final Milestone — Phase 10 & Phase 11 (v0.1.0-beta.1)

## Phạm vi & Acceptance Criteria

1. **Phase 10.1 — Social & Friends:** Public profiles (visibility `public`/`friends`/`private`, không lộ email/hash), tìm kiếm người chơi, gửi/chấp nhận/từ chối/hủy lời mời kết bạn, block/unblock, công bố sanitized public village snapshot (read-only Village Visit Mode + like/favorite).
2. **Phase 10.2 — Online Economy & Marketplace + Local NPC Merchant:** Tách biệt tuyệt đối **Local Village Economy** và **Server-Authoritative Online Economy** (không chuyển coin/hàng từ local save lên online). Server-managed daily contracts, Online Wallet/Inventory/Ledger (integer), Marketplace listings + escrow + atomic buy (chống race condition mua trùng hàng cuối cùng) + cancel refund + Direct Orders + Friend Gifts (có giới hạn ngày). Bổ sung Local NPC Merchant trong simulation (có stock, giá mua/bán chống arbitrage).
3. **Phase 10.3 — Cooperative System:** Hợp tác xã (Leader/Deputy/Member), tạo/tìm/xin vào/duyệt/rời/chuyển quyền/giải tán, đóng góp dự án cộng đồng từ online inventory (chống trùng), nhận thưởng server-side 1 lần.
4. **Phase 10.4 — Online Events, Missions, Notifications & Leaderboards:** Server UTC events & missions (idempotent claim), bảng xếp hạng chỉ dùng dữ liệu server xác minh (online trade, cooperative contributions, event score — không dùng client save), hệ thống thông báo phân tách Local & Online + mark read.
5. **Phase 10.5 — Online Security & DB Migration:** `002_online_social.sql`, ownership/block/role checks, rate limits, XSS/HTML escaping, beta feedback endpoint.
6. **Phase 11.1 — Cozy Vietnamese UI/UX Redesign:** CSS Design Tokens (xanh tre, nâu gỗ, kem giấy, vàng lúa, đỏ mái ngói), Main Menu Overlay (Chơi tiếp, Tạo làng mới kèm độ khó Thư giãn/Bình thường/Thử thách, Cộng đồng, Cài đặt, Tài khoản, Credits, `v0.1.0-beta.1`), tách Developer Mode khỏi gameplay UI mặc định.
7. **Phase 11.2 — Asset Pipeline:** `assetManifest.ts` với key/path/origin/license/fallback + kiểm tra tính hợp lệ, giữ renderer thủ tục/pixel-perfect không crash khi thiếu texture, ghi rõ asset còn thiếu trong `ASSET_MANIFEST.md`.
8. **Phase 11.3 — Audio System:** `AudioManager` (Web Audio API nguyên bản, 5 kênh Master/Music/Ambient/Effects/UI, mute/volume/tab-inactive, tôn trọng autoplay policy trình duyệt).
9. **Phase 11.4 — Tutorial, Quests & Encyclopedia:** First-time tutorial gắn điều kiện simulation thực (skip/replay), 5 chương Local Quests lưu trong save, Sổ tay Làng Ta (Encyclopedia) đọc trực tiếp từ `@langta/game-data`.
10. **Phase 11.5–11.7 — Balance, Performance & Full QA:** Cân bằng độ khó thực sự tác động simulation, Graphics Profiles (`low`/`medium`/`high`), 100-day headless simulation, security & concurrency tests, Browser E2E tests.
11. **Phase 11.8 — Beta Release Prep (`v0.1.0-beta.1`):** GitHub Actions CI workflow, production config, deployment/backup/legal/release docs, feedback form.
