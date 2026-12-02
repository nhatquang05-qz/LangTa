# Đại tu Giao diện & Trải nghiệm Người dùng (UI/UX Overhaul)

## 1. Hệ thống Thiết kế (Design System)
LangTa tích hợp bảng màu **Vietnamese Rustic HD Game UI** từ `docs/art/ui-branding/langta-ui-tokens.css` vào `apps/client/src/App.css`:
- **Rừng & Lá**: `--lt-forest (#233c2d)`, `--lt-leaf (#416b43)`, `--lt-leaf-hover (#527d50)`.
- **Giấy kem & Vàng lúa**: `--lt-paper (#fff6e3)`, `--lt-paper-muted (#eee1c5)`, `--lt-gold (#c5a269)`, `--lt-border (#bfa77e)`.
- **Chữ & Cảnh báo**: `--lt-ink (#283e2d)`, `--lt-muted (#5a6953)`, `--lt-danger (#a54839)`.
- Hỗ trợ đầy đủ `prefers-reduced-motion` và độ tương phản văn bản cao.

## 2. Main Menu & HUD Toàn màn hình
- **Main Menu (`MainMenuModal.tsx`)**: Hiển thị logo thương hiệu `langta-logo.svg`, cung cấp điều hướng rõ ràng: *Tổng quan / Chơi tiếp*, *Tạo làng mới*, *Danh sách làng* (đọc từ IndexedDB qua `listLocalWorlds`), *Cộng đồng*, *Cài đặt* (âm thanh & đồ họa), *Giới thiệu* (`GAME_VERSION`). Chế độ Nhà phát triển bị ẩn khỏi Main Menu thông thường (chỉ mở khi có `?dev=1`).
- **HUD Phân bổ rìa màn hình (`App.tsx`)**:
  - **Góc trên trái**: Biểu tượng `langta-mark.svg`, tên làng, cấp độ, EXP, dân số/nhà ở, hạnh phúc.
  - **Giữa trên**: 7 tài nguyên thiết yếu kèm icon SVG sắc nét (nhấn mở Kho chứa).
  - **Góc trên phải**: Đồng hồ cố định 1×, mùa, thời tiết, lưu nhanh, toàn màn hình và nút Menu (không có nút tăng tốc `2×`/`5×`/`10×`).
  - **Thanh công cụ trái & phải**: Toàn bộ nút dùng icon SVG từ `GameIcon.tsx`, thay thế hoàn toàn emoji.
  - **Chặn rò rỉ sự kiện**: Các drawer và inspector gọi `e.stopPropagation()` trên `onWheel` và `onPointerDown` để cuộn bảng không làm thu phóng camera.

## 3. Build Menu & Contextual Inspector
- **Build Menu (`BuildMenu.tsx`)**: Tìm kiếm theo tên tiếng Việt, lọc danh mục, hiển thị ảnh đại diện HD (khi có), diện tích, chi phí, số nhân công và tự động thu gọn ngay vào chế độ đặt bóng mờ khi chọn công trình.
- **Contextual Inspector (`BuildingInspector.tsx`)**: Tích hợp quản lý nhân công trực tiếp trên Ruộng, Xưởng sản xuất, Ao cá, Chuồng trại và Công trường (chỉ tiêu nhân công, ưu tiên, phân công thủ công, danh sách thợ đang làm/đang đi và banner cảnh báo tắc nghẽn).
- **Tương tác chuột phải ngữ cảnh (`InputManager.ts`, `WorldScene.ts`, `bridge.ts`)**: Khi đang chọn một dân làng, nhấp chuột phải lên công trường, ruộng, xưởng, chuồng, ao, cây hoặc mỏ sẽ giao việc trực tiếp (có kiểm tra điều kiện); nhấp lên đất trống sẽ ra lệnh di chuyển.
