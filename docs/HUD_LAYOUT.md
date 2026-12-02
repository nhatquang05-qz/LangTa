# LangTa — Thiết kế Bố cục HUD Toàn Màn Hình (HUD Layout)

## 1. Nguyên tắc thiết kế

- **Canvas là trung tâm:** Bản đồ game chiếm trọn `100vw × 100vh`, không có header website, không có footer, không có thanh cuộn trang.
- **Lớp HUD nổi (`pointer-events: none`):** Vùng trống của lớp HUD xuyên chuột thẳng xuống canvas Phaser; chỉ các cụm thẻ/nút tương tác bật `pointer-events: auto`.
- **Phân bổ gọn theo 4 cạnh màn hình:** Tối đa hóa diện tích nhìn thấy làng quê ở giữa màn hình.
- **Tối đa 1 bảng quản lý (Single Active Drawer):** Mọi bảng quản lý đều đóng mặc định khi vào game; mở bảng mới tự động đóng bảng trước; nhấn `Esc` để đóng nhanh.
- **Ẩn công cụ phát triển:** Các nút bật lưới (`Lưới`), vùng khởi đầu (`Vùng đầu`), `Nav`, `Paths` và tạo lại seed chỉ hiển thị khi người dùng chủ động bật **Developer Mode** trong Menu chính.

---

## 2. Sơ đồ phân vùng HUD

```text
+-------------------------------------------------------------------------+
| [Góc trên trái]           [Giữa trên]              [Góc trên phải]      |
| Tên làng · Cấp · EXP      7 tài nguyên cốt lõi     Ngày · Giờ · Mùa     |
| Dân số · Hạnh phúc        (Gỗ, Đá, Tre, Gạo,       Thời tiết · Lưu      |
|                           Nước, Thức ăn, Xu)       [Fullscreen] [Menu]  |
+-------------------------------------------------------------------------+
| [Thanh trái]                                              [Thanh phải]  |
| 🏗️ Xây                                                      📖 Sổ tay   |
| 👥 Dân                                                      🤝 Chợ      |
| ⚒️ Việc              === BẢN ĐỒ GAME TOÀN MÀN HÌNH ===      🏮 Văn hóa  |
| 📦 Kho                  (Drawer nổi chỉ hiện khi mở)        🏠 Đời sống |
| 🌾 Kinh tế                                                  💾 Lưu      |
| 📈 Phát triển                                                           |
| 🪓 Phá dỡ                                                               |
+-------------------------------------------------------------------------+
| [Góc dưới trái]                                         [Góc dưới phải] |
| Contextual Inspector                                    [− 100% + ⌖]    |
| (Chỉ hiện khi chọn NPC, công trình hoặc ô đất)          [Ẩn/Hiện bản đồ]|
|                                                         Minimap thu gọn |
+-------------------------------------------------------------------------+
```

---

## 3. Chi tiết từng cụm HUD

1. **Top-Left (`hud-top-left`):** Hiển thị tên làng (`Làng Sông Hồng`), cấp độ làng, EXP, tỷ lệ dân số/sức chứa nhà ở và chỉ số hạnh phúc trung bình.
2. **Top-Center (`hud-top-center`):** 7 viên tài nguyên gọn nhẹ (`Gỗ`, `Đá`, `Tre`, `Gạo`, `Nước`, `Thức ăn`, `Xu`). Click vào bất kỳ viên nào sẽ mở nhanh bảng **Kho chứa & Tài nguyên**.
3. **Top-Right (`hud-top-right`):**
   - Đồng hồ thời gian cố định `1×` (Ngày/Tháng/Năm, giờ trong ngày, mùa, biểu tượng thời tiết và nhiệt độ).
   - **Không có nút tua nhanh `2×`/`5×`/`10×`.**
   - Trạng thái lưu game (Cục bộ / Cloud), nút **Toàn màn hình (`⛶`)** sử dụng `document.documentElement.requestFullscreen()` / `document.exitFullscreen()`, và nút **Menu chính**.
4. **Left Rail (`hud-rail-left`):** 7 nút biểu tượng cho nhóm xây dựng & vận hành (`Xây`, `Dân`, `Việc`, `Kho`, `Kinh tế`, `Phát triển`, `Phá dỡ`).
5. **Right Rail (`hud-rail-right`):** 5 nút biểu tượng cho nhóm đời sống & tiện ích (`Sổ tay`, `Chợ`, `Văn hóa`, `Đời sống`, `Lưu`).
6. **Contextual Inspector (`hud-bottom-left`):** Ẩn mặc định; chỉ xuất hiện khi người chơi chọn một dân làng, công trình hoặc ô đất, kèm nút thu gọn/mở rộng.
7. **Minimap & Zoom Dock (`hud-bottom-right`):** Thanh điều khiển `−`, chỉ số zoom (`100%`), `+`, `⌖` (về trung tâm làng), nút ẩn/hiện Minimap và bản đồ thu nhỏ tương tác.
