# Tích hợp Bộ Nhận diện Thương hiệu & Biểu tượng UI (LangTa UI Branding)

## 1. Nguồn tài nguyên đã kiểm tra và tích hợp
- **Thương hiệu**:
  - `/assets/ui/langta/brand/langta-logo.svg` — hiển thị trong `MainMenuModal`.
  - `/assets/ui/langta/brand/langta-mark.svg` — hiển thị tại góc trên trái HUD (`App.tsx`).
- **41 biểu tượng SVG**: Toàn bộ nằm trong `apps/client/public/assets/ui/langta/icons/` và được quản lý tập trung qua component `<GameIcon />` (`apps/client/src/components/GameIcon.tsx`).
- **Token CSS**: Tích hợp chọn lọc từ `docs/art/ui-branding/langta-ui-tokens.css` vào `apps/client/src/App.css`, không sử dụng `preview.html` làm giao diện runtime.

## 2. Phạm vi thay thế Emoji & Ký tự giữ chỗ
- **Thanh tài nguyên trên cùng**: Thay bằng các icon `wood`, `stone`, `bamboo`, `rice`, `water`, `food`, `coin`.
- **Thông tin làng & thời gian**: Thay bằng `langta-mark`, `villagers`, `happiness`, `clock`, `weather`, `save`, `fullscreen`, `settings`.
- **Thanh công cụ trái & phải**: Thay toàn bộ emoji bằng `build`, `villagers`, `jobs`, `warehouse`, `farm`, `research`, `demolish`, `quest`, `market`, `culture`, `housing`, `save`.
- **Điều khiển camera & cảnh báo**: Thay bằng `zoom-in`, `zoom-out`, `focus`, `warning`, `check`.
