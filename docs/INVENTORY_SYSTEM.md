# Hệ thống Kho chứa & Tài nguyên (Inventory System)

Tài liệu mô tả **Inventory System** triển khai ở Phase 4.1.

## 1. Nguồn chân lý duy nhất (`packages/shared/src/inventory.ts`)

- Mỗi kho chứa hoàn chỉnh (`storehouse`, v.v.) sở hữu một `Inventory` vật lý (`inv_storage_<buildingId>`) với `capacity`, `items`, `reservations`, `allowedCategories`, `allowedResourceIds` và `priority`.
- Mỗi dân làng sở hữu một `Inventory` hàng mang theo (`inv_villager_<villagerId>`, sức chứa mặc định `10`).
- Tài nguyên phi vật lý (`coin`, `knowledge` có `storage: 'ledger'`) lưu trong `VillageState.ledger` và không chiếm sức chứa kho.
- `VillageState.resources` luôn được tính lại từ `computeGlobalResourceBalances(inventories, ledger, buildings)` — không tồn tại nguồn số dư toàn cục độc lập.

## 2. Thao tác nguyên tử (`packages/simulation/src/inventory/operations.ts`)

- Hỗ trợ `addResourceToInventory`, `removeResourceFromInventory`, `reserveResourceInInventory`, `releaseInventoryReservation`, `consumeInventoryReservation`, `transferResourceBetweenInventories`, `addLedgerResource`, `removeLedgerResource`.
- Chặn số âm, `0`, `NaN`, `Infinity`, vượt sức chứa, loại tài nguyên không được phép, reserve vượt số khả dụng và consume trùng lặp.
- Phá dỡ kho chứa bị chặn bằng mã lỗi `STORAGE_NOT_EMPTY` nếu kho vẫn còn hàng hoặc reservation.
