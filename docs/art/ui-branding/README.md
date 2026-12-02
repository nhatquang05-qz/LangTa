# LangTa UI & Branding kit

Giải nén tại thư mục gốc LangTa. Không ghi đè App.css hoặc renderer.

- `apps/client/public/assets/ui/langta/`: logo, biểu tượng thương hiệu, icon SVG gốc có thể chỉnh sửa.
- `ui-manifest.json`: mapping asset; tích hợp vào registry hiện có.
- `langta-ui-tokens.css`: CSS tham chiếu; chọn lọc và tích hợp vào design system hiện tại.
- `preview.html`: preview tĩnh mở trực tiếp trong trình duyệt; nút và số liệu chỉ minh họa, không phải giao diện gameplay hoạt động.

Màu chủ đạo xanh rừng, giấy kem, vàng lúa. Icon tối ưu ở 24–32px, nền trong suốt; ưu tiên nền giấy để đọc nét màu tối. Logo sử dụng font hệ thống, không kèm font.

Các vector nguyên bản được tạo cho kit này, không tải hình ảnh/font từ nguồn bên ngoài.

Phải tích hợp icon, HUD, menu bằng React và kết nối với simulation thật. Không sử dụng preview.html làm game UI.
