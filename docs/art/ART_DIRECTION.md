# LangTa — Định hướng Nghệ thuật 2D HD (Art Direction)

## 1. Tuyên bố định hướng đồ họa

**LangTa KHÔNG đi theo phong cách Pixel Art.**

Mục tiêu hình ảnh của LangTa là **High-Resolution Stylized 2D (2D HD vẽ tay mượt mà, sắc nét, giàu chi tiết)**, hướng tới chất lượng thẩm mỹ tương đương các tựa game quản lý làng/nông trại hiện đại như _Hay Day_, _Township_ nhưng mang trọn vẹn bản sắc cảnh quan, kiến trúc và đời sống làng quê Việt Nam.

---

## 2. Các trụ cột thẩm mỹ cốt lõi

1. **High-Resolution Stylized 2D & Hand-painted Environment:**
   - Nét vẽ mềm mại, mảng màu chuyển sắc êm (painterly shading), bề mặt vật liệu rõ chất liệu (tranh rạ, ngói đất nung, tre nứa, gỗ lim, bùn phù sa, nước sông phản sáng).
   - Không hiển thị pixel thô, không viền đen cứng dạng pixel, không dùng lọc `nearest-neighbor` cho tài nguyên HD.
2. **Góc nhìn Top-down 3/4 View nhất quán:**
   - Mọi công trình, cây cối, dân làng và vật nuôi đều tuân theo góc nhìn 3/4 từ trên nhìn xuống (~35°–45°), giúp nhìn rõ cả mái nhà, mặt tiền, sân vườn và chiều sâu không gian.
3. **Ánh sáng tự nhiên & Bóng đổ mềm (Natural Lighting & Soft Shadows):**
   - Nguồn sáng chính thống nhất từ **trên-trái xuống dưới-phải** (góc mặt trời ấm áp buổi sớm/chiều).
   - Mọi vật thể (nhà, cây, đá, dân làng) đều có bóng đổ elip mềm bán trong suốt màu xanh rêu/nâu lạnh (`rgba(24, 42, 28, 0.25–0.35)`), KHÔNG dùng bóng đen tuyền sắc cạnh.
4. **Địa hình liền mạch (Seamless Terrain):**
   - Ẩn hoàn toàn lưới ô đất logic trong chế độ chơi bình thường (chỉ hiện lưới mờ khi vào chế độ Xây dựng hoặc Developer Mode).
   - Cỏ, đất màu mỡ, bờ sông cong, lối mòn và rừng tre chuyển tiếp mềm mại, có cỏ dại, hoa nhỏ, sỏi đá và gợn sóng nước để xóa cảm giác "ô vuông bàn cờ".
5. **Kiến trúc & Trang phục Việt Nam giàu chi tiết:**
   - **Kiến trúc:** Nhà tranh vách đất, nhà gỗ 3 gian mái ngói mũi hài, đình làng cong đao, giếng nước sân đình, lò gạch đất nung, cầu tre, cối xay lúa, kho thóc.
   - **Nhân vật:** Áo bà ba, áo tứ thân, khăn đóng/khăn rằn, nón lá; chuyển động mượt mà với dáng đi tự nhiên và biểu cảm gần gũi.

---

## 3. Bảng màu chủ đạo (Vietnamese Countryside Palette)

| Nhóm                  | Màu đại diện                                                            | Vai trò                                                 |
| --------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------- |
| Đồng cỏ & Lúa non     | `#8eb35c`, `#7e9f4e`, `#9bc472`                                         | Nền chủ đạo dịu mắt, tươi sáng                          |
| Rừng tre & Cây cổ thụ | `#5c8446`, `#477e4b`, `#2f5f3e`                                         | Tạo tương phản chiều sâu và bóng mát                    |
| Sông & Ao làng        | `#6eb8ad`, `#3f868d`, `#e8faf4`                                         | Nước phù sa pha ngọc dịu, gợn sáng nhẹ                  |
| Đất đường & Bờ cát    | `#c5ab76`, `#e2cc99`, `#c1855c`                                         | Lối đi, bờ sông, mỏ đất sét ấm áp                       |
| Ngói đỏ & Gỗ mộc      | `#b85a3a`, `#7c5638`, `#e6cfa3`                                         | Điểm nhấn kiến trúc làng Việt                           |
| Giao diện HUD         | Kem giấy dó (`rgba(255, 250, 238, 0.92)`), chữ xanh rêu đậm (`#1c3224`) | Nhẹ nhàng, nổi bật trên nền cảnh quan mà không gây chói |

---

## 4. Cấu hình kỹ thuật Renderer hiện hành

- Engine: **Phaser 3** (`Phaser.AUTO` WebGL/Canvas) kết hợp React HUD.
- `pixelArt: false`, `antialias: true`, `antialiasGL: true`, `roundPixels: false`.
- Bộ lọc texture mặc định: **`Phaser.Textures.FilterMode.LINEAR`** (kèm `LINEAR_MIPMAP_LINEAR` trên WebGL).
- Tách biệt hoàn toàn **kích thước ô logic (`32px` world unit)** với **độ phân giải texture HD** (chunk vẽ ở `64px/tile` supersampling 2×; tài nguyên PNG/WebP từ `128px` đến `2048px` scale xuống mượt mà bằng bộ lọc tuyến tính).
