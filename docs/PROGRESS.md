# Tiến độ · 2026-12-02

**Phase 0.1 đã hoàn thành và đã qua review.** Monorepo có client hoạt động, simulation độc lập, cấu hình dữ liệu, quy tắc phát triển và các thư mục dự phòng.

| Hạng mục                  | Kết quả                                                                                                                    |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Cài đặt                   | npm workspaces liên kết đầy đủ, đã loại bỏ `devDependencies` trùng lặp ở `apps/client`                                     |
| TypeScript, ESLint, build | Đạt. Đã khắc phục lỗi cấu hình ESLint khiến plugin `react-hooks` và `react-refresh` bị bỏ qua; Vite cảnh báo chunk Phaser  |
| Simulation                | Hai test Node.js đạt (`clock.test.mjs`), độc lập với React/Phaser/DOM/thời gian hệ thống                                   |
| Trình duyệt               | Đạt trên `http://localhost:5173/`: trạng thái `"Đã vào làng"`, giữ 1 canvas, bật/tắt lưới hoạt động, reload giữ 1 canvas   |
| Vòng đời                  | Bài thử StrictMode (`tests/e2e/remount.html`) đạt `PASS` sau 4 lần mount/unmount; đã gia cố hàng đợi hủy/tạo ở `lifecycle` |
| Định dạng                 | `npm run format:check` đạt, đã dọn tài nguyên mẫu Vite chưa sử dụng khỏi `apps/client`                                     |

Để chạy lại bài thử vòng đời, mở `http://localhost:5173/@fs/<đường-dẫn-tuyệt-đối>/tests/e2e/remount.html` trên dev server, dùng dấu `/` trong đường dẫn. Trang hiển thị `PASS` khi hoàn tất. Ví dụ trên Windows, đường dẫn bắt đầu bằng `/@fs/D:/Project/LangTa/`.

Server, database và các hệ thống gameplay chi tiết thuộc các phase sau.
