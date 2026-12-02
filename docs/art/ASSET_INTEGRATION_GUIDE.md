# LangTa — Hướng dẫn Tích hợp Tài nguyên HD (Asset Integration Guide)

## 1. Cấu trúc thư mục tách biệt Source gốc và Runtime tối ưu

```text
art_sources/                        # (Tùy chọn) Lưu ảnh gốc độ phân giải cao từ ChatGPT (không bị ghi đè)
apps/client/public/assets/          # Thư mục runtime mà Phaser PreloadScene & Asset Showcase đọc trực tiếp
├── terrain/                        # terrain_grass.webp, terrain_dirt.webp, ...
├── trees/                          # nature_timber_tree.webp, nature_bamboo_clump.webp, ...
├── buildings/                      # building_straw_house.webp, building_storehouse.webp, ...
├── villagers/                      # villager_farmer_base_sheet.webp (+ .json atlas)
├── portraits/                      # portrait_villager_female_01.webp, ...
├── crops/                          # crop_paddy_stages.webp, ...
├── animals/                        # animal_chicken_sheet.webp, ...
├── icons/
│   ├── resources/                  # icon_res_wood.png, icon_res_rice.png, ...
│   ├── occupations/                # icon_occ_farmer.png, ...
│   ├── technologies/               # icon_tech_irrigation.png, ...
│   ├── achievements/               # icon_ach_first_building.png, ...
│   └── weather/                    # icon_weather_sunny.png, ...
├── ui/                             # ui_logo_langta.png, ui_main_menu_bg.webp
└── effects/                        # fx_soft_shadow_ellipse.webp, ...
```

---

## 2. Quy trình 5 bước đưa ảnh mới vào game

1. **Tạo ảnh bằng ChatGPT:** Mở [FIRST_VISUAL_TEST_PACK.md](./FIRST_VISUAL_TEST_PACK.md) hoặc [ASSET_SPECIFICATIONS.md](./ASSET_SPECIFICATIONS.md), gửi kèm [ART_DIRECTION.md](./ART_DIRECTION.md) và prompt chuẩn cho ChatGPT.
2. **Tách nền & giữ bản gốc:**
   - Lưu ảnh gốc vào `art_sources/` (không bao giờ ghi đè ảnh gốc).
   - Xuất bản runtime sang **WebP (có Alpha, quality ≥ 90)** hoặc **PNG 32-bit (RGBA)** đúng kích thước & tên file quy định trong [ASSET_CATALOG.json](./ASSET_CATALOG.json), đặt vào `apps/client/public/assets/...`.
3. **Chạy kiểm định tự động:**
   ```bash
   npm run assets:validate
   ```
   Script `scripts/validate-assets.mjs` tự kiểm tra tên file, kích thước pixel thực tế từ header PNG/WebP, kênh trong suốt Alpha và ngân sách bộ nhớ texture.
4. **Kiểm tra tỷ lệ bằng Asset Showcase (Dev Only):**
   - Mở game tại `http://localhost:5173/?showcase=1` (hoặc bật **Developer Mode** trong Menu chính → bấm nút **Showcase**).
   - Kiểm tra ảnh mới trên nền trong suốt/cỏ/tối, bật overlay **Footprint (Xanh)**, **Origin (Cam)**, **Depth Anchor (Đỏ)** và xem cạnh Nhà tranh + Nông dân + Cây gỗ ở tab **So sánh tỷ lệ**.
5. **Bật nạp trong Manifest (`apps/client/src/assets/assetManifest.ts`):**
   - Cập nhật `path: '/assets/...'` và `status: 'procedural_ready'` (hoặc `'hd_ready'`). `PreloadScene.ts` sẽ tự động tải qua `queueManifestAssets` với bộ lọc **`LINEAR`** và tự fallback về đồ họa thủ tục nếu file thiếu mà không làm crash game.
