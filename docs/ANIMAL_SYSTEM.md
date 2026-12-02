# Hệ thống Chăn nuôi (Phase 5.2)

## 1. Tổng quan

Hệ thống chăn nuôi (`ensureEnclosureForBuilding`, `acquireAnimals`, `stepAnimalSystem` trong `packages/simulation/src/economy/aquaculture.ts`) hỗ trợ `chicken_coop`, `duck_pen`, `pig_pen` và `cattle_shed` dựa trên `AnimalDefinition` trong `packages/game-data/src/agriculture.ts`.

## 2. Cơ chế vận hành (`AnimalEnclosureInstance`)

- Mua con giống (`acquireAnimals`) khấu trừ `coin` thực và kiểm tra chặt `maxCapacity`.
- Chuồng tiêu thụ thức ăn (`dailyFeed`) và `water` từ kho chứa; khi đủ chăm sóc sẽ tích lũy tiến độ sản xuất (`productionProgress`).
- Khi đủ chu kỳ, chuồng sinh sản phẩm thực (`egg`, `meat`, `manure`...) vào `outputInventoryId` và tạo `TransportRequest` đưa về kho chứa; đồng thời hỗ trợ sinh sản cơ bản trong giới hạn sức chứa chuồng.
