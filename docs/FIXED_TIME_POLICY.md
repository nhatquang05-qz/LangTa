# LangTa — Chính sách Thời gian Cố định & Chờ đợi Công bằng (Fixed Game Time Policy)

## 1. Triết lý thiết kế

LangTa là game mô phỏng xây dựng và đời sống làng quê Việt Nam theo hướng **cozy, nhịp điệu tự nhiên và công bằng**:

- **Tốc độ thời gian cố định `1×`:** Mọi người chơi trải nghiệm nhịp ngày–đêm, mùa vụ, xây dựng và sản xuất ở cùng một nhịp thời gian tự nhiên.
- **Không tua nhanh (`2×`/`5×`/`10×`):** Toàn bộ nút và phím tắt tăng tốc đã được gỡ bỏ khỏi giao diện gameplay (`TimeControls.tsx`, `App.tsx`, `bridge.ts`).
- **Không bán gói tăng tốc / không offline progression gian lận:** Không có cơ chế "trả phí bỏ qua chờ đợi" hay nhảy cóc thời gian hệ thống khi đóng tab. Khi tab trình duyệt bị ẩn (`document.hidden`), vòng lặp simulation tự dừng tích lũy delta để tránh nhảy bước đột ngột.

---

## 2. Đảm bảo tương thích file lưu cũ (Legacy Save Compatibility)

- Trong `packages/simulation/src/persistence/snapshot.ts`, hàm `restoreVillageFromSnapshot` tự động chuẩn hóa mọi snapshot cũ từng lưu với `gameSpeed !== 1` (ví dụ `2`, `5`, `10`) về **`gameSpeed: 1`** khi tải lại.
- Không phá hủy hay làm mất bất kỳ tài nguyên, công trình, dân làng hay tiến độ nghiên cứu nào trong file lưu cũ.
- Kiểm thử tự động xác nhận tại `tests/simulation/overhaul.test.mjs`: `Fixed Game Time normalizes legacy saved gameSpeed !== 1 back to 1x cleanly on load`.
