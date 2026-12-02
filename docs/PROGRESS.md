# Tiến độ · 2026-12-02

**Phase 0.1 đã hoàn thành.** Monorepo có client hoạt động, simulation độc lập, cấu hình dữ liệu, quy tắc phát triển và các thư mục dự phòng.

| Hạng mục                  | Kết quả                                                                                                           |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Cài đặt                   | npm liên kết các workspace và cài Prettier                                                                        |
| TypeScript, ESLint, build | Đạt. Vite cảnh báo kích thước chunk chứa Phaser                                                                   |
| Simulation                | Hai test Node.js đạt, bao gồm tính bất biến của trạng thái và kiểm tra thời lượng tick                            |
| Trình duyệt               | Chrome headless hiển thị canvas, thay đổi pixel khi bật lưới, giữ một canvas sau reload và co vừa viewport 375 px |
| Vòng đời                  | Bài thử StrictMode thực hiện bốn lần mount/unmount và kiểm tra canvas được giải phóng                             |
| Dev server                | Server hiện có ở cổng 5173 phục vụ client. Khởi động độc lập cũng đạt với cổng 5181 và cờ bypass-lock của Vite    |

Để chạy lại bài thử vòng đời, mở `http://localhost:5173/@fs/<đường-dẫn-tuyệt-đối>/tests/e2e/remount.html` trên dev server, dùng dấu `/` trong đường dẫn. Trang hiển thị `PASS` khi hoàn tất. Ví dụ trên Windows, đường dẫn bắt đầu bằng `/@fs/D:/Project/LangTa/`.

Server, database và các hệ thống gameplay chi tiết thuộc các phase sau.
