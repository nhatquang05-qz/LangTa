# LangTa — Bộ Kiểm thử Hình ảnh Đầu tiên (First Visual Test Pack)

Đây là **9 tài nguyên cốt lõi đầu tiên** để bạn tạo thử bằng ChatGPT và kiểm định chất lượng Art Direction (**High-Resolution Stylized 2D, giống Hay Day / Township, bản sắc Việt Nam, KHÔNG Pixel Art**) trước khi sản xuất hàng loạt toàn bộ 203 tài nguyên.

---

## 1. Danh sách 9 Asset trong First Visual Test Pack

|   # | Asset ID                       | Tên tiếng Việt                   | Kích thước nguồn (px)            | Đường dẫn lưu file                                                    | Yêu cầu nền                 |
| --: | ------------------------------ | -------------------------------- | -------------------------------- | --------------------------------------------------------------------- | --------------------------- |
|   1 | `terrain_grass`                | Nền cỏ đồng bằng                 | `256×256`                        | `apps/client/public/assets/terrain/terrain_grass.webp`                | Liền mạch 4 cạnh (seamless) |
|   2 | `terrain_dirt`                 | Nền đất nện / đường làng         | `256×256`                        | `apps/client/public/assets/terrain/terrain_dirt.webp`                 | Liền mạch 4 cạnh (seamless) |
|   3 | `terrain_shallow_water`        | Nền nước sông                    | `256×256`                        | `apps/client/public/assets/terrain/terrain_shallow_water.webp`        | Liền mạch 4 cạnh (seamless) |
|   4 | `terrain_riverbank_transition` | Chuyển tiếp bờ sông              | `256×256`                        | `apps/client/public/assets/terrain/terrain_riverbank_transition.webp` | Nền trong suốt (RGBA)       |
|   5 | `nature_timber_tree`           | Cây thân gỗ Việt Nam             | `512×768`                        | `apps/client/public/assets/trees/nature_timber_tree.webp`             | Nền trong suốt (RGBA)       |
|   6 | `nature_bamboo_clump`          | Bụi tre làng                     | `512×768`                        | `apps/client/public/assets/trees/nature_bamboo_clump.webp`            | Nền trong suốt (RGBA)       |
|   7 | `building_straw_house`         | Nhà tranh khởi đầu (`2×2`)       | `512×512`                        | `apps/client/public/assets/buildings/building_straw_house.webp`       | Nền trong suốt (RGBA)       |
|   8 | `building_storehouse`          | Kho vật liệu khởi đầu (`2×2`)    | `512×512`                        | `apps/client/public/assets/buildings/building_storehouse.webp`        | Nền trong suốt (RGBA)       |
|   9 | `villager_farmer_base`         | Nông dân mẫu (áo bà ba + nón lá) | `256×384` _(1 frame thử nghiệm)_ | `apps/client/public/assets/villagers/villager_farmer_base_sheet.webp` | Nền trong suốt (RGBA)       |

---

## 2. Những file cần gửi cho ChatGPT trước khi tạo ảnh

Để ChatGPT giữ đồng nhất góc nhìn, ánh sáng và bảng màu xuyên suốt cả 9 ảnh, hãy đính kèm 2 tài liệu này vào đầu cuộc trò chuyện ChatGPT:

1. `docs/art/ART_DIRECTION.md`
2. `docs/art/FIRST_VISUAL_TEST_PACK.md` _(file này)_

---

## 3. Tiêu chí nghiệm thu First Visual Test Pack

Sau khi đưa đủ 9 file vào `apps/client/public/assets/`, chạy `npm run assets:validate` và mở `http://localhost:5173/?showcase=1`:

- [ ] Không có viền trắng đục, không có răng cưa pixel thô.
- [ ] Góc nhìn 3/4 (~40°) và hướng ánh sáng (trên-trái → dưới-phải) đồng nhất giữa Nhà tranh, Kho, Cây gỗ, Bụi tre và Nông dân.
- [ ] Tỷ lệ ở tab **So sánh tỷ lệ**: Nông dân cao khoảng 60–65% chiều cao tường Nhà tranh; Cây gỗ cao hơn mái Nhà tranh ~1.25×.
- [ ] Khi phóng to đến `300%` (Max Zoom), hình ảnh vẫn sắc nét mượt mà, không vỡ hạt.
