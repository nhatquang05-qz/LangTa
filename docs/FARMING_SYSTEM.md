# Hệ thống Nông nghiệp (Phase 5.1)

## 1. Tổng quan

Hệ thống canh tác (`packages/simulation/src/economy/farming.ts`) vận hành chu kỳ trồng trọt data-driven dựa trên `CropDefinition` trong `packages/game-data/src/agriculture.ts`.

## 2. Vòng đời thửa ruộng (`FarmInstance`)

- Trạng thái: `EMPTY` → `READY_TO_PLANT` / `WAITING_SEEDS` → `PLANTED` → `GERMINATING` → `GROWING` → `MATURE` → `READY_TO_HARVEST` → `HARVESTED`.
- Khi gieo hạt, chi phí hạt giống (`cropDef.seedCost`) được khấu trừ thực từ kho/sổ cái làng; nếu thiếu sẽ chuyển sang `WAITING_SEEDS`.
- Trong quá trình sinh trưởng, độ ẩm đất (`soilMoisture`) giảm theo `cropDef.waterPerDay` và tự động tưới khi `< 40%` bằng cách tiêu thụ `water` thực từ kho. Nếu hết nước (`moisture <= 5`), ruộng chuyển sang `WAITING_WATER` và tốc độ lớn giảm xuống `0.1×`.
- Khi chín (`READY_TO_HARVEST`), nông sản được đưa vào kho đầu ra của ruộng (`inv_farm_<id>`) và tạo `TransportRequest` để dân làng vận chuyển về kho chứa chính.
- Hỗ trợ bật/tắt tự động gieo lại (`autoReplant`), tạm dừng (`paused`), đổi cây trồng (`setFarmCrop`) và bón phân (`fertilizeFarm`).
