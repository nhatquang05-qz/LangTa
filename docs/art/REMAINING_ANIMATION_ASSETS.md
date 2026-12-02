# LangTa — Danh sách Asset Hoạt ảnh & Công trình Còn Thiếu (Remaining Assets)

Danh sách chính xác các tài nguyên cần sản xuất bằng ChatGPT (cùng chuẩn sắc nét như 8 sheet `idle/walk/carry/build/chop/mine/dig/plant` hiện tại — **KHÔNG cắt phóng to từ overview**).

---

## 1. 10 Villager Animation Sheets cần sản xuất lại ở độ phân giải HD thật (`1024×1536`, `256×384`/frame, 4×4)

### Ưu tiên Cao (Nông nghiệp, Thủy sản & Chăn nuôi)

1. **`villager_farmer_water_sheet.webp`** (`WATER`) — Đủ 4 hướng S/W/E/N, cầm bình tưới nghiêng, không cắt mép East.
2. **`villager_farmer_harvest_sheet.webp`** (`HARVEST`) — Đủ 4 hướng, cúi gặt bằng liềm rồi ôm bó lúa, không đổi công cụ bất nhất.
3. **`villager_farmer_fish_sheet.webp`** (`FISH`) — Đủ 4 hướng cầm cần câu tre thả/kéo cần.
4. **`villager_farmer_feed_sheet.webp`** (`FEED`) — Đủ 4 hướng rải thóc/cám (**KHÔNG vẽ gà/vịt dính trong frame**).

### Ưu tiên Trung bình (Sản xuất & Đời sống)

5. **`villager_farmer_cook_sheet.webp`** (`COOK`) — Đủ 4 hướng cầm muôi khuấy/nấu (**KHÔNG vẽ bếp/nồi lớn dính vào frame**, không cắt chóp nón hàng North).
6. **`villager_farmer_eat_sheet.webp`** (`EAT`) — Đủ 4 hướng cầm bát cơm & đũa, không cắt chóp nón hàng North.
7. **`villager_farmer_drink_sheet.webp`** (`DRINK`) — Đủ 4 hướng nâng bát nước chè, không cắt chóp nón hàng North.
8. **`villager_farmer_rest_sheet.webp`** (`REST`) — Đủ 4 hướng ngồi nghỉ thư giãn, khác biệt rõ giữa 4 hướng.
9. **`villager_farmer_sleep_sheet.webp`** (`SLEEP`) — Dáng nằm nghỉ trên chiếu cói (hoặc chỉ cần 1–2 hướng rõ nét nếu dùng ngoài trời/sân).
10. **`villager_farmer_celebrate_sheet.webp`** (`CELEBRATE`) — Đủ 4 hướng giơ tay vẫy ăn mừng lễ hội, hàng West/East quay đúng hướng ngang, không cắt chóp nón.

---

## 2. Mở rộng Đa dạng Dân làng & Cargo Variants (Tùy chọn sau khi đủ 18 actions)

- Bộ trang phục nữ (áo bà ba / áo tứ thân) & thợ xây / nghệ nhân.
- Cargo variants cho `CARRY`: gỗ, đá, tre, bao gạo, giỏ rau, thùng nước, gạch, cá.

## 3. Construction Stages Sheets còn thiếu (`1024×1024`, `512×512`/frame, 2×2)

- `building_storehouse_construction_sheet.webp` (ưu tiên cao nhất)
- `building_well_construction_sheet.webp` + `building_well.webp`
- `building_rice_field_construction_sheet.webp` + `building_rice_field.webp`
- `building_tile_house_construction_sheet.webp` + `building_tile_house.webp`

## 4. Vật thể nền nhỏ nên nâng cấp sớm

- `nature_pebble.webp` (`256×256` RGBA) và `nature_boulder.webp` (`256×256` RGBA) để thay thế đá xám thủ tục.
