# Kiến trúc

| Vị trí                               | Trách nhiệm                                                                      |
| ------------------------------------ | -------------------------------------------------------------------------------- |
| `apps/client`                        | React hiển thị giao diện, Phaser vẽ canvas, Zustand truyền trạng thái hiển thị   |
| `apps/server`                        | Workspace dự phòng cho backend Express                                           |
| `packages/shared`                    | Hợp đồng cho trạng thái, đồng hồ, thực thể, cấu hình và sự kiện                  |
| `packages/game-data`                 | Thời lượng tick và danh mục nội dung cho tài nguyên, công trình, nghề, công thức |
| `packages/simulation`                | Hàm tạo trạng thái và chuyển trạng thái theo tick                                |
| `database/{migrations,seeds}`        | Vị trí dự kiến cho MySQL                                                         |
| `tests/{simulation,integration,e2e}` | Kiểm thử logic, tích hợp và trình duyệt                                          |

Simulation và game-data chỉ tham chiếu kiểu từ shared. Bên gọi truyền cấu hình vào simulation và nhận trạng thái cùng sự kiện mới. Tick mô phỏng độc lập với tốc độ vẽ hình. Phase này chưa chạy vòng lặp gameplay.

## Hợp đồng dữ liệu Phase 0.2

`shared/definitions.ts` mô tả mẫu nội dung, cấu hình và scenario. `shared/instances.ts` mô tả từng công trình và cư dân cụ thể bằng ID instance và ID definition. Simulation tiếp tục nhận cấu hình từ bên gọi, chỉ phụ thuộc kiểu trong shared. Các bảng thiết kế và validator nằm trong game-data. Client minh họa chưa tiêu thụ scenario.

Registry lập chỉ mục theo ID trong từng danh mục và nhóm theo category. Validator kiểm tra cấu trúc, tham chiếu, giới hạn số và tính đối xứng của liên kết. Hai đồ thị riêng phát hiện vòng nâng cấp và vòng phụ thuộc giữa cấp làng, công trình, nghề, công thức và công nghệ. Sau đó phép kiểm tra nguồn cung bắt đầu từ scenario và thêm nội dung có thể tiếp cận theo từng cấp cho đến khi tập hợp ổn định. Điều kiện công trình để thăng cấp được xét trước khi mở nội dung ở cấp đích.

## Vòng đời client

React gắn PhaserGame vào một phần tử chứa. Bộ quản lý vòng đời xếp lượt khởi tạo sau khi Phaser hoàn tất hủy instance trước. Nếu StrictMode đã dọn effect trước lượt khởi tạo, lượt đó được bỏ qua.

BootScene chuyển sang PreloadScene, sau đó WorldScene vẽ cảnh bằng hình học pixel. WorldScene báo sẵn sàng qua Zustand và lắng nghe lựa chọn lưới của React. Khi cảnh đóng, nó gỡ đăng ký. Phaser Scale.FIT duy trì tỷ lệ 2:1.
