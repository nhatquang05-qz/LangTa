# Quy tắc làm việc

- Giới hạn thay đổi trong phase được yêu cầu. Đọc tài liệu kiến trúc và tiến độ trước khi sửa.
- Viết mã, tên file, biến và class bằng tiếng Anh. Viết tài liệu bằng tiếng Việt.
- Đặt cấu hình gameplay trong `packages/game-data`, kiểu dùng chung trong `packages/shared`. Giữ simulation độc lập với React, Phaser, DOM và thời gian hệ thống.
- React quản lý giao diện, Phaser quản lý cảnh và canvas. Dọn đăng ký sự kiện khi hủy cảnh hoặc component.
- Duy trì strict mode, dùng npm workspaces, giải thích nhu cầu của dependency mới.
- Chạy typecheck, lint, kiểm thử, build và kiểm tra định dạng. Khi thay đổi vòng đời client, kiểm tra cả reload và remount trong StrictMode.
- Cập nhật tiến độ, changelog và quyết định kỹ thuật có liên quan. Chỉ commit hoặc push khi người dùng yêu cầu.
