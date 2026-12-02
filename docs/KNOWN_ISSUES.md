# Các Vấn đề & Giới hạn Đã biết (v0.1.0-beta.1)

1. **MySQL Live Repository:** Máy phát triển hiện tại không cài MySQL server, nên live MySQL integration test chưa chạy; `server.ts` đang dùng `InMemoryServerRepository` làm fallback dev.
2. **Đồ họa & Âm thanh:** Hiện dùng Procedural Pixel-style Graphics và Web Audio tổng hợp nguyên bản (không vi phạm bản quyền); chưa có bộ pixel art vẽ tay và nhạc cụ dân tộc thu âm chuyên nghiệp.
3. **Kích thước bundle client:** Chunk chứa Phaser 3 khoảng `~501 kB` gzip (Vite báo cảnh báo kích thước; có thể tách chunk ở bản tối ưu sau).
4. **Ranh giới tin cậy Single-player:** Save cục bộ do client quản lý không chống được chỉnh sửa trình duyệt; mọi tính năng cạnh tranh online đều tách riêng sang Server-Authoritative Online Economy.
