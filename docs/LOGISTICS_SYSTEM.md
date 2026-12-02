# Hệ thống Vận chuyển (Logistics System)

Tài liệu mô tả **Logistics System** triển khai ở Phase 4.2.

## 1. Chu trình Vận chuyển Vật lý (`packages/simulation/src/logistics/system.ts`)

`PENDING` → `MOVING_TO_SOURCE` → `MOVING_TO_DESTINATION` → `COMPLETED` (hỗ trợ nhiều chuyến khi số lượng vượt sức mang `villagerCargoCapacity = 10`).

- **Thu gom khai thác (`gatheringToLogisticsHandler`):** thay thế hoàn toàn adapter nhập kho tức thời; sản lượng khai thác tạo `ResourceDrop` tại vị trí khai thác kèm `TransportRequest` đưa về kho hợp lệ.
- **Cung ứng công trường (`syncConstructionLogistics`):** tạo `TransportRequest` từ kho chứa đến `inv_site_<siteId>`, trừ sẵn lượng đang chờ/đang chở để không tạo trùng yêu cầu. Khi tới công trường mới cập nhật `site.materials[i].delivered` và mở khóa thi công.
- **Bảo toàn tài nguyên khi lỗi/hủy (`cancelTransportRequest` / `recoverVillagerCargo`):** giải phóng source reservation và thả nguyên vẹn hàng đang mang xuống `ResourceDrop` có thể thu hồi, bảo đảm 100% resource conservation.
