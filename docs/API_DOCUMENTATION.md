# Tài liệu REST API `/api/v1` (Phase 8.1)

Định dạng phản hồi chuẩn: `{ "ok": true, "data": ... }` hoặc `{ "ok": false, "error": { "code": "...", "message": "...", "details"?: ... } }`.

## Endpoints

- `GET /health`: kiểm tra tình trạng server.
- `POST /api/v1/auth/register`: đăng ký tài khoản & cấp HttpOnly cookie `langta_session`.
- `POST /api/v1/auth/login`: đăng nhập (trả lỗi tổng quát `401 INVALID_CREDENTIALS` chống dò tài khoản).
- `POST /api/v1/auth/logout`: thu hồi phiên và xóa cookie.
- `GET /api/v1/auth/me`: lấy thông tin tài khoản hiện tại (không trả `passwordHash`).
- `POST /api/v1/auth/change-password`: đổi mật khẩu có kiểm tra mật khẩu cũ.
- `GET /api/v1/profile`, `PATCH /api/v1/profile`: xem/cập nhật hồ sơ.
- `GET /api/v1/settings`, `PATCH /api/v1/settings`: xem/cập nhật cài đặt.
- `GET /api/v1/worlds`, `POST /api/v1/worlds`, `GET /api/v1/worlds/:worldId`, `PATCH /api/v1/worlds/:worldId`, `DELETE /api/v1/worlds/:worldId`: quản lý thế giới (bắt buộc đúng chủ sở hữu `req.authUser.id`).
- `GET /api/v1/worlds/:worldId/saves`, `POST /api/v1/worlds/:worldId/saves`, `GET /api/v1/worlds/:worldId/saves/latest`, `GET /api/v1/worlds/:worldId/saves/:saveId`: quản lý bản lưu với `expectedRevision` (`409 SAVE_CONFLICT`), `Idempotency-Key` và kiểm tra `validateSaveSnapshot`.
