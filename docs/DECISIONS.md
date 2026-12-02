# Quyết định kỹ thuật

- **Một npm lockfile.** Các workspace được liên kết cục bộ để client và test dùng cùng hợp đồng dữ liệu.
- **Simulation là hàm thuần.** Bên gọi quyết định thời điểm và cấu hình tick. Node.js có thể chạy test mà không cần trình duyệt.
- **Kiểm tra kiểu riêng cho package.** Giới hạn thư viện chuẩn ở ES2023 và tắt tự nạp kiểu môi trường để phát hiện phụ thuộc DOM ngoài ý muốn.
- **Zustand lưu trạng thái hiển thị.** React gửi lựa chọn lưới và nhận trạng thái scene qua cùng một store.
- **Canvas 2D và đồ họa tạo tại chỗ.** Bản minh họa dùng kích thước logic cố định và Scale.FIT. Số đo, màu sắc trong bản vẽ chỉ phục vụ rendering.
- **Hủy game theo frame của Phaser.** Chờ sự kiện destroy trước khi cấp lượt tạo game tiếp theo để remount an toàn.
