# Sự kiện Online, Bảng xếp hạng & Thông báo (Phase 10.4)

- **Sự kiện Online (`/api/v1/events`):** dùng đồng hồ UTC của server (không phụ thuộc đồng hồ máy người chơi), nhận thưởng 1 lần (`409 ALREADY_CLAIMED` nếu lặp lại).
- **Bảng xếp hạng xác minh (`/api/v1/leaderboards`):** phân loại `online_trade`, `coop_contribution`, `event_participation`.
- **Thông báo (`/api/v1/notifications`):** phân tách thông báo online & local, giữ tối đa 50 thông báo gần nhất mỗi tài khoản, hỗ trợ đánh dấu đã đọc tất cả.
