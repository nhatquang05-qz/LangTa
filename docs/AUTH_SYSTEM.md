# Hệ thống Xác thực & Bảo mật (Phase 8.1)

## 1. Chiến lược xác thực

- Băm mật khẩu bằng Node.js `crypto.scryptSync` (N=16384, r=8, p=1, keylen=64, salt 16 byte ngẫu nhiên) và so sánh an toàn bằng `crypto.timingSafeEqual`.
- Phiên đăng nhập sử dụng token ngẫu nhiên 32 byte lưu trong cookie `langta_session` (`HttpOnly`, `SameSite=Lax`, `Secure` ở production) và chỉ lưu bản băm HMAC-SHA256 (`session_token_hash`) ở phía server.

## 2. Bảo vệ API & Guest Mode

- CORS chỉ chấp nhận đúng `CLIENT_ORIGIN` đã cấu hình (cấm wildcard `*` với credentials).
- Rate limiting trượt theo IP cho `/auth/register` và `/auth/login`.
- Kiểm tra quyền sở hữu bắt buộc từ `req.authUser.id`, không bao giờ tin `userId` gửi từ body.
- **Guest Mode**: người chơi không cần đăng nhập để chơi và lưu cục bộ trên IndexedDB; đăng xuất không xóa bản lưu cục bộ.
