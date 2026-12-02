# Hệ thống Năng lượng & Điện năng (Phase 7.2)

## 1. Mô hình trừu tượng mạng điện toàn làng

- Trong phiên bản MVP, `stepEnergyNetwork` (`packages/simulation/src/research/system.ts`) sử dụng **mạng điện toàn làng (village-wide power network)** làm gameplay abstraction (không kéo dây từng ô, không mô phỏng điện áp vật lý).

## 2. Nguồn phát & Tiêu thụ (`buildingPowerCatalog`)

- Nguồn phát: `power_station` (+20 điện, tiêu thụ `firewood`) và `biogas_station` (+15 điện, tiêu thụ `manure`). Nhiên liệu được khấu trừ định kỳ mỗi 360 ticks; nếu hết nhiên liệu, nguồn phát ngừng cấp điện (`fuelShortageBuildingIds`).
- Tiêu thụ: `water_pump`, `mechanized_mill`, `rice_mill`, `sawmill` được cấp điện theo thứ tự ưu tiên `priority`.
- Khi thiếu điện (`POWER_SHORTAGE`), công trình chuyển về chế độ dự phòng `unpoweredFallbackRate` mà không làm mất nguyên liệu đầu vào.
