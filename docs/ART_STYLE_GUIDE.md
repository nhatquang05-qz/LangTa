# Hướng dẫn Phong cách Mỹ thuật (Art Style Guide)

> **Cập nhật (Gameplay Experience Overhaul):** LangTa đã chính thức chuyển từ định hướng Pixel Art ban đầu sang **High-Resolution Stylized 2D (Non-Pixel Art)** tương đương chất lượng hình ảnh của _Hay Day_ và _Township_, mang đậm bản sắc làng quê Việt Nam. Xem đầy đủ tại [docs/art/ART_DIRECTION.md](./art/ART_DIRECTION.md) và [docs/art/ASSET_SPECIFICATIONS.md](./art/ASSET_SPECIFICATIONS.md).

- **Chủ đề:** High-Resolution Stylized 2D Hand-painted · Làng quê đồng bằng, duyên hải và sông nước Việt Nam.
- **Góc nhìn & Tỷ lệ:** Top-down 3/4 (~40°), tách biệt ô logic (`32×32` world units) với độ phân giải texture HD (`64px/tile` trên chunk terrain; ảnh nguồn PNG/WebP từ `128×128` đến `2048×2048`), lọc tuyến tính `LINEAR` (`pixelArt: false`, `antialias: true`, `roundPixels: false`), bóng đổ mềm bán trong suốt và depth sorting theo chân nhân vật/công trình.
- **Địa hình liền mạch:** Ẩn hoàn toàn lưới ô logic khi chơi bình thường; chuyển tiếp địa hình và bờ sông mềm mại không thấy đường viền ô.
- **Bảng màu chuẩn:** Xanh đồng cỏ `#8eb35c`, Xanh lúa non `#7e9f4e`, Rừng tre `#5c8446`, Sông phù sa `#6eb8ad`/`#3f868d`, Đất & cát `#c5ab76`/`#e2cc99`, Ngói đỏ `#b85a3a`, Gỗ mộc `#7c5638`, Kem giấy dó `#faf8ef`.
- **Kiến trúc vùng miền:** Bắc Bộ (ngói đỏ, nhà ba gian, đình làng), Trung Bộ (mái thấp kiên cố, đồi đá), Nam Bộ (nhà ven sông, kênh rạch, vườn cây).
