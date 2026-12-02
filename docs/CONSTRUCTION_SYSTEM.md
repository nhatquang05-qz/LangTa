# Hệ thống Thi công Công trình (Construction System)

Tài liệu mô tả kiến trúc **Construction System** triển khai ở Phase 2.2. Công trình mới đặt sẽ đi qua chu trình công trường, phân bổ nhân công mô phỏng tạm thời, tiến độ theo simulation tick và chỉ kích hoạt sức chứa khi hoàn thành.

## 1. Vòng đời & State Machine (`packages/simulation/src/construction/stateMachine.ts`)

Các trạng thái của `ConstructionSite`:

- `PLANNED` → `WAITING_MATERIALS` → `WAITING_WORKERS` → `UNDER_CONSTRUCTION` → `COMPLETED`
- `UNDER_CONSTRUCTION` / `WAITING_WORKERS` / `WAITING_MATERIALS` ↔ `PAUSED`
- Mọi trạng thái đang hoạt động có thể chuyển sang `CANCELLED`.
- `COMPLETED` chỉ chuyển sang `DEMOLISHED` (không quay lại `UNDER_CONSTRUCTION`); `CANCELLED` không thể tiếp tục nhận công xây dựng hay hoàn trả lần hai.

## 2. Mô hình dữ liệu (`packages/shared/src/construction.ts`)

- `ConstructionSite`: liên kết 1-1 với `BuildingInstance` qua `buildingId` (dùng chung một bảng `occupancy` trong `VillageState`, không tạo hai nguồn occupancy độc lập). Lưu `status`, `priority`, `materials` (`required`, `reserved`, `delivered`, `consumed`), `requiredWork`, `completedWork`, `workerCapacity`, `assignedWorkers`, `paused`, `createdAtTick`, `startedAtTick`, `completedAtTick`, `cancellationReason`.
- `ConstructionConfig` (trong `packages/game-data/src/construction.ts`): tập trung toàn bộ thông số năng suất, giới hạn nhân công, chính sách làm tròn hoàn trả, giới hạn catch-up ticks và các tốc độ hỗ trợ.
- `ConstructionTask` & `ConstructionSummary`: sẵn sàng cho Job Requests ở Phase 3.3.

## 3. Quản lý nguyên liệu & Adapter tạm thời (`adapters.ts`)

- Khi đặt công trình hợp lệ, `placeBuilding` trừ `constructionCost` khỏi `state.resources` **đúng một lần**, ghi nhận vào `reserved`.
- **Adapter giao hàng tức thời tạm thời** (`instantMaterialDeliveryAdapter`, bật khi `instantMaterialDelivery: true`): chuyển `reserved` sang `delivered` ngay lập tức mà không giả lập NPC vận chuyển. Phase 4.2 (Logistics) sẽ thay adapter này bằng vận chuyển thực tế từ kho.
- Khi thi công tiến triển, `consumed` tăng tỷ lệ theo tiến độ (`floor(required * ratio)`). Khi hoàn thành, không trừ thêm chi phí.

## 4. Công thức Construction Work & Progress

- Chuyển đổi từ catalog: `requiredWork = max(1, round(constructionMinutes * workPerConstructionMinute))` (mặc định `1 công = 1 phút xây dựng`).
- Năng suất nhân công mỗi tick: `workDelta = assignedWorkers * workRatePerWorkerPerTick` (mặc định `1 công / nhân công / tick`).
- Tiến độ: `progress = clamp(completedWork / requiredWork, 0, 1)`.
- Ví dụ: Nhà tranh có `constructionMinutes = 120` → `requiredWork = 120`. Với 2 nhân công ở tốc độ `1×` (1 tick = 1.000 ms = 1 phút game), cần `60` tick (60 phút game / 6 giây thực ở `10×`).

## 5. Tích hợp Simulation Tick & Game Speed (`tick.ts`)

- `stepVillageTick` chỉ tiến đúng **1 tick** mỗi lần gọi (không nhân `gameSpeed` bên trong).
- `advanceSimulationTime` áp dụng `gameSpeed` (`0`, `1×`, `2×`, `5×`, `10×`) **duy nhất một lần** tại bộ tích lũy fixed timestep, có trần `maxCatchUpTicksPerFrame = 10` để chống treo khi chuyển tab.
- Khi `document.hidden` hoặc `paused === true`, bộ tích lũy được đặt lại về `0` (không tích lũy thời gian ngoại tuyến). Camera và UI vẫn hoạt động mượt khi game đang pause.

## 6. Temporary Construction Workforce (`commands.ts`, `queue.ts`)

- `workforcePool` khởi tạo và đồng bộ từ số dân trong độ tuổi lao động của Villager Registry (`getWorkingAgePopulation`, mặc định `5` ở scenario khởi đầu — fallback về `startingScenario.population` khi không nạp `villagerData`), giới hạn tổng `assignedWorkers` trên mọi công trường không vượt quá `workforcePool` và mỗi công trường không vượt `workerCapacity` (`max(def.workerCapacity, defaultWorkerCapacity)`, tối đa `4`).
- Không tạo NPC giả hay sprite di chuyển. Giao diện ghi rõ _"Nhân công mô phỏng tạm thời"_.
- `autoAssignConstructionWorkforce` phân bổ nhân công rảnh theo thứ tự `priority` (`URGENT > HIGH > NORMAL > LOW`), sau đó theo `createdAtTick` và `id`.
- `WorkforceContributionAdapter` là contract độc lập để Phase 3.3 (Job System) cung cấp đóng góp công xây dựng từ NPC thực tế.

## 7. Pause, Resume, Cancellation & Completion

- **Pause công trường:** giữ `completedWork`, `materials` và `occupancy`, giải phóng `assignedWorkers` về pool.
- **Resume công trường:** giữ nguyên tiến độ, không trừ lại nguyên liệu, khôi phục trạng thái chờ nhân công/nguyên liệu.
- **Pause game:** dừng simulation clock và mọi tiến độ nhưng giữ nguyên trạng thái nghiệp vụ của từng công trường.
- **Cancel công trường:** chỉ áp dụng cho công trường chưa hoàn thành; hoàn trả `reserved - floor(required * ratio)` nguyên liệu chưa tiêu hao (ví dụ `40` gỗ ở `25%` → tiêu hao `10`, hoàn trả `30`), giải phóng nhân công và `occupancy`, chặn hủy/hoàn trả lần hai.
- **Completion:** đặt `BuildingInstance.status = 'completed'`, `constructionProgress = 1`, giải phóng nhân công, kích hoạt `housingCapacity`/`storageCapacity`, phát `CONSTRUCTION_COMPLETED` và `BUILDING_COMPLETED` đúng một lần.

## 8. Rendering & UI

- `BuildingRenderer` vẽ 6 giai đoạn theo `constructionProgress`: `0%` (cọc quy hoạch), `1–25%` (nền móng), `26–50%` (khung gỗ), `51–75%` (tường/kết cấu), `76–99%` (mái/hoàn thiện), `100%` (công trình hoàn chỉnh), kèm thanh tiến độ và chấm màu trạng thái.
- `TimeControls`: điều khiển Pause, `1×`, `2×`, `5×`, `10×` và hiển thị đồng hồ game.
- `BuildingInspector`: mở rộng thành **Construction Inspector** cho công trường (tiến độ, vật liệu, `+`/`−` nhân công, ưu tiên, ETA, Pause/Resume, Hủy có xem trước hoàn trả).
- `ConstructionPanel`: tổng quan công trường, pool nhân công, nút `Tự phân bổ`, lọc theo trạng thái, sắp theo ưu tiên và thao tác nhanh.

## 9. Giới hạn hiện tại & Kế hoạch tích hợp Phase 3 / Phase 4

- Nhân công và giao nguyên liệu hiện dùng adapter tạm thời; chưa có NPC di chuyển, đường đi hay vận chuyển kho.
- **Phase 3.2 (Pathfinding & Movement):** đã hỗ trợ `requestMoveToBuilding` tới `construction` access points của công trường và tự động cập nhật `NavigationGrid` khi đặt/hủy công trường.
- **Phase 3.3 (Job & Task System — đã hoàn thành):** đã **thay thế hoàn toàn** `temporaryWorkforceAdapter` và UI nhân công mô phỏng tạm thời bằng đóng góp thực tế từ `VillagerInstance` (`WorkExecutionSystem`, `JobScheduler`). Xem [JOB_SYSTEM.md](JOB_SYSTEM.md), [TASK_SYSTEM.md](TASK_SYSTEM.md) và [WORKFORCE_MANAGEMENT.md](WORKFORCE_MANAGEMENT.md).
- **Phase 4 (Inventory & Logistics):** tắt `instantMaterialDelivery` và thay `instantMaterialDeliveryAdapter` bằng luồng vận chuyển nguyên liệu vật lý từ kho tới công trường.
