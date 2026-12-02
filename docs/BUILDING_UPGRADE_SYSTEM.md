# Hệ thống Nâng cấp Công trình (Phase 7.1)

## 1. Tổng quan

Hệ thống nâng cấp (`requestBuildingUpgrade`, `completeBuildingUpgradeIfReady`, `cancelBuildingUpgrade` trong `packages/simulation/src/progression/system.ts`) dựa trên `buildingUpgradeCatalog` trong `packages/game-data/src/progressionData.ts`:

- `straw_house` → `tile_house` → `three_bay_house` (tăng sức chứa nhà ở).
- `storehouse` (mở rộng sức chứa 400 → 600).
- `rice_field` (tưới tiêu cải tiến) và `rice_mill` (cối xay cải tiến).

## 2. Quy tắc bảo toàn & Thi công thực tế

- Khấu trừ vật liệu từ kho thực và tạo `ConstructionSite` thực (`site_upg_*`) để dân làng di chuyển tới thi công qua `Job System` (không nâng cấp tức thời).
- Giữ nguyên `building.id`, cư dân (`homeBuildingId`), tồn kho vật lý và lệnh sản xuất trong suốt quá trình nâng cấp.
- Nếu hủy nâng cấp (`cancelBuildingUpgrade`), công trình cũ giữ nguyên trạng thái nhất quán.
