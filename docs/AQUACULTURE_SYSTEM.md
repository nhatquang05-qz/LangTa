# Hệ thống Nuôi trồng Thủy sản (Phase 5.2)

## 1. Tổng quan

Hệ thống ao cá (`ensurePondForBuilding`, `stockPondFish`, `stepAquacultureSystem` trong `packages/simulation/src/economy/aquaculture.ts`) quản lý các công trình `fish_pond`.

## 2. Cơ chế vận hành (`PondInstance`)

- Người chơi thả cá giống (`stockPondFish`) với chi phí đồng tiền thực (`coin`), giới hạn bởi `maxStock`.
- Cá tăng trưởng theo `waterQuality` và thức ăn (`rice_bran` tiêu thụ từ kho chứa; nếu thiếu tốc độ tăng trưởng giảm còn `0.25×`).
- Khi trưởng thành (`growthProgress >= 1`), ao thu hoạch `fish` vào kho đầu ra `inv_pond_<id>`, phát sự kiện `POND_HARVESTED` và tạo `TransportRequest` vận chuyển về kho chứa.
