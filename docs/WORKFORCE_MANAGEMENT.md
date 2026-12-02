# Quản lý Nhân lực & Ưu tiên Công việc (Workforce Management)

Tài liệu mô tả cơ chế phân công tự động, phân công thủ công, ưu tiên cá nhân và các giao diện quản lý nhân lực triển khai ở Phase 3.3.

## 1. Điều kiện nhận việc (Worker Eligibility)

Hàm `isVillagerEligibleForJob` (`packages/simulation/src/jobs/efficiency.ts`) kiểm tra:

- Dân làng thuộc nhóm tuổi lao động (`adult`, `canWork === true`), không phân biệt giới tính.
- Không ở trạng thái `UNAVAILABLE` hay `SICK`.
- Khi phân công tự động: `automaticAssignment === true`, `policy !== 'MANUAL_ONLY' && policy !== 'DISABLED'`, chưa có `currentTaskId`, không đang di chuyển theo lệnh thủ công/dev (`movement.status !== 'MOVING'`), và ưu tiên nhóm công việc không bị đặt `DISABLED`.
- Đáp ứng yêu cầu nghề nghiệp (`requiredOccupations` / `allowFallbackOccupations`) và cấp kỹ năng tối thiểu (`minSkillLevel`).

## 2. Cấu hình Ưu tiên Cá nhân (`WorkerPreference`)

Mỗi `VillagerInstance` sở hữu `workPreference`:

- `policy`: `'AUTOMATIC' | 'OCCUPATION_PREFERRED' | 'MANUAL_ONLY' | 'DISABLED'` (mặc định `'OCCUPATION_PREFERRED'`).
- `automaticAssignment`: `boolean` (mặc định `true`).
- `categoryPriorities`: bảng mức ưu tiên (`DISABLED`, `LOW`, `NORMAL`, `HIGH`, `URGENT`) cho từng `JobCategory`. Trong Phase 3.3, nhóm `construction` hoạt động thực tế; các nhóm chưa có runtime được giữ làm contract mở rộng.

## 3. Phân công Thủ công & Giới hạn Nhân công

- `assignVillagerToJob(..., isManual = true)`: kiểm tra đường tiếp cận trước khi giải phóng việc cũ nên lệnh thủ công sai không bao giờ làm hỏng công việc đang chạy; không làm mất tiến độ thi công trước đó.
- `unassignVillagerFromJob`: giải phóng ngay task, assignment, reservation, hủy movement tương ứng và đưa dân về `IDLE`.
- `setJobWorkerLimit`: cho phép chỉnh số thợ mong muốn (`0..maxWorkers`); khi giảm thấp hơn số đang gán, tự động gỡ thợ dư (ưu tiên gỡ người đang `TRAVELLING` trước) mà không làm mất `completedWork`.
- Nếu dùng công cụ dev `Di chuyển tới (Dev)` trên dân đang có việc, `bridge.ts` tự gọi `unassignVillagerFromJob` trước để trạng thái assignment luôn nhất quán.

## 4. Giao diện Client (`apps/client/src/components/`)

- **`JobManagementPanel.tsx`** (nút `Công việc (N)`):
  - Thanh tổng quan lao động (`Lao động`, `Rảnh`, `Đang đi`, `Đang làm`) và công việc (`chờ`, `chạy`, `chặn`, `dừng`).
  - Tab **Danh sách công việc:** tìm kiếm, lọc trạng thái, đổi ưu tiên, chỉnh `+`/`− Thợ`, tạm dừng/tiếp tục, tới vị trí, danh sách thợ đang gán.
  - Tab **Nhân lực & Ưu tiên:** bật/tắt `Tự động`, chỉnh ưu tiên `XD:` từng dân, phân công thủ công hoặc gỡ việc trực tiếp.
- **`BuildingInspector.tsx` (Construction Inspector):** hiển thị `Năng suất thực tế (công/tick)`, `Nhân công thực tế (thi công / đang đi / đã gán / cần)`, ETA thực tế, danh sách thợ thật kèm nghề/kỹ năng/hiệu suất/nút `Gỡ`, nút `+`/`− Giới hạn thợ` và dropdown `Phân công thợ...`.
- **`ConstructionPanel.tsx`:** hiển thị tóm tắt nhân công thực tế và tiến độ/ETA theo năng suất thật.
- **`VillagerInspector.tsx`:** hiển thị công việc hiện tại, nơi làm việc, hiệu suất lao động, nút bật/tắt `Tự động nhận việc`, ưu tiên xây dựng, phân công/gỡ việc và nút `Tới nơi làm`.
