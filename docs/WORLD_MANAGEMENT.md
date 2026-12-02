# Quản lý Thế giới & Giao diện Lưu game (Phase 8.2)

## 1. Tính năng quản lý làng (`SaveAccountPanel.tsx`)

- Đặt tên làng, lưu thủ công tức thời vào IndexedDB (`Lưu ngay`), hiển thị trạng thái lưu (`Chưa lưu`, `Đang lưu...`, `Đã lưu cục bộ (rev N)`, `Đã tải rev N`).
- Liệt kê các thế giới đã lưu cùng metadata thực tế (tên làng, cấp làng, dân số, ngày game) với nút `Tải` và `Xóa`.
- Hỗ trợ `Xuất JSON` và `Nhập JSON` có kiểm tra đầy đủ `restoreVillageFromSnapshot` trước khi nạp vào trò chơi.
- Tích hợp đăng nhập / đăng ký / đăng xuất và Guest Mode ngay trong cùng panel.
