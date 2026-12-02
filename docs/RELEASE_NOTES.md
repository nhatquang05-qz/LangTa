# Ghi chú Phát hành — LangTa v0.1.0-beta.1

## Điểm nổi bật

- Hoàn thiện toàn bộ vòng lặp quản lý làng từ Phase 0.1 đến Phase 11: sinh thế giới 3 vùng miền Việt Nam, tìm đường A*, lịch việc & vận chuyển vật lý, nông nghiệp, thủy sản, chăn nuôi, chuỗi sản xuất làng nghề, lịch ngày/tháng/năm, nhu cầu thực, hộ gia đình, nhập cư, 50 cấp phát triển, nâng cấp công trình, cây công nghệ, giáo dục, y tế, mạng điện toàn làng, lễ hội truyền thống, thời tiết & môi trường tất định.
- Hệ thống lưu/tải cục bộ IndexedDB (schema `v2` + migration `v1 → v2` + Xuất/Nhập JSON) và Backend Express + MySQL schema (`001` & `002`) hỗ trợ Tài khoản, Bạn bè, Tham quan làng chỉ đọc, Chợ Online nguyên tử, Hợp tác xã, Sự kiện UTC và Bảng xếp hạng xác minh.
- Giao diện Cozy Vietnamese với Design Tokens, Menu chính, Âm thanh Web Audio ngũ cung, Hướng dẫn thực tế, 5 chương Nhiệm vụ và Sổ tay Làng Ta.

## Trạng thái phát hành

`BETA_CANDIDATE_WITH_BLOCKERS` — Chơi đơn cục bộ & HTTP API hoạt động đầy đủ (83/83 tests PASS, 5/5 Browser E2E PASS); còn chờ chạy live MySQL migration trên môi trường có MySQL server và hoàn thiện bộ pixel art/soundtrack thương mại trước khi mở public rộng rãi.
