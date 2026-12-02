# Làng Ta

Game web 2D về xây dựng làng, quản lý tài nguyên và đời sống làng nghề Việt Nam. Phase 1.2 bổ sung hệ thống Camera & Input để điều hướng, thu phóng, chọn ô và quan sát bản đồ sinh theo seed.

## Chạy dự án

Dùng Node.js 24.19 và npm 11 (môi trường đã kiểm tra). Từ thư mục gốc, chạy:

```sh
npm install
npm run dev
```

Mở địa chỉ Vite in trong terminal. Dùng `WASD` hoặc phím mũi tên để di chuyển camera, kéo chuột giữa để pan, cuộn chuột để thu phóng hướng con trỏ, nhấp trái để chọn ô và chuột phải hoặc `Esc` để bỏ chọn. Xem [hướng dẫn camera & điều khiển](docs/CAMERA_INPUT.md) và [hướng dẫn sinh bản đồ](docs/WORLD_GENERATION.md).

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
