# Hệ thống Công việc Nông nghiệp Thực (Farming Job System)

## 1. Loại bỏ tự động hóa giả
Trước đây `packages/simulation/src/economy/farming.ts` tự động làm đất, trừ giống, gieo hạt, tưới nước và thu hoạch mà không cần NPC. Nay toàn bộ thao tác lao động đều yêu cầu đóng góp thực tế (`WorkContribution`) từ nông dân đã tới WorkPoint bên trong ô ruộng:
- **Tăng trưởng sinh học tự nhiên**: Giữ nguyên theo thời gian mô phỏng (`growthDays`), độ ẩm đất, độ màu mỡ và lượng mưa thực từ `WeatherSystem`.
- **Lao động thực tế**:
  1. `PREPARE_SOIL` (`DIG`): Nông dân cuốc/làm đất từ `EMPTY` → `READY_TO_PLANT`.
  2. `PLANT_CROP` (`PLANT`): Chỉ trừ hạt giống 1 lần và chuyển sang `PLANTED` khi nông dân hoàn tất công gieo hạt tại ruộng.
  3. `WATER_CROP` (`WATER`): Khi độ ẩm `< 45%`, nông dân lấy nước tưới (`+55` độ ẩm). Nếu kho hết nước → cảnh báo `"Chờ nước tưới trong kho làng."`.
  4. `FERTILIZE_CROP` (`PLANT`): Người chơi nhấn "Bón phân" sẽ tạo yêu cầu `pendingFertilize` để nông dân ra ruộng bón phân.
  5. `HARVEST_CROP` (`HARVEST`): Khi cây đạt `READY_TO_HARVEST`, nông dân ra thu hoạch vào `outputInventoryId` và tạo lệnh vận chuyển `TransportRequest` về kho làng.

## 2. Tích hợp Job Scheduler & Quản lý nhân công
- `packages/game-data/src/jobs.ts` bật `farming` với `implemented: true`, kỹ năng `farming`, tối đa 3 nông dân/ruộng.
- Khi cây đang lớn tự nhiên và đủ độ ẩm (`>= 45%`), `syncWorkplaceJobs` tạm giải phóng nông dân về bể nhân lực chung để họ đi làm việc khác thay vì đứng chờ vô ích; ngay khi ruộng cần tưới hoặc đến kỳ thu hoạch, công việc tự mở lại.
- Người chơi có thể chỉnh chỉ tiêu nông dân (`0..3`), ưu tiên, cây trồng, tự gieo lại, tạm dừng, bón phân và phân công thủ công ngay trong `BuildingInspector`.
