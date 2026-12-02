# LangTa — Quy cách Nhân vật Dân làng (Character Asset Specifications)

## 1. Kiểm kê Ngoại hình từ `packages/game-data/src/villagers.ts`

- **Dáng người (`bodyStyles`):** `standard`, `slender`, `sturdy` (3 dáng).
- **Tông da (`skinTones`):** `#f0cfa8`, `#e5be94`, `#d8ae80`, `#cca072` (4 tông da Việt Nam tự nhiên).
- **Kiểu tóc (`hairStyles`):** `bun` (búi tóc), `short`, `shoulder`, `tied` + 3 màu tóc (`#221d1b`, `#332924`, `#3f352f`).
- **Trang phục (`clothingStyles`):** `ao_nau` (áo nâu sồng), `ao_ba_ba` (áo bà ba), `ao_lao_dong` (áo lao động) với 6 bảng màu trầm ấm nông thôn.
- **Đội đầu (`headwear`):** `non_la` (nón lá), `khan_ran` (khăn rằn), `khan_doi_dau` (khăn đội đầu), `none`.
- **Phụ kiện (`accessories`):** `none`, `khan_ran_neck` (khăn rằn quàng cổ), `satchel` (túi vải đeo chéo).

---

## 2. Quy cách Spritesheet & Kích thước HD

- **Kích thước 1 frame nguồn:** **`256×384 px`** (tỷ lệ 2:3; ở `maxZoom = 3.0×`, nhân vật hiển thị `28×42 × 3 = 84×126 px`, đảm bảo độ nét supersampling > 3×).
- **Kích thước hiển thị logic (1× zoom):** `28×42 px` (~65% chiều cao mặt tường Nhà tranh `2×2`, tạo tỷ lệ ấm áp, dễ nhìn giống _Hay Day_ / _Township_).
- **Điểm neo (`origin`):** **`(0.5, 0.88)`** — đúng vị trí giữa hai bàn chân chạm đất.
- **Hướng nhìn (`VillagerFacing`):** 4 hướng chính: `south` (mặt trước 3/4), `north` (lưng 3/4), `east` (nghiêng phải), `west` (nghiêng trái — có thể mirror từ `east` nếu không cầm công cụ bất đối xứng).
- **Chân dung (`portraits`):** **`512×512 px`** PNG/WebP nền trong suốt hoặc vòng tròn ấm cho `VillagerInspector`.

---

## 3. Bộ Animation Key hiện hành & Mở rộng

| Nhóm trạng thái               | Animation Keys (`VillagerRenderer.ts`)                   |              Số frame đề xuất |   FPS | Trạng thái gameplay ánh xạ                    |
| ----------------------------- | -------------------------------------------------------- | ----------------------------: | ----: | --------------------------------------------- |
| **Đứng nghỉ**                 | `idle_south`, `idle_north`, `idle_east`, `idle_west`     |       2 frames (nhịp thở nhẹ) | 3 FPS | `IDLE`, `RESTING`                             |
| **Đi bộ**                     | `walk_south`, `walk_north`, `walk_east`, `walk_west`     |          6 frames (bước mượt) | 8 FPS | `MOVING`                                      |
| **Làm việc / Xây dựng**       | `work_south`, `work_north`, `work_east`, `work_west`     | 4 frames (đập búa / cuốc đất) | 6 FPS | `WORKING`, `BUILDING`, `GATHERING`, `FARMING` |
| **Mang vác hàng** _(mở rộng)_ | `carry_south`, `carry_north`, `carry_east`, `carry_west` |   4 frames (vác bao lúa / gỗ) | 7 FPS | `TRANSPORTING`                                |
