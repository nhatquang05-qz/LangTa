# Hệ thống Công việc (Job System)

Tài liệu mô tả kiến trúc **Job System** triển khai ở Phase 3.3. Hệ thống thay thế hoàn toàn cơ chế **Temporary Construction Workforce** (Phase 2.2) bằng đóng góp lao động thực tế từ từng thực thể `VillagerInstance`.

## 1. Mô hình dữ liệu (`packages/shared/src/jobs.ts`)

Phân tách rạch ròi 7 khái niệm:

- **Occupation:** nghề nghiệp/chuyên môn của dân làng (Phase 0.2/3.1).
- **Job (`JobInstance`):** mục tiêu công việc tổng thể (`id`, `definitionId`, `type`, `category`, `title`, `target`, `status`, `priority`, `maxWorkers`, `desiredWorkers`, `requiredWork`, `completedWork`, `taskIds`).
- **Task (`TaskInstance`):** một slot nhiệm vụ cụ thể thuộc job (`build_structure`, ...).
- **Workplace:** công trình/công trường đích (`workplaceBuildingId`).
- **Assignment (`WorkerAssignment`):** quan hệ phân công 1-1 giữa dân làng và task (`assignmentId`, `villagerId`, `jobId`, `taskId`, `isManual`, `movementCommandId`).
- **Reservation (`WorkReservation`):** giữ chỗ worker slot & access tile có thời hạn theo simulation tick (`expiresAtTick`).
- **Skill:** năng lực thực hiện công việc (tái sử dụng 12 kỹ năng từ Phase 3.1).

## 2. Job Definitions (`packages/game-data/src/jobs.ts`)

- Triển khai thực tế (`implemented: true`): `construction` (Xây dựng công trình, `preferredOccupations: ['builder']`, `skillId: 'construction'`, `allowFallbackOccupations: true`).
- Chuẩn bị extension definitions (`implemented: false`) cho Phase 4+: `wood_gathering`, `stone_gathering`, `resource_hauling`, `farming`, `cooking`, `research`. Không tạo runtime job tự động cho các loại chưa triển khai.

## 3. Job Registry & Lifecycle (`registry.ts`, `stateMachine.ts`)

- Trạng thái `JobStatus`: `PENDING`, `ACTIVE`, `PAUSED`, `BLOCKED`, `COMPLETED`, `CANCELLED`, `FAILED`.
- Quy tắc chuyển trạng thái: `COMPLETED` và `CANCELLED` là trạng thái kết thúc, không thể quay lại `ACTIVE`.
- `ConstructionJobProvider` (`provider.ts`) đồng bộ 1-1 với `ConstructionSite`:
  - Không tạo job cho công trình khởi đầu đã `completed` hoặc site đã `COMPLETED`/`CANCELLED`.
  - Không tạo trùng job cho cùng một `siteId`.
  - Đồng bộ tức thời khi đặt công trình, tạm dừng, tiếp tục, đổi ưu tiên, hủy hoặc hoàn thành.

## 4. Job Scheduler (`packages/simulation/src/jobs/scheduler.ts`)

- Chạy theo `scheduleIntervalTicks = 1` trong simulation tick (không chạy trong render frame).
- Giới hạn ngân sách mỗi tick: `maxAssignmentsPerTick = 12`, `maxPathChecksPerTick = 16`.
- Lọc ứng viên rảnh đủ điều kiện và xếp hạng trước bằng khoảng cách Manhattan trước khi gọi A*:
  `score = priorityRank * 1000 + prefRank * 120 + occupationMatch * 80 + skillLevel * 10 - manhattan * 1.5`
  Tie-breaker tất định theo `villager.id`. Trọng số `priorityWeight = 1000` bảo đảm công việc ưu tiên thấp không bao giờ tùy tiện vượt qua công việc `URGENT`.
- Công việc không có đường tiếp cận áp dụng `retryCooldownTicks = 4` và tối đa `maxTaskRetries = 3` lần trước khi đánh dấu `BLOCKED` (chống lặp vô hạn).

## 5. Công thức Work Efficiency (`efficiency.ts`)

`effectiveWorkRate = baseWorkRate × occupationModifier × skillModifier × traitModifier`

- `baseWorkRate = 1.0` công/tick.
- `occupationModifier`: `1.0` cho Thợ xây (`builder`), `0.7` cho các nghề khác hỗ trợ.
- `skillModifier`: `1 + skillLevel * 0.08` (từ `skillProgressionConfig` Phase 3.1).
- `traitModifier`: `max(0.25, 1 + workEfficiency)` (`hardworking: +15%`, `lazy: -15%`, `skilled_hands/persistent: +5%`).
- Không nhân `gameSpeed` lần hai; không giảm năng suất từ needs chưa có runtime.

## 6. Thay thế Temporary Construction Workforce

- Khi làng có dân làng (`Object.keys(state.villagers).length > 0`), `stepVillageTick` **chỉ** nhận tiến độ từ `stepJobExecution` (các NPC thực sự đã đến công trường và đang ở trạng thái `IN_PROGRESS` / `BUILDING`). `temporaryWorkforceAdapter` bị vô hiệu hóa hoàn toàn và đóng góp `0` (chỉ giữ tương thích cho các unit test Phase 2.2 không có dân làng).
- Toàn bộ điều khiển nhân công mô phỏng tạm thời (`+ Nhân công`, `− Nhân công`, `Tự phân bổ`) đã được gỡ khỏi `BuildingInspector` và `ConstructionPanel`.

## 7. Benchmark thực tế (Node.js 24, bản đồ 64 × 64, 3 công trường)

| Dân số  | Thời gian trung bình / tick |
| ------- | --------------------------: |
| 50 NPC  |                    ~0,75 ms |
| 100 NPC |                    ~0,62 ms |
| 250 NPC |                    ~0,53 ms |

## 8. Kế hoạch tích hợp Phase 4.1 (Resource Gathering) & Phase 4.2 (Logistics)

- Phase 4.1 kích hoạt `wood_gathering` và `stone_gathering` (`implemented: true`), dùng cùng `JobScheduler`, `requestMoveToNaturalObject`, `WorkExecutionSystem` và `grantAcceptedWorkExperience` với kỹ năng `gathering`.
- Phase 4.2 kích hoạt `resource_hauling` để thay thế `instantMaterialDeliveryAdapter` bằng nhiệm vụ vận chuyển nguyên liệu vật lý từ kho tới công trường.
