# Hệ thống Sản xuất & Làng nghề (Phase 5.3)

## 1. Tổng quan

Hệ thống sản xuất (`packages/simulation/src/economy/production.ts`) vận hành các chuỗi chế biến và làng nghề truyền thống Việt Nam (`rice_mill`, `community_kitchen`, `well`, `brick_kiln`, `pottery_kiln`, `sawmill`, `weaving_house`...) theo `RecipeDefinition`.

## 2. Chế độ lệnh sản xuất (`ProductionMode`)

- `ONCE`: chạy đúng 1 mẻ rồi dừng.
- `FIXED_QUANTITY`: chạy đủ số mẻ mục tiêu (`targetQuantity`).
- `REPEAT`: lặp liên tục khi còn nguyên liệu và kho còn chỗ.
- `MAINTAIN_STOCK`: tự động dừng khi tồn kho sản phẩm chính đạt ngưỡng mục tiêu.

## 3. Bảo toàn tài nguyên & Logistics

- Nguyên liệu đầu vào (`recipe.inputs`) chỉ bị khấu trừ **đúng 1 lần** khi bắt đầu mẻ (`inputsConsumedForBatch: true`).
- Yêu cầu có lao động trưởng thành đang thức trong làng (`WAITING_WORKERS` nếu không có).
- Khi hoàn thành mẻ, toàn bộ sản phẩm chính và phụ phẩm (ví dụ `mill_paddy` → `rice` + `rice_bran`) được đặt vào `outputInventoryId` và tạo `TransportRequest` vận chuyển về kho chứa.
