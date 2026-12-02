# Cấu hình Production (v0.1.0-beta.1)

- Bắt buộc `NODE_ENV=production`, `HTTPS` đầu cuối, `SESSION_SECRET` ngẫu nhiên ≥ 32 ký tự và `CLIENT_ORIGIN` chỉ định rõ domain thực (cấm `*`).
- Không commit `.env`, không bật Developer Mode hay debug endpoints trên môi trường production.
- Health check: `GET /health` trả HTTP `200 { ok: true, data: { status: "ok" } }`.
- Giới hạn payload mặc định `2MB` cho snapshot; cookie phiên dùng `HttpOnly; SameSite=Lax; Secure`.
