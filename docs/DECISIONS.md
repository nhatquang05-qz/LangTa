# Quyết định kỹ thuật

## Phase 0.2

- **ID theo từng danh mục.** Mỗi liên kết chỉ rõ danh mục đích. Kho vật lý và sổ cái là hai chế độ lưu trữ trong định nghĩa tài nguyên.
- **MVP đến cấp 5.** Tier cho phép lọc nội dung trước khi áp dụng các điều kiện cấp làng và công nghệ. Cạnh nâng cấp có thể trỏ sang nội dung tương lai.
- **Đường cung cấp có thể kiểm tra.** Việc xét khả năng lấy nguyên liệu tách khỏi lượng tồn kho theo thời gian. Cách này phát hiện cả xưởng cần chính sản phẩm của nó để xây mà chưa phải chạy mô phỏng kinh tế.
- **Phút game cho công việc, ngày game cho sinh trưởng.** Đồng hồ tick dùng mili giây. Thời gian trong ngày tính từ nửa đêm.
- **TypeScript và Node.js sẵn có.** Module dùng đường dẫn tương đối có phần mở rộng `.ts` để Node chạy test trực tiếp. Registry và validation dùng thư viện chuẩn.

## Phase 0.1

- **Một npm lockfile.** Các workspace được liên kết cục bộ để client và test dùng cùng hợp đồng dữ liệu.
- **Simulation là hàm thuần.** Bên gọi quyết định thời điểm và cấu hình tick. Node.js có thể chạy test mà không cần trình duyệt.
- **Kiểm tra kiểu riêng cho package.** Giới hạn thư viện chuẩn ở ES2023 và tắt tự nạp kiểu môi trường để phát hiện phụ thuộc DOM ngoài ý muốn.
- **Zustand lưu trạng thái hiển thị.** React gửi lựa chọn lưới và nhận trạng thái scene qua cùng một store.
- **Canvas 2D và đồ họa tạo tại chỗ.** Bản minh họa dùng kích thước logic cố định và Scale.FIT. Số đo, màu sắc trong bản vẽ chỉ phục vụ rendering.
- **Hủy game theo frame của Phaser.** Chờ sự kiện destroy trước khi cấp lượt tạo game tiếp theo để remount an toàn.
