# Hệ thống Hợp tác xã (Phase 10.3)

- Mô hình hợp tác xã thân thiện thay vì bang hội chiến đấu (`cooperatives`, `cooperative_members` trong `002_online_social.sql` và `/api/v1/coops`).
- Phân quyền `LEADER`, `DEPUTY`, `MEMBER`.
- Dự án cộng đồng chỉ nhận đóng góp từ `OnlineInventory` do server xác minh, cộng điểm đóng góp và chỉ cấp phần thưởng 1 lần cho thành viên thực sự có đóng góp.
