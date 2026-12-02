# Làng Ta

Game web 2D về xây dựng làng, quản lý tài nguyên và đời sống làng nghề Việt Nam. Phase 3.3 bổ sung Job & Task System, Job Scheduler tự động phân công dân làng thật đến công trường thi công, thay thế hoàn toàn nhân công mô phỏng tạm thời, cộng kinh nghiệm kỹ năng xây dựng và bảng quản lý công việc/nhân lực.

## Chạy dự án

Dùng Node.js 24.19 và npm 11 (môi trường đã kiểm tra). Từ thư mục gốc, chạy:

```sh
npm install
npm run dev
```

Mở địa chỉ Vite in trong terminal. Dùng `WASD`/mũi tên để di chuyển camera, kéo chuột giữa để pan, cuộn chuột để zoom, nhấn `B` mở Build Menu, `R` xoay công trình, `X` phá dỡ công trình đã hoàn thành, nhấp vào dân làng hoặc nút `Dân làng` để xem hồ sơ, đổi nghề, gán nhà ở, nhấp vào công trường để phân bổ nhân công mô phỏng tạm thời và điều chỉnh tốc độ `1×–10×`. Xem [hệ thống công việc](docs/JOB_SYSTEM.md), [hệ thống nhiệm vụ](docs/TASK_SYSTEM.md), [quản lý nhân lực](docs/WORKFORCE_MANAGEMENT.md), [hệ thống tìm đường](docs/PATHFINDING_SYSTEM.md), [di chuyển NPC](docs/NPC_MOVEMENT.md), [hệ thống dân làng](docs/VILLAGER_SYSTEM.md), [hệ thống thi công](docs/CONSTRUCTION_SYSTEM.md), [hệ thống công trình](docs/BUILDING_SYSTEM.md), [camera & điều khiển](docs/CAMERA_INPUT.md) và [sinh bản đồ](docs/WORLD_GENERATION.md).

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
