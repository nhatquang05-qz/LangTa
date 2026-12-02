# LangTa — Điều khiển Camera & Tương tác Trực tiếp (Camera Controls)

## 1. Điều khiển Camera

Hệ thống camera được quản lý bởi `CameraController.ts` và `InputManager.ts` trong `apps/client/src/game/`:

| Thao tác                                      | Hành động                              | Ghi chú                                                                    |
| --------------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------- |
| **Kéo chuột trái** (giữ và di chuyển > `6px`) | Di chuyển bản đồ (Pan)                 | Không kích hoạt chọn NPC/công trình/ô đất hay đặt công trình khi nhả chuột |
| **Kéo chuột giữa**                            | Di chuyển bản đồ (Pan)                 | Hoạt động ở mọi chế độ tương tác                                           |
| **Phím `W A S D` hoặc phím mũi tên**          | Di chuyển bản đồ mượt theo khung hình  | Tốc độ điều chỉnh được trong cài đặt camera                                |
| **Con lăn chuột (Mouse Wheel)**               | Thu phóng mượt theo vị trí con trỏ     | Giữ nguyên điểm bản đồ dưới con trỏ khi phóng to/thu nhỏ                   |
| **Nút `−` / `+` trên HUD**                    | Thu phóng từng nấc (`10%`)             | Hiển thị mức thu phóng trực tiếp (`100%`, `110%`, `120%`, ...)             |
| **Nút `⌖` trên HUD**                          | Đưa camera về trung tâm làng khởi đầu  | Tiện lợi khi đi xa khám phá bản đồ `128×128`                               |
| **Click / kéo trên Minimap**                  | Nhảy nhanh camera tới vị trí tương ứng | Khung trắng trên minimap phản ánh đúng viewport thực tế                    |

### Cơ chế chống xung đột Drag vs Click

- `InputManager.ts` ghi nhận tọa độ `pointerdown` của chuột trái (`leftStart`).
- Chỉ khi khoảng cách di chuyển vượt ngưỡng `dragThresholdPx = 6px` (`exceedsDragThreshold`), thao tác mới chuyển thành **Pan Camera**.
- Khi `pointerup` xảy ra sau một cử chỉ kéo, sự kiện `onSelectScreen` / `onPlace` bị triệt tiêu hoàn toàn, đảm bảo người chơi không bao giờ vô tình chọn dân làng hoặc đặt nhầm công trình sau khi kéo bản đồ.

### Giới hạn biên thế giới & Resize

- Camera luôn clamp trong phạm vi thế giới thực tế (`worldWidthPx × worldHeightPx`), không để lộ khoảng trống ngoài rìa bản đồ.
- Khi thay đổi kích thước cửa sổ hoặc bật/tắt Fullscreen API, Phaser `Scale.RESIZE` tự cập nhật kích thước viewport và clamp lại tọa độ camera mà không kéo giãn tỷ lệ hình ảnh.

---

## 2. Điều khiển NPC Trực tiếp (Direct NPC Interaction)

| Thao tác                                               | Kết quả                                                                                                                                                                      |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Click chuột trái vào dân làng**                      | Chọn dân làng đó; mở thanh kiểm tra ngữ cảnh ở góc dưới trái                                                                                                                 |
| **Khi đang chọn dân làng → Click ô đất trống đi được** | Ra lệnh di chuyển trực tiếp qua A* (`directMoveSelectedVillager`), hiển thị vòng tròn đánh dấu ô đích trên bản đồ và thông báo phản hồi `"<Tên> đang di chuyển tới (x, y)."` |
| **Click ô bị chặn (nước sâu, công trình, vật cản)**    | Không hủy lệnh cũ vô lý; hiển thị thông báo rõ ràng lý do không thể đi tới                                                                                                   |
| **NPC đang vận chuyển hàng (`TRANSPORTING`)**          | Từ chối ngắt ngang để bảo toàn hàng hóa đang mang, tránh rơi mất hoặc lệch kho                                                                                               |
| **NPC đang làm việc khác (`WORKING` / `MOVING`)**      | Gỡ khỏi công việc hiện tại một cách an toàn (`unassignVillagerFromJob`), giữ nguyên tiến độ công việc để người khác tiếp nhận hoặc chính NPC quay lại sau                    |
| **Chuột phải hoặc phím `Esc`**                         | Hủy chế độ chọn / đóng drawer đang mở                                                                                                                                        |
