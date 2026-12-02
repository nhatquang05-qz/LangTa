# Hệ thống Di chuyển NPC (NPC Movement System)

Tài liệu mô tả kiến trúc **NPC Movement System** triển khai ở Phase 3.2. Hệ thống cập nhật vị trí logic của dân làng theo simulation tick cố định, đồng bộ hướng nhìn, xử lý vật cản động, tránh chồng lấn cơ bản và tách hoàn toàn khỏi Phaser rendering.

## 1. Hệ tọa độ & Trạng thái Di chuyển (`packages/shared/src/navigation.ts`)

- **Tile coordinates (`position`, `currentTile`):** tọa độ ô nguyên `(x, y)`.
- **Logical world position (`logicalPosition`):** tọa độ liên tục theo đơn vị ô (ví dụ `(5.5, 6.0)` là giữa ô `(5,6)` và `(6,6)`), hoàn toàn độc lập với kích thước pixel/canvas/viewport.
- **Render coordinates (Phaser):** `(logicalPosition.x + 0.5) * tileSizePx`, `(logicalPosition.y + 0.55) * tileSizePx`.
- `MovementState` gắn trên từng `VillagerInstance.movement`: `logicalPosition`, `currentTile`, `targetPosition`, `targetTile`, `target`, `path`, `waypointIndex`, `status` (`IDLE`, `PATH_PENDING`, `MOVING`, `BLOCKED`, `ARRIVED`, `FAILED`, `CANCELLED`), `facing` (`NORTH`, `SOUTH`, `EAST`, `WEST`), `baseSpeed`, `effectiveSpeed`, `lastNavigationRevision`, `repathAttempts`, `lastRepathTick`, `blockedTicks`, `commandId`, `priority`, `failureReason`.
- **Quan hệ nhất quán với `VillagerState`:**
  - `MOVING` / `PATH_PENDING` → `villager.state = 'MOVING'`
  - `BLOCKED` → `villager.state = 'WAITING'`
  - `IDLE` / `ARRIVED` / `FAILED` / `CANCELLED` → `villager.state = 'IDLE'` (khi không ở trạng thái nghiệp vụ khác).

## 2. Movement Command API (`packages/simulation/src/navigation/commands.ts`)

Các lệnh chuẩn cho gameplay tương lai (Phase 3.3+) và dev controls:

- `requestMoveToTile`, `requestMoveToPosition`, `requestMoveToBuilding`, `requestMoveToNaturalObject`, `updateMovementTarget`, `cancelMovement`, `enqueuePathRequest`.
- Mỗi lệnh mang `commandId` tăng dần (`move_1`, `move_2`, ...) để chống ghi đè kết quả cũ.
- Lệnh hợp lệ mới thay thế lệnh cũ và phát `VILLAGER_TARGET_CHANGED`; lệnh không hợp lệ (ví dụ đích bị chặn/ngoài biên) trả về lỗi có cấu trúc và **không** phá hủy lệnh di chuyển hợp lệ đang chạy.
- 10 domain events: `MOVEMENT_REQUESTED`, `PATH_FOUND`, `PATH_NOT_FOUND`, `VILLAGER_MOVEMENT_STARTED`, `VILLAGER_MOVEMENT_BLOCKED`, `VILLAGER_PATH_RECALCULATED`, `VILLAGER_MOVEMENT_COMPLETED`, `VILLAGER_MOVEMENT_CANCELLED`, `VILLAGER_MOVEMENT_FAILED`, `VILLAGER_TARGET_CHANGED`.

## 3. Cập nhật theo Simulation Tick & Tốc độ (`movement.ts`, `speed.ts`)

- `stepVillagerMovement` chạy bên trong `stepVillageTick` cùng đồng hồ với Construction System; `gameSpeed` (`0`, `1×`, `2×`, `5×`, `10×`) chỉ áp dụng **một lần** tại `advanceSimulationTime` (không nhân hai lần). Khi pause, logical movement dừng hoàn toàn.
- Công thức tốc độ hiệu dụng:
  - `effectiveSpeed = clamp(baseMovementSpeed * (1 / cell.movementCost) * traitMultiplier * roadMultiplier, minMovementSpeed, maxMovementSpeed)`
  - Mặc định `baseMovementSpeed = 0.5` ô/tick trên đất cỏ (`movementCost = 1`). Tính cách `energetic` cộng `+10%` tốc độ (`movementSpeed: 0.1`).
- Vòng lặp tiêu thụ ngân sách thời gian `1.0` tick có thể đi qua nhiều waypoint trong cùng một tick khi tốc độ cao, luôn dừng chính xác tại waypoint/đích (không overshoot), phát `VILLAGER_MOVEMENT_COMPLETED` **đúng một lần** khi đến nơi.
- Hướng mặt (`NORTH`/`SOUTH`/`EAST`/`WEST`) tính từ vector chuyển động với ngưỡng `epsilon = 1e-4` để không rung hướng do sai số dấu phẩy động và giữ hướng cuối khi dừng.

## 4. Dynamic Obstacles, Building Placement & Repath Policy

- `validateBuildingPlacement` bổ sung mã lỗi `BLOCKED_BY_VILLAGER` để ngăn đặt công trình đè trực tiếp lên ô logic hiện tại của dân làng (tránh kẹt hoặc teleport), nhưng vẫn cho phép xây trên ô chỉ nằm trên đường đi tương lai.
- Khi `navigation.revision` thay đổi hoặc waypoint kế tiếp bị chặn, `stepVillagerMovement` kiểm tra đường còn lại:
  - Nếu mục tiêu (công trình/vật thể) đã bị xóa/phá dỡ → dừng sạch, chuyển `FAILED` và phát `VILLAGER_MOVEMENT_FAILED`.
  - Nếu đường bị chặn → tìm lại đường theo `repathCooldownTicks = 2` và tối đa `maxRepathAttempts = 4` lần (hoặc `maxBlockedTicksBeforeFail = 12` tick), phát `VILLAGER_PATH_RECALCULATED` hoặc `VILLAGER_MOVEMENT_BLOCKED` / `VILLAGER_MOVEMENT_FAILED` — không bao giờ lặp vô hạn.

## 5. Dynamic Occupancy & Collision Avoidance (MVP)

- `occupancy.ts` cung cấp truy vấn nhẹ `getVillagersAtTile`, `getVillagersNearPosition`, `isDestinationOccupiedByOther` và `pathReservations` có thời hạn `expiresAtTick`.
- **Chính sách MVP:** dân đang di chuyển được phép đi ngang qua nhau trong lối hẹp (tránh deadlock hành lang), còn khi hai dân cùng chọn một ô đích đã có người đứng/đặt chỗ trước, `resolveCollisionFreeDestination` tự động chọn ô walkable trống lân cận; nếu không còn ô trống, cho phép đứng gần nhau có kiểm soát mà không dùng physics engine.

## 6. Rendering, Walking Animation & Minimap (`apps/client`)

- `VillagerRenderer`:
  - Nội suy vị trí mượt giữa các snapshot simulation (luôn kẹp `[0..1]`, không suy diễn vượt đích hay xuyên tường), cập nhật depth sorting theo vị trí chân và đồng bộ vòng chọn/hover/nhãn tên theo vị trí thực tế.
  - Hỗ trợ 8 khóa hoạt ảnh thủ tục: `idle_north/south/east/west` và `walk_north/south/east/west` (4 khung bước chân & vung tay), dừng mượt khi pause hoặc đến đích.
- `Minimap`: vẽ điểm đánh dấu dân làng (và viền vàng cho dân đang chọn) đè lên bitmap địa hình đã cache mà không phải vẽ lại địa hình.
- **Developer Controls:** chế độ `move_target` trong `InputManager`, nút `Di chuyển tới (Dev)`, `Hủy di chuyển`, `Hiện đường đi`, `Tập trung camera` trong `VillagerInspector`. Đây là công cụ kiểm thử cho dev, không biến game thành RTS.

## 7. Benchmark Simulation Tick (Node.js 24, bản đồ 64 × 64)

| Số dân làng đang di chuyển | Thời gian trung bình / tick | Tổng 5 tick |
| -------------------------- | --------------------------: | ----------: |
| 5 NPC                      |                    ~0,05 ms |    ~0,24 ms |
| 50 NPC                     |                    ~0,14 ms |    ~0,71 ms |
| 100 NPC                    |                    ~0,14 ms |    ~0,70 ms |
| 250 NPC                    |                    ~0,31 ms |    ~1,57 ms |
| 500 NPC                    |                    ~0,79 ms |    ~3,94 ms |

## 8. Giới hạn hiện tại & Kế hoạch Phase 3.3 (Job System)

- Chưa có Job Scheduler tự động gán việc, chưa cho NPC vào bên trong công trình hay đóng góp công xây dựng thực tế (nhân công thi công vẫn dùng temporary pool Phase 2.2/3.1).
- Chưa có hệ thống đường lát (`Road System`), chỉ mới chuẩn bị `roadSpeedMultiplier`.
- **Phase 3.3 — Job & Task System:** sẽ gọi `requestMoveToBuilding` / `requestMoveToNaturalObject`, lắng nghe `VILLAGER_MOVEMENT_COMPLETED` và `VILLAGER_MOVEMENT_FAILED` theo `commandId` để chuyển NPC sang làm việc (`WORKING` / `BUILDING` / `GATHERING`) và thay thế `temporaryWorkforceAdapter`.
