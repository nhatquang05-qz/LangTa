# Làng Ta

Game web 2D về xây dựng làng, quản lý tài nguyên và đời sống làng nghề Việt Nam. Phase 1.1 sinh bản đồ đồng bằng theo seed và hiển thị địa hình bằng Phaser.

## Chạy dự án

Dùng Node.js 24.19 và npm 11 (môi trường đã kiểm tra). Từ thư mục gốc, chạy:

```sh
npm install
npm run dev
```

Mở địa chỉ Vite in trong terminal. Nhập seed rồi nhấn **Tạo bản đồ**. Nút **Hiện lưới** bật lớp lưới. Rê chuột hoặc chạm để xem thông tin từng ô. Xem [hướng dẫn sinh bản đồ](docs/WORLD_GENERATION.md).

| Lệnh                                      | Tác dụng                                                |
| ----------------------------------------- | ------------------------------------------------------- |
| `npm run build`                           | Kiểm tra kiểu và xuất bản client vào `apps/client/dist` |
| `npm run preview -w client`               | Xem bản build tại máy                                   |
| `npm run typecheck`                       | Kiểm tra TypeScript strict cho client và các package    |
| `npm run lint`                            | Kiểm tra quy tắc ESLint                                 |
| `npm test`                                | Kiểm thử dữ liệu thiết kế và simulation trong Node.js   |
| `npm run format:check` / `npm run format` | Kiểm tra / áp dụng Prettier                             |

Client dùng React, Vite, TypeScript, Phaser 3, Zustand và CSS thuần. Các workspace dùng chung npm lockfile. Express và MySQL thuộc lộ trình sau.

Xem [thiết kế trò chơi](docs/GAME_DESIGN.md), [kiến trúc](docs/ARCHITECTURE.md), [lộ trình](docs/ROADMAP.md) và [tiến độ](docs/PROGRESS.md).
