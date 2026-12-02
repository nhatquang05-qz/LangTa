# Hệ thống Cải tạo Đất (Phase 5.2)

## 1. Tổng quan

Hệ thống cải tạo đất (`requestTerraform`, `stepTerraformingSystem` trong `packages/simulation/src/economy/aquaculture.ts`) cho phép người chơi biến đổi địa hình có kiểm soát:

- `dig_pond`: đào ô đất thành `shallow_water` (`waterBody: 'pond'`).
- `fill_pond`: lấp ao thành `grass` (cấm lấp lòng sông chính `waterBody === 'river'`).
- `build_dirt_road`: làm đường đất (`dirt`).
- `clear_object`: dọn vật thể tự nhiên trên ô.

## 2. Ràng buộc an toàn & Navigation

- Từ chối cải tạo trên ô đang có công trình, dân làng đứng hoặc mỏ tài nguyên (trừ `clear_object`).
- Khi hoàn thành (`TERRAFORM_COMPLETED`), hệ thống cập nhật `WorldState.tiles`, gọi `updateNavigationRegion` và tăng `navigation.revision` để hệ thống tìm đường A* đồng bộ ngay lập tức.
