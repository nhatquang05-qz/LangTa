# Điều hướng Điểm làm việc (WorkPoint Navigation)

## 1. Luồng di chuyển `Hiện tại → AccessPoint → WorkPoint`
- Với các WorkPoint nằm trên ô đi lại được (rìa công trình, bờ ao, ô đất ruộng hoàn thiện): `resolveBestWorkPoint` chạy A* trực tiếp từ vị trí hiện tại tới WorkPoint chưa bị đặt chỗ có chi phí thấp nhất.
- Với các WorkPoint nội bộ nằm trong công trường đang thi công (giai đoạn Móng/Khung): `NavigationGrid` vẫn giữ ô công trường là vật cản tĩnh đối với người qua đường (tránh dân rảnh đi cắt ngang công trường), nhưng `resolveBestWorkPoint` tìm đường A* tới `AccessPoint` gần nhất rồi nối thêm bước cuối `AccessPoint → WorkPoint`.
- `stepVillagerMovement` (`packages/simulation/src/navigation/movement.ts`) cho phép bước vào waypoint cuối cùng khi đó chính là `targetTile` WorkPoint hợp lệ của nhiệm vụ đang giao.

## 2. Thoát an toàn khi hoàn tất xây dựng (`evictVillagersFromSolidBuilding`)
Khi một công trường hoàn thành trong `stepVillageTick`:
1. `updateNavigationRegion` cập nhật lại lưới điều hướng (ví dụ: ruộng vừa xây xong lập tức mở khóa đi lại bên trong).
2. Nếu công trình hoàn thiện là công trình đặc (nhà tranh, kho, xưởng...), `evictVillagersFromSolidBuilding` kiểm tra toàn bộ dân làng đang đứng trong `occupiedTiles` và đưa họ bước ra ô `safeExitTile` khô ráo, đi lại được gần nhất ngay sát ngoài công trình — đảm bảo không bao giờ kẹt NPC trong tường.
