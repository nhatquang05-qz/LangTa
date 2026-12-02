# Sao lưu & Phục hồi (Backup & Recovery)

- **Sao lưu MySQL định kỳ:** dùng `mysqldump --single-transaction --routines --triggers langta_prod > backup_YYYYMMDD.sql` (không ghi mật khẩu trong script git, dùng `~/.my.cnf` hoặc secret manager).
- **Sao lưu người chơi:** hỗ trợ Xuất/Nhập JSON snapshot cục bộ trực tiếp trong `Lưu & Tài khoản`.
- **Phục hồi:** luôn thử khôi phục vào cơ sở dữ liệu staging trước; không tự động xóa backup cũ khi chưa kiểm tra tính toàn vẹn.
- **Chính sách rollback migration:** ưu tiên migration tiến (forward-fix) an toàn, không dùng `DROP DATABASE` trên dữ liệu thật.
