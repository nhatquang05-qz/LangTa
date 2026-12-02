# Hệ thống Nhiệm vụ & Thực thi (Task System)

Tài liệu mô tả vòng đời **TaskInstance**, hàng đợi nhiệm vụ, giữ chỗ (`WorkReservation`), tích hợp di chuyển và thực thi công việc trong Phase 3.3.

## 1. Vòng đời Task (`packages/simulation/src/jobs/stateMachine.ts`)

Các trạng thái của `TaskInstance`:
`PENDING` → `RESERVED` → `ASSIGNED` → `TRAVELLING` → `IN_PROGRESS` → `COMPLETED`

- Nhánh tạm ngưng/hủy/lỗi: `SUSPENDED` (khi công trường pause), `CANCELLED` (khi hủy công trường hoặc giảm giới hạn thợ), `FAILED`.
- Quy tắc bất biến:
  - `COMPLETED` và `CANCELLED` không thể quay lại `IN_PROGRESS`.
  - Một `TaskInstance` chỉ có tối đa 1 `assignedVillagerId` tại một thời điểm.
  - Một `VillagerInstance` chỉ giữ tối đa 1 `currentTaskId` / `currentAssignmentId` tại một thời điểm.

## 2. Tích hợp Movement & Chống Stale Event (`commands.ts`, `execution.ts`)

1. Khi `assignVillagerToJob` phân công dân vào task, hệ thống gọi `requestMoveToBuilding` tới `construction` access point tốt nhất và lưu `movementCommandId` vào cả `TaskInstance` và `WorkerAssignment`.
2. Khi dân đang ở `TRAVELLING`: **không đóng góp tiến độ thi công và không nhận EXP**.
3. Trong `stepJobExecution`:
   - Chỉ khi `villager.movement.commandId === task.movementCommandId` và `movement.status === 'ARRIVED'` đồng thời dân thực sự đứng tại access tile/kề công trình và nguyên liệu đã đủ, task mới chuyển sang `IN_PROGRESS`, `villager.state = 'BUILDING'`, và phát `TASK_STARTED` + `VILLAGER_WORK_STARTED`.
   - Nếu movement trả về `FAILED` hoặc `CANCELLED` (khớp `commandId`), hệ thống giải phóng ngay assignment & reservation và đặt `nextRetryTick` để dân không bao giờ kẹt ở trạng thái `TRAVELLING`.
   - Mọi sự kiện movement cũ có `commandId` không khớp đều bị bỏ qua.

## 3. Work Execution, Skill EXP & Completion

- Mỗi simulation tick, `stepJobExecution` tổng hợp `WorkContribution` của mọi task `IN_PROGRESS`, sau đó `stepVillageTick` áp dụng **một lần duy nhất** vào `ConstructionSite.completedWork` (kẹp trần `requiredWork`).
- `grantAcceptedWorkExperience` cộng EXP kỹ năng `construction` tỷ lệ với **lượng công thực tế được Construction System chấp nhận** (`expPerWorkUnit = 1.0`, `completionBonusExp = 5`), nhân với modifier `experienceGain` từ tính cách (`quick_learner` +20%, `forgetful` -15%), tự kẹp trần `maxLevel = 10` và không bao giờ cộng trùng.
- Khi công trường hoàn thành, `releaseJobWorkers` giải phóng **toàn bộ** nhân công (kể cả những người đang trên đường tới), xóa toàn bộ `workReservations` và đưa dân về `IDLE` để nhận công việc kế tiếp.

## 4. Simulation Update Order (`packages/simulation/src/construction/tick.ts`)

1. Tăng đồng hồ simulation (`clock.tick + 1`).
2. `syncConstructionJobs` (đồng bộ công trường ↔ job & task slots).
3. `runJobScheduler` (chấm điểm và phân công dân rảnh).
4. `stepVillagerMovement` (di chuyển NPC, xử lý vật cản động).
5. `stepJobExecution` (chuyển `TRAVELLING → IN_PROGRESS`, tính `WorkContribution`).
6. Áp dụng đóng góp vào `ConstructionSite` (chặn trùng, kẹp trần) và cộng EXP kỹ năng.
7. Chốt hoàn thành công trình → kích hoạt sức chứa → hoàn thành job & giải phóng toàn bộ nhân công.
