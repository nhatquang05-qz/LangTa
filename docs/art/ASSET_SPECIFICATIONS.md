# LangTa — Quy cách Tài nguyên Đồ họa HD (Asset Specifications)

Tài liệu này cung cấp đầy đủ thông số kỹ thuật để sản xuất bộ tài nguyên **2D HD Stylized (Non-Pixel Art)** bằng ChatGPT / công cụ tạo ảnh AI hoặc họa sĩ 2D, đảm bảo đưa thẳng vào `apps/client/src/assets/assetManifest.ts` mà không vỡ hình, lệch chân hay sai tỷ lệ.

---

## 1. Quy chuẩn chung cho mọi tài nguyên

- **Phong cách:** High-resolution Stylized 2D, hand-painted, tương đương _Hay Day_ / _Township_, lấy cảm hứng làng quê Việt Nam. **TUYỆT ĐỐI KHÔNG Pixel Art, không viền đen cứng, không nền trắng đục.**
- **Góc nhìn:** Top-down 3/4 view (~40°).
- **Ánh sáng:** Nhất quán từ trên-trái xuống dưới-phải; không vẽ nguồn sáng ngược.
- **Định dạng lưu trữ:**
  - Ưu tiên **WebP (lossless hoặc quality ≥ 90, có kênh Alpha)** cho production web để giảm 60–75% dung lượng tải.
  - Hỗ trợ **PNG 32-bit (RGBA, nền trong suốt)** cho ảnh gốc và icon.
  - Hỗ trợ **Texture Atlas (JSON Hash + WebP/PNG)** cho spritesheet dân làng, vật nuôi, cây trồng nhiều khung hình.
- **Texture Filtering:** Luôn dùng **`LINEAR`** (`Phaser.Textures.FilterMode.LINEAR`); không dùng `NEAREST`.
- **Tách biệt Logic vs Texture:** Ô logic trên bản đồ là `32×32` world units, nhưng sprite HD luôn được render ở độ phân giải cao và thu nhỏ mượt theo tỷ lệ camera zoom.

---

## 2. Bảng kích thước chuẩn theo từng loại tài nguyên

| Hạng mục                                      | Kích thước ảnh nguồn tham khảo (px) | Định dạng đề xuất        | Điểm neo (`originX, originY`) | Ghi chú tỷ lệ & bộ nhớ                                                                 |
| --------------------------------------------- | ----------------------------------- | ------------------------ | ----------------------------- | -------------------------------------------------------------------------------------- |
| **Địa hình (Terrain seamless tiles)**         | `128×128` hoặc `256×256`            | WebP / PNG               | `0, 0`                        | Phải lát liền mạch 4 cạnh (seamless tileable), không có viền khung                     |
| **Khung hình Dân làng (Villager frames)**     | `128×192` hoặc `256×384`            | Texture Atlas (WebP/PNG) | `0.5, 0.88`                   | Chân nhân vật chạm đúng mốc 88% chiều cao khung; 4 hướng (N/S/E/W) × Idle/Walk/Work    |
| **Chân dung Nhân vật (Character portraits)**  | `512×512`                           | WebP / PNG               | `0.5, 0.5`                    | Bố cục bán thân rõ nét, nền ấm nhẹ hoặc trong suốt cho Inspector                       |
| **Cây cối & Bụi tre (Trees & Foliage)**       | `256×512` đến `512×768`             | WebP / PNG               | `0.5, 0.88`                   | Tán cây vươn cao tự nhiên, gốc cây nằm đúng tâm dưới (`0.5, 0.88`) để depth-sort chuẩn |
| **Công trình nhỏ (`1×1` – `2×2` tiles)**      | `512×512`                           | WebP / PNG               | `0.5, 0.85`                   | VD: Nhà tranh, giếng nước, chuồng gà, kho nhỏ, chòi câu                                |
| **Công trình lớn (`3×3` – `4×4` tiles)**      | `1024×1024`                         | WebP / PNG               | `0.5, 0.85`                   | VD: Nhà gỗ 3 gian, lò gạch, xưởng gốm, chợ quê, cối xay lúa                            |
| **Công trình đặc biệt / Kỳ quan (Landmarks)** | Tối đa `2048×2048`                  | WebP / PNG               | `0.5, 0.85`                   | VD: Đình làng cổ, chùa làng, cổng làng tam quan đại cảnh                               |
| **Cây trồng theo giai đoạn (Crops)**          | `256×256`                           | Texture Atlas / WebP     | `0.5, 0.82`                   | 4–5 trạng thái: Gieo hạt → Mạ non → Trổ đòng → Chín vàng → Thu hoạch                   |
| **Vật nuôi (Animals)**                        | `256×256`                           | Texture Atlas / WebP     | `0.5, 0.82`                   | Gà, vịt, trâu, cá trong ao; bóng đổ mềm dưới chân                                      |
| **Biểu tượng vật phẩm (Item icons)**          | `128×128`                           | PNG / WebP               | `0.5, 0.5`                    | Dễ đọc rõ ngay cả khi thu nhỏ xuống `24×24px` trên HUD                                 |

_Lưu ý: Các kích thước trên là kích thước tham khảo cho ảnh nguồn độ phân giải cao. Khi đóng gói Texture Atlas, giữ kích thước mỗi trang atlas tối đa `2048×2048` hoặc `4096×4096` để đảm bảo tương thích WebGL trên mọi thiết bị và kiểm soát ngân sách VRAM._

---

## 3. Quy ước đặt tên & Cấu trúc thư mục

Đặt toàn bộ tài nguyên đã sản xuất trong `apps/client/public/assets/`:

```text
apps/client/public/assets/
├── terrain/        # terrain_grass_hd.webp, terrain_fertile_hd.webp, ...
├── trees/          # tree_banyan_hd.webp, tree_bamboo_hd.webp, ...
├── buildings/      # bld_straw_house_hd.webp, bld_communal_house_hd.webp, ...
├── villagers/      # villagers_atlas.webp + villagers_atlas.json
├── portraits/      # portrait_farmer_f_01.webp, ...
├── crops/          # crops_paddy_atlas.webp + crops_paddy_atlas.json
├── animals/        # animals_rural_atlas.webp + animals_rural_atlas.json
└── icons/          # icon_wood_128.png, icon_rice_128.png, ...
```

---

## 4. Mẫu Prompt chuẩn để tạo ảnh bằng ChatGPT (DALL·E / GPT Image)

### Mẫu 1 — Công trình Việt Nam (`512×512` hoặc `1024×1024`)

> _"High-resolution stylized 2D game asset of a traditional Vietnamese [straw house / wooden communal house / brick kiln], hand-painted illustration style similar to Hay Day and Township, crisp details, top-down 3/4 isometric-like game view (~40 degree angle), warm natural sunlight from top-left, soft ground shadow underneath, lush warm rural Vietnamese colors, NO pixel art, NO harsh black outlines, isolated on a pure transparent background."_

### Mẫu 2 — Cây cối (`256×512`)

> _"High-resolution stylized 2D game sprite of a traditional Vietnamese [banyan tree / bamboo cluster / banana tree], hand-painted lush foliage, Hay Day / Township art quality, top-down 3/4 view, soft warm sunlight from top-left, delicate soft shadow at the base, NO pixel art, isolated on a pure transparent background."_

### Mẫu 3 — Dân làng / Chân dung (`256×384` / `512×512`)

> _"High-resolution stylized 2D game character [full-body sprite / bust portrait] of a friendly Vietnamese villager wearing traditional ao ba ba and conical hat (non la), hand-painted cozy style like Hay Day and Township, warm natural lighting from top-left, clean soft shading, NO pixel art, isolated on a pure transparent background."_

### Mẫu 4 — Nền địa hình liền mạch (`256×256`)

> _"Seamless tileable 2D hand-painted game ground texture of [lush Vietnamese meadow grass with tiny wildflowers / fertile alluvial soil / warm rural dirt path], stylized painterly texture like Hay Day and Township, top-down view, soft organic brushwork, NO grid lines, NO borders, NO pixel art."_
