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

## Vòng đời client

React gắn PhaserGame vào một phần tử chứa. Bộ quản lý vòng đời xếp lượt khởi tạo sau khi Phaser hoàn tất hủy instance trước. Nếu StrictMode đã dọn effect trước lượt khởi tạo, lượt đó được bỏ qua.

BootScene chuyển sang PreloadScene, sau đó WorldScene vẽ cảnh bằng hình học pixel. WorldScene báo sẵn sàng qua Zustand và lắng nghe lựa chọn lưới của React. Khi cảnh đóng, nó gỡ đăng ký. Phaser Scale.FIT duy trì tỷ lệ 2:1.
