# LangTa — Tài liệu Cải thiện Trải nghiệm Chơi game (Gameplay Experience Overhaul)

## 1. Tổng quan

Đợt cải thiện **Gameplay Experience Overhaul** tập trung nâng cấp cảm giác chơi thực tế trên nền tảng Simulation Core và gameplay đã hoàn thiện đến Beta (`v0.1.0-beta.1`), bao gồm 5 nhóm công việc liên tục:

1. **Fullscreen Gameplay & HUD Redesign:** Đưa canvas Phaser chiếm trọn `100vw × 100vh` viewport không thanh cuộn, hỗ trợ Fullscreen API thực sự, bố trí HUD dạng nổi phân bổ quanh viền màn hình với tối đa 1 drawer quản lý mở cùng lúc.
2. **Direct NPC Interaction:** Cho phép click trực tiếp dân làng để chọn và click ô đất trống hợp lệ để ra lệnh di chuyển A* tức thì, có vòng đánh dấu ô đích và cơ chế bảo toàn hàng hóa khi NPC đang vận chuyển (`TRANSPORTING`).
3. **Camera Movement & Zoom Overhaul:** Bổ sung kéo chuột trái (`left-mouse drag`) song song kéo chuột giữa và `WASD`/phím mũi tên, áp dụng ngưỡng kéo `6px` để không kích hoạt chọn nhầm/đặt nhầm công trình, zoom con lăn bám theo vị trí con trỏ và hiển thị `%` trực tiếp trên HUD.
4. **Large World & High-Resolution 2D Non-Pixel-Art Foundation:** Nâng giới hạn bản đồ mô phỏng lên `256×256` với mặc định `128×128`, chuyển cấu hình Phaser sang đồ họa 2D minh họa sắc nét (`pixelArt: false`, `antialias: true`, `roundPixels: false`), ẩn lưới mặc định và nâng cấp `AssetManifest` cho bộ tài nguyên độ phân giải cao.
5. **Fixed Game Time & Fair Waiting System:** Khóa tốc độ gameplay cố định ở `1×`, gỡ bỏ hoàn toàn nút và phím tắt tua nhanh `2×`/`5×`/`10×`, đồng thời tự động chuẩn hóa file lưu cũ có `gameSpeed !== 1` về `1×` khi tải lại.

---

## 2. Những thay đổi kiến trúc chính

| Hạng mục          | Trước Overhaul                             | Sau Overhaul                                                                                                                            |
| ----------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Bố cục viewport   | Canvas trong khung trang có header/sidebar | Fullscreen `100vw × 100vh`, `overflow: hidden`, hỗ trợ Fullscreen API                                                                   |
| Phân bổ HUD       | Nhiều panel xếp dọc dễ che tầm nhìn        | HUD nổi theo viền (Top-Left, Top-Center, Top-Right, Left/Right Rails, Contextual Bottom-Left, Minimap Bottom-Right), tối đa 1 drawer mở |
| Công cụ Dev       | Hiện trên giao diện chính                  | Ẩn hoàn toàn mặc định; chỉ hiện khi bật Developer Mode trong Menu chính                                                                 |
| Điều khiển NPC    | Chọn NPC rồi bấm nút "Di chuyển tới"       | Click chọn NPC → Click thẳng ô đất hợp lệ để di chuyển A* + vòng tròn đích                                                              |
| Kéo camera        | Chỉ chuột giữa + WASD                      | Kéo chuột trái + chuột giữa + WASD/mũi tên (ngưỡng kéo `6px` chống click nhầm)                                                          |
| Bản đồ mặc định   | `64×64`                                    | `128×128` (Simulation hỗ trợ từ `32×32` đến `256×256`)                                                                                  |
| Định hướng đồ họa | Pixel Art (`pixelArt: true`, lưới hiện)    | 2D Illustrated / Hand-painted sắc nét (`pixelArt: false`, `antialias: true`, lưới ẩn mặc định)                                          |
| Tốc độ thời gian  | Cho phép `1×`, `2×`, `5×`, `10×`           | Cố định `1×` công bằng; chuẩn hóa save cũ về `1×`                                                                                       |

---

## 3. Bảo toàn hệ thống hiện có

- Simulation Core (`packages/simulation`) vẫn hoàn toàn độc lập với React, Phaser, DOM và thời gian hệ thống.
- Toàn bộ 83 bài test cũ + 2 bài test mới (85/85 test) đều vượt qua không phá vỡ các tính năng từ Phase 0.1 đến Phase 11.8.
- Các tài liệu chuyên sâu:
  - [CAMERA_CONTROLS.md](./CAMERA_CONTROLS.md)
  - [HUD_LAYOUT.md](./HUD_LAYOUT.md)
  - [WORLD_SCALABILITY.md](./WORLD_SCALABILITY.md)
  - [FIXED_TIME_POLICY.md](./FIXED_TIME_POLICY.md)
  - [ART_DIRECTION.md](./art/ART_DIRECTION.md)
  - [ASSET_SPECIFICATIONS.md](./art/ASSET_SPECIFICATIONS.md)
