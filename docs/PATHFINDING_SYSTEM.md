# Hệ thống Tìm đường (Pathfinding System)

Tài liệu mô tả kiến trúc **Pathfinding System** triển khai ở Phase 3.2. Toàn bộ thuật toán nằm trong `packages/simulation/src/navigation/`, hoàn toàn độc lập với Phaser, React, DOM và thời gian hệ thống.

## 1. Navigation Grid (`packages/simulation/src/navigation/grid.ts`)

- `NavigationGrid` là nguồn chân lý duy nhất cho địa hình đi lại và vật cản tĩnh, lưu trong `VillageState.navigation` dưới dạng mảng phẳng row-major (`cells[y * width + x]`) để tra cứu `O(1)` không cấp phát chuỗi khóa.
- Mỗi `NavigationCell` gồm: `x`, `y`, `walkable`, `movementCost`, `staticObstacle`, `buildingId`, `constructionSiteId`, `naturalObjectBlocking`, `depositBlocking`.
- Một ô được coi là không đi qua được nếu:
  - Nằm ngoài biên bản đồ (`0 <= x < width`, `0 <= y < height`).
  - Địa hình nền có `walkable === false` (ví dụ `deep_water`).
  - Có `NaturalObject` có `blocking === true` (vật thể không blocking không chặn đường).
  - Bị chiếm bởi `BuildingInstance` hoặc `ConstructionSite` chưa hủy/phá dỡ.
- Không mặc định chặn toàn bộ resource deposit; dựa hoàn toàn vào thuộc tính collision thực tế từ definition.
- Hỗ trợ mọi kích thước bản đồ (`32×32`, `48×48`, `64×64` và đã benchmark ở `128×128`), không hardcode kích thước.

## 2. Navigation Revision & Cập nhật Vùng ảnh hưởng

- `NavigationGrid.revision` tăng lên mỗi khi topology bản đồ thay đổi (`placeBuilding`, `cancelConstruction`, `demolishBuilding`) và đặt lại về `1` khi regenerate world.
- `updateNavigationRegion` chỉ tính lại các ô trong `affectedTiles`, không rebuild toàn bộ grid mỗi tick và **không bao giờ** rebuild grid khi dân làng di chuyển.

## 3. Thuật toán A* (`packages/simulation/src/navigation/astar.ts`, `heap.ts`)

- Dùng `BinaryMinHeap<HeapEntry>` (`O(log n)`, không dùng `Array.shift`) kết hợp mảng typed array (`Float64Array`, `Int32Array`, `Uint8Array`) để giảm cấp phát bộ nhớ.
- Mặc định di chuyển **4 hướng** (`allowDiagonal: false`); hỗ trợ extension point **8 hướng** có chặn corner-cutting (`preventCornerCutting: true`) khi bật trong cấu hình/test.
- **Heuristic admissible:**
  - 4 hướng: `(|dx| + |dy|) * grid.minMovementCost`.
  - 8 hướng: khoảng cách octile nhân `grid.minMovementCost`.
  - Luôn không vượt quá chi phí thực tế nên A* tìm được đường tối ưu theo tổng traversal cost (đã kiểm chứng bằng đối chiếu Dijkstra trên 20 bản đồ ngẫu nhiên có trọng số).
- **Deterministic tie-breaking:** so sánh `(f, h, y, x)` để cùng đầu vào luôn cho cùng một đường đi.
- **Giới hạn tìm kiếm:** `maxSearchNodes = 4096` (cấu hình trong `packages/game-data/src/navigation.ts`), trả về `SEARCH_LIMIT_REACHED` thay vì treo trình duyệt.
- **PathfindingResult:** trả về đầy đủ `status` (`SUCCESS`, `ALREADY_AT_TARGET`, `INVALID_START`, `INVALID_TARGET`, `TARGET_BLOCKED`, `UNREACHABLE`, `SEARCH_LIMIT_REACHED`, `CANCELLED`), `requestedStart`, `requestedTarget`, `actualTarget`, `waypoints`, `totalCost`, `pathLength`, `visitedNodes`, `navigationRevision`, `failureReason`. Không mutate `WorldState` hay `NavigationGrid`.

## 4. Chi phí Địa hình (Terrain Movement Cost)

- Tái sử dụng trực tiếp `movementCost` trong `packages/game-data/src/terrain.ts`:
  - `grass`, `fertile_soil`, `dirt`: `1`
  - `sand`, `forest`, `clay_deposit`, `stone_deposit`: `2`
  - `shallow_water`, `ore_deposit`: `3`
  - `deep_water`: `4` (`walkable: false`)
- Tốc độ hiệu dụng trên ô có chi phí `C` nhân với `1 / C` nên thời gian di chuyển thực tế khớp 100% với tổng chi phí đường đi A*. `roadSpeedMultiplier` (`1`) là extension point cho Road System sau này.

## 5. Building Access Points & Natural Object Access (`access.ts`)

- `getBuildingAccessPoints`:
  - Hỗ trợ `buildingAccessOffsets` (cổng vào tường minh trong tọa độ cục bộ của `packages/game-data/src/navigation.ts`), tự động xoay theo `building.rotation` (`0° / 90° / 180° / 270°`) qua `rotateAccessOffset`.
  - Tự động bổ sung các ô walkable xung quanh footprint (`perimeter` hoặc `construction` cho công trường) làm phương án dự phòng.
  - Luôn loại bỏ mọi ô nằm bên trong footprint, ngoài biên bản đồ hoặc bị chặn.
- `resolveBestBuildingAccessPoint` chọn điểm tiếp cận có tổng traversal cost thấp nhất (ưu tiên cổng tường minh khi hòa chi phí).
- `getNaturalObjectAccessPoints` / `resolveBestNaturalObjectAccessPoint` chọn ô lân cận walkable gần nhất cho cây, bụi tre, tảng đá, mỏ tài nguyên hoặc bờ nước.

## 6. Path Cache & Request Scheduling

- `PathCache`: bộ nhớ đệm có giới hạn (`maxPathCacheEntries = 256`), khóa theo `revision:start:target:diagonal`, tự động xóa sạch khi `revision` đổi hoặc khi regenerate world.
- `enqueuePathRequest` và `stepVillagerMovement` giới hạn tối đa `maxPathRequestsPerTick = 24` yêu cầu mỗi tick theo thứ tự ưu tiên `URGENT > HIGH > NORMAL > LOW`, bỏ qua các lệnh đã bị hủy hoặc thay thế.

## 7. Benchmark thực tế (Node.js 24, `tests/simulation/navigation.test.mjs`)

| Kích thước lưới | Độ dài đường | Số nút duyệt | Thời gian A* |
| --------------- | -----------: | -----------: | -----------: |
| 32 × 32         |           58 |          973 |  ~1,9–2,2 ms |
| 48 × 48         |           90 |        2.230 |  ~1,9–2,1 ms |
| 64 × 64         |          122 |        3.995 |  ~1,9–2,4 ms |
| 128 × 128       |          250 |       16.230 |  ~6,8–9,1 ms |

## 8. Debug Overlay (`apps/client/src/game/PathfindingDebugOverlay.ts`)

- Dùng duy nhất 1 `Phaser.GameObjects.Graphics` tái sử dụng (không tạo DOM theo từng ô), mặc định tắt toàn bộ.
- Cho phép bật/tắt độc lập trên thanh công cụ: `Lưới tìm đường` (ô bị chặn, màu trọng số địa hình, ô đang reserve), `Đường đi` (tuyến waypoint, waypoint hiện tại, ô đích) và `Điểm tiếp cận` (các access point của công trình).
- Hiển thị thanh thống kê chẩn đoán: `Nav Rev`, `Hàng đợi`, `Độ dài`, `Chi phí`, `Nút duyệt`, `Thời gian (ms)` và `Repath`.

## 9. Tích hợp với Job & Task System (Phase 3.3)

- `JobScheduler` lọc ứng viên bằng khoảng cách Manhattan trước khi gọi `requestMoveToBuilding` (tôn trọng ngân sách `maxPathChecksPerTick = 16`) và áp dụng retry cooldown cho các công trường không tiếp cận được. Xem [JOB_SYSTEM.md](JOB_SYSTEM.md) và [TASK_SYSTEM.md](TASK_SYSTEM.md).
