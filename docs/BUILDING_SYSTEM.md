# Hệ thống Đặt & Quản lý Công trình

Tài liệu mô tả kiến trúc **Building Placement System** triển khai ở Phase 2.1. Toàn bộ logic kiểm tra, trừ tài nguyên, quản lý sức chứa và phá dỡ nằm trong `packages/simulation`; React hiển thị menu/HUD/inspector và Phaser chỉ vẽ hình ảnh trực quan.

## 1. Mô hình dữ liệu (`packages/shared/src/buildings.ts`)

- `BuildingDefinition` (trong `definitions.ts`): cấu hình tĩnh đọc từ `@langta/game-data`.
- `BuildingInstance`: thực thể công trình trên bản đồ gồm `id`, `definitionId`, `x`, `y`, `rotation` (`0 | 90 | 180 | 270`), `level`, `occupiedTiles`, `status` (`planned | under_construction | completed | disabled | demolished`), `constructionProgress` (`0..1`), `createdAtTick` và cờ `isStarting`.
- `VillageState`: trạng thái simulation thuần chứa `clock`, `villageLevel`, `unlockedTechnologies`, `population`, `world`, `buildings`, `occupancy` (`"x,y" -> buildingInstanceId`), `resources`, `nextBuildingSeq`, `housingCapacity` và `storageCapacity`.
- `PlacementRequest` / `PlacementResult` / `PlacementError` và `DemolitionRequest` / `DemolitionResult` / `DemolitionErrorCode`.
- `BuildingSelection` mở rộng vào `SelectionTarget` (`TileSelection | BuildingSelection`).
- Domain events: `BUILDING_PLACED`, `BUILDING_PLACEMENT_FAILED`, `BUILDING_DEMOLISHED`, `RESOURCE_BALANCE_CHANGED`, `HOUSING_CAPACITY_CHANGED`, `STORAGE_CAPACITY_CHANGED`.

## 2. Building Registry & Occupancy (`packages/simulation/src/buildings/registry.ts`)

- Tra cứu O(1) theo `instanceId` (`getBuildingById`) và theo tọa độ ô (`getBuildingAtTile` dùng `occupancy["x,y"]`).
- Hỗ trợ lọc theo `definitionId`, theo `category`, lấy danh sách ô đang chiếm và tổng `housingCapacity` / `storageCapacity` của các công trình `completed`.
- `occupancy` luôn đồng bộ 1-1 với `world.tiles[i].buildingId`.

## 3. Footprint & Rotation (`packages/simulation/src/buildings/footprint.ts`)

- Anchor là ô góc trên-trái `(x, y)` của footprint sau khi xoay.
- `rotateFootprint`: giữ nguyên `(width, height)` ở góc `0°` / `180°` và hoán đổi thành `(height, width)` ở góc `90°` / `270°` (hỗ trợ mọi kích thước từ catalog như `1×1`, `2×1`, `2×2`, `2×3`/`3×2`, `3×3`).
- `getOccupiedTiles` trả danh sách toàn bộ ô bị chiếm theo anchor và góc xoay.

## 4. Placement Validation (`packages/simulation/src/buildings/validation.ts`)

Hàm thuần `validateBuildingPlacement` thu thập toàn bộ lỗi có cấu trúc:

- `UNKNOWN_BUILDING`: ID không tồn tại trong catalog.
- `UNSUPPORTED_BUILDING`: công trình thuộc `tier: 'future'` (Coming Soon).
- `BUILDING_LOCKED`: `unlock.villageLevel > state.villageLevel`.
- `TECHNOLOGY_REQUIRED`: thiếu công nghệ trong `unlockedTechnologies`.
- `INSUFFICIENT_RESOURCES`: không đủ tài nguyên trong `constructionCost`.
- `OUT_OF_BOUNDS`: có ô vượt biên bản đồ.
- `OCCUPIED_TILE`: chồng lấn công trình khác.
- `BLOCKED_BY_VILLAGER` (từ Phase 3.2): có dân làng đang đứng tại ô logic trong footprint (không chặn ô chỉ nằm trên đường đi tương lai; khi đặt thành công hoặc phá dỡ, `NavigationGrid` cập nhật vùng ảnh hưởng và tăng `revision`).
- `INVALID_TERRAIN`: địa hình không nằm trong `allowedTerrain`.
- `BLOCKED_BY_NATURAL_OBJECT`: bị cản bởi vật thể tự nhiên có `blocking: true`.
- `PROTECTED_RESOURCE`: chồng lấn nguồn tài nguyên được bảo vệ (trừ công trình khai thác chuyên dụng hoặc `fish_pond`).

Thông báo hiển thị cho người chơi được dịch sang tiếng Việt tại `apps/client/src/game/placementMessages.ts`.

## 5. Placement Commands & Resource Deduction (`commands.ts`, `resources.ts`)

- `placeBuilding` luôn gọi `validateBuildingPlacement` trước khi đổi state; nếu thất bại trả `{ ok: false, errors, events }` và giữ nguyên state cũ.
- Khi hợp lệ: trừ chi phí đúng một lần bằng `deductResources` (chặn số âm), cấp `building_<seq>` duy nhất, đặt trạng thái trực tiếp sang `completed` (`constructionProgress = 1`), cập nhật `buildings`, `occupancy`, `world.tiles`, `housingCapacity`, `storageCapacity` và phát domain events.
- `ResourceBalances` là nền tảng số dư tạm thời trong simulation để phục vụ đặt công trình; kho vật lý chi tiết, reservation và vận chuyển thuộc các phase sau.

## 6. Starting Buildings

- `createVillageState` đọc `world.spawn.buildings` và `startingScenario` để tạo sẵn **2 Nhà tranh** (`straw_house`) và **1 Kho vật liệu** (`storehouse`) miễn phí (`isStarting: true`), không trừ tài nguyên ban đầu.
- Khi regenerate bản đồ, toàn bộ `buildings`, `occupancy`, `resources`, `selection`, `preview` và `demolishConfirmId` được khởi tạo lại sạch theo scenario.

## 7. Demolition (`validateDemolition`, `demolishBuilding`)

- Xóa công trình khỏi `buildings`, giải phóng toàn bộ ô trong `occupancy` và `world.tiles[i].buildingId`, cập nhật lại `housingCapacity` / `storageCapacity` và phát sự kiện.
- **Không hoàn trả tài nguyên** khi phá dỡ ở Phase 2.1.
- Bảo vệ công trình tối thiểu: chặn phá nhà ở nếu `housingCapacity` giảm xuống thấp hơn `population`, và chặn phá kho chứa cuối cùng (`storageCapacity <= 0`).

## 8. Input Modes & Phím điều khiển

- `B`: mở / đóng Build Menu.
- `R`: xoay ghost preview 90° theo chiều kim đồng hồ trong Build mode.
- `X`: bật / tắt Demolish mode.
- `Esc` / Chuột phải: hủy Build/Demolish mode về Default hoặc bỏ chọn.
- Chuột trái: đặt công trình (Build mode), chọn công trình cần phá (Demolish mode), hoặc ưu tiên chọn công trình trước địa hình (Default/Inspect mode).
- Chuột giữa kéo và cuộn chuột zoom hoạt động ổn định trong mọi chế độ.

## 9. Rendering (`BuildingRenderer.ts`)

- Mỗi công trình dùng một `Graphics` theo `instanceId`, chỉ vẽ lại khi dữ liệu công trình đổi; depth sorting theo `2 + (y + height) * 0.01` phù hợp góc nhìn 3/4.
- Dùng hình học placeholder phân biệt rõ theo nhóm: nhà ở (mái tranh/ngói), kho gỗ, ruộng lúa/vườn rau, ao cá, giếng tròn, xưởng có ống khói, cây đa/công trình văn hóa và dấu hướng cửa theo `rotation`.
- Hai lớp `Graphics` tái sử dụng riêng cho highlight (chọn vàng, hover sáng, phá dỡ đỏ) và ghost preview (xanh lá hợp lệ / đỏ không hợp lệ).

## 10. Giới hạn hiện tại & Tích hợp Phase 2.2

- Từ Phase 2.2, công trình đặt hợp lệ tạo `BuildingInstance` trạng thái `under_construction` (`constructionProgress = 0`) gắn với một `ConstructionSite`, sử dụng chung `occupancy` và chỉ kích hoạt sức chứa khi hoàn thành (`100%`). Chi tiết tại [CONSTRUCTION_SYSTEM.md](CONSTRUCTION_SYSTEM.md).
- `population` hiển thị trên HUD là dân số khởi đầu theo scenario, chưa có NPC runtime.
