# LangTa — Hệ thống Hoạt ảnh Dân làng (Villager Animation System)

## 1. Kiến trúc tổng thể

Hệ thống hoạt ảnh dân làng tách biệt hoàn toàn lớp hiển thị khỏi Simulation Core:

- **Animation Registry (`apps/client/src/game/VillagerAnimationRegistry.ts`):** Nguồn chân lý duy nhất định nghĩa 18 trạng thái chuẩn (`IDLE`, `WALK`, `CARRY`, `BUILD`, `CHOP`, `MINE`, `DIG`, `PLANT`, `WATER`, `HARVEST`, `FISH`, `FEED`, `COOK`, `EAT`, `DRINK`, `REST`, `SLEEP`, `CELEBRATE`), kèm texture key, frame indices 4 hướng (`south 0–3`, `west 4–7`, `east 8–11`, `north 12–15`), FPS, ground anchor (`128, 376` → `originY = 0.91`), scale, fallback chain, trạng thái chất lượng và hiệu ứng đi kèm.
- **Animation Controller (`apps/client/src/game/VillagerAnimationController.ts`):** Ánh xạ trạng thái authoritative từ `VillageState` (nhu cầu, công việc, nhiệm vụ, tọa độ di chuyển, kho cá nhân, lễ hội) theo **thứ tự ưu tiên 8 tầng**, tính hướng nhìn từ vector di chuyển thực tế hoặc ô mục tiêu đang làm việc và không bao giờ đột biến simulation state.
- **Villager Renderer (`apps/client/src/game/VillagerRenderer.ts`):** Dùng chung texture & Phaser AnimationManager (đăng ký 1 lần duy nhất cho toàn bộ dân làng), chỉ gọi `sprite.play()` khi animation key thực sự đổi (không reset mỗi tick), áp dụng camera viewport culling (`±96px`), lệch pha `IDLE` ngẫu nhiên theo chỉ số dân để tránh thở đồng bộ, chính sách ngủ trong nhà (`SLEEPING` + `homeBuildingId`), và hệ thống hạt giới hạn (`MAX_ACTION_PARTICLES = 90`).

---

## 2. Thứ tự ưu tiên Animation (8-Tier Priority)

1. **`SLEEP`** — Ngủ (ưu tiên cao nhất; không bị ghi đè bởi cargo; dân có nhà sẽ nghỉ bên trong nhà theo indoor policy).
2. **`EAT` / `DRINK`** — Ăn uống khi thỏa mãn nhu cầu.
3. **`REST`** — Nghỉ ngơi hồi phục năng lượng.
4. **Active Work** — Chỉ chạy khi NPC **đã đến nơi** (`movement.status !== 'MOVING'`):
   - `BUILD` (chỉ khi công trường đang thi công thực tế, không `PAUSED`, không `WAITING_MATERIALS`)
   - `CHOP` (chặt gỗ/tre) · `MINE` (khai thác đá/quặng) · `DIG` (cuốc đất/đất sét/đào ao)
   - `PLANT` / `WATER` / `HARVEST` (nông nghiệp theo trạng thái thực tế của `farmPlot`)
   - `FISH` (ngư nghiệp) · `FEED` (chăn nuôi) · `COOK` (nấu ăn/chế biến — **không bao giờ** dùng hoạt ảnh đóng búa trong bếp)
5. **`CARRY`** — Đang di chuyển **và** thực sự mang hàng hóa (`TRANSPORTING` hoặc kho cá nhân không rỗng; dùng thùng gỗ tích hợp sẵn trong sprite, không vẽ thêm thùng ngoài).
6. **`WALK`** — Đang di chuyển không mang hàng (FPS 8, tự điều chỉnh `timeScale` 0.85–1.25× theo tốc độ di chuyển thực tế mà không đổi gameplay speed).
7. **`CELEBRATE`** — Ăn mừng khi có lễ hội đang diễn ra (`village.culture.activeFestival`) lúc dân rảnh.
8. **`IDLE`** — Đứng nghỉ 3 FPS theo hướng gần nhất.

---

## 3. Mở rộng thêm Spritesheet mới không cần sửa Renderer

Chỉ cần gọi `registerVillagerAnimationDefinition(def, scene)` hoặc cập nhật `assetPath` và `status: 'VERIFIED'` trong `VillagerAnimationRegistry.ts` + `assetManifest.ts`. `PreloadScene` tự tải với lọc `LINEAR`, `VillagerAnimationController` tự chuyển từ fallback sang sheet chính thức.
