# Mô hình Bảo mật LangTa (Phase 8.1 & 10.5)

- **Xác thực:** `crypto.scryptSync` + salt 16 byte + `timingSafeEqual`; cookie `langta_session` (`HttpOnly`, `SameSite=Lax`, `Secure` ở production) với token hash HMAC-SHA256.
- **Phân quyền:** kiểm tra `req.authUser.id` ở mọi thao tác world/save/market/social/coop; cách ly cross-user (`404`/`403`); tôn trọng block policy.
- **Bảo vệ API:** CORS chặt theo `CLIENT_ORIGIN`, rate limiting trượt theo IP, giới hạn payload 2MB (`413`), lọc ký tự HTML (`<`, `>`) chống XSS, truy vấn SQL tham số hóa, `Idempotency-Key` chống lặp giao dịch và optimistic concurrency (`409 SAVE_CONFLICT`).
- **Giới hạn đã biết:** single-player simulation chạy phía client nên save snapshot không chống được gian lận cục bộ; mọi dữ liệu online cạnh tranh được tách sang miền server-authoritative.
