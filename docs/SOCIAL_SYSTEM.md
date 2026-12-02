# Hệ thống Xã hội, Bạn bè & Tham quan Làng (Phase 10.1)

- **Hồ sơ công khai (`PublicPlayerProfile`):** hỗ trợ 3 mức hiển thị `public`, `friends`, `private`; không trả `email`, `passwordHash` hay token phiên; lọc bỏ HTML chống XSS.
- **Bạn bè (`friend_requests`, `friendships`, `blocked_users`):** hỗ trợ gửi/chấp nhận/từ chối/hủy lời mời, chặn người dùng (tự gỡ quan hệ bạn bè), cấm tự kết bạn và gửi trùng.
- **Tham quan làng chỉ đọc (`PublicVillageSnapshot`):** công bố bản sao rút gọn (chỉ gồm công trình, kích thước, vùng miền và chỉ số tự báo cáo `reportedVillageLevel`/`reportedPopulation`), không lộ kho/dữ liệu riêng tư, hỗ trợ lượt thích chống trùng theo tài khoản.
