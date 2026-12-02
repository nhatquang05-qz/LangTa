# LangTa — Quy cách Hoạt ảnh (Animation Specifications)

## 1. Tổng hợp toàn bộ Animation cần sản xuất

| Nhóm                                | Đối tượng                                                       | Số clip / trạng thái                    |      Số hướng |    Frame / clip |       Tổng frame ước tính |     FPS |
| ----------------------------------- | --------------------------------------------------------------- | --------------------------------------- | ------------: | --------------: | ------------------------: | ------: |
| **Dân làng** (`villagers`)          | 4 bộ trang phục chuẩn (`farmer`, `builder`, `artisan`, `elder`) | 4 (`idle`, `walk`, `work`, `carry`)     | 4 (`S/N/E/W`) | `2 / 6 / 4 / 4` | **64 clips** (256 frames) | 3–8 FPS |
| **Vật nuôi** (`animals`)            | 6 loài (`chicken`, `duck`, `pig`, `buffalo`, `cow`, `fish`)     | 2 (`idle`, `walk` / `swim`)             |     2 (`E/W`) |         `2 / 4` |  **24 clips** (72 frames) | 4–6 FPS |
| **Cây trồng** (`crops`)             | 7 loại (`paddy` 4 stages, 6 loại khác 3 stages)                 | Giai đoạn tăng trưởng tĩnh              |             1 |           `3–4` |       **22 stage frames** |    Tĩnh |
| **Hiệu ứng môi trường** (`effects`) | Gợn nước, khói bếp, bụi xây dựng, tia thu hoạch, đèn lồng hội   | 5 vòng lặp ngắn                         |             1 |             `4` |   **5 clips** (20 frames) | 6–8 FPS |
|                                     | **TỔNG CỘNG**                                                   | **93 animation clips + 22 crop stages** |               |                 |           **~370 frames** |         |

---

## 2. Quy chuẩn Bố cục Spritesheet & Texture Atlas

- **Padding bắt buộc:** Tối thiểu **`2px` transparent padding** quanh mỗi frame trong spritesheet/atlas để bộ lọc `LINEAR` không bị lem màu từ frame kế cận (texture bleeding) khi camera zoom ở mức lẻ (`1.1×`, `1.35×`).
- **Quy ước hàng/cột (Row/Column) khi dùng spritesheet đều:**
  - Hàng 0: `south` (nhìn về trước)
  - Hàng 1: `north` (quay lưng)
  - Hàng 2: `east` (đi sang phải)
  - Hàng 3: `west` (đi sang trái)
- **Định dạng khuyến nghị:** Phaser JSON Hash Atlas (`*.webp` + `*.json`), được nạp tự động qua `queueManifestAssets` trong `apps/client/src/assets/assetLoader.ts`.
