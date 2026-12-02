# LangTa — Kiến trúc Bản đồ Lớn & Chunk-based HD Rendering (World Scalability)

## 1. Mục tiêu kích thước thế giới

LangTa phân biệt rõ **kích thước bản đồ logic (`width × height` tiles)** với **độ phân giải hình ảnh HD (`tileRenderPx` / kích thước texture PNG–WebP)**:

| Preset                 | Kích thước logic    | Tổng số ô | Trạng thái hiện tại                                                                                  |
| ---------------------- | ------------------- | --------- | ---------------------------------------------------------------------------------------------------- |
| **Small**              | `128×128` tiles     | 16,384    | Đã kiểm thử & kích hoạt trong preset                                                                 |
| **Normal (Mặc định)**  | **`256×256` tiles** | 65,536    | **Đã kiểm thử & kích hoạt làm mặc định**                                                             |
| **Large**              | `512×512` tiles     | 262,144   | Đã kiểm thử & kích hoạt trong preset                                                                 |
| **Future Scalability** | `1024×1024` tiles   | 1,048,576 | Đã mở giới hạn validator (`32..1024`), chờ tối ưu nén snapshot & chunk worker trước khi mở preset UI |

- **Bảo toàn file lưu cũ:** Hệ thống tuyệt đối không tự động thay đổi kích thước (`width`/`height`) của bất kỳ bản đồ nào đã lưu trước đó.

---

## 2. Kiến trúc Chunk-based Rendering (`ChunkManager.ts`)

Để không bao giờ tạo 1 CanvasTexture khổng lồ (vốn sẽ vượt `MAX_TEXTURE_SIZE` WebGL trên bản đồ `256×256` và `512×512`) cũng như không dựng hàng trăm nghìn Phaser GameObjects cùng lúc:

- **Cấu hình mặc định (`DEFAULT_CHUNK_CONFIG`):**
  - `chunkSizeTiles = 16` (`16×16` ô logic / chunk).
  - `tileRenderPx = 64` (supersampling 2× HD so với ô logic `32px`, cho texture `1024×1024px` mỗi chunk).
  - `paddingChunks = 1` (tải trước 1 vòng chunk quanh camera viewport để kéo mượt).
  - `maxCachedChunks = 40` (cơ chế **LRU eviction** giải phóng CanvasTexture khi vượt ngân sách bộ nhớ GPU).
  - Bộ lọc texture: cưỡng chế `Phaser.Textures.FilterMode.LINEAR` trên mọi chunk.
  - Chồng mép sub-pixel `+0.5px` (`setDisplaySize(w + 0.5, h + 0.5)`) triệt tiêu hoàn toàn đường kẻ mờ biên chunk ở mọi mức zoom.
- **Camera Viewport Culling:** Mỗi khung hình camera di chuyển/zoom, chỉ các chunk nằm trong `camera.worldView` + 1 chunk đệm được gắn/hiển thị (`~6–12` chunk cùng lúc dù bản đồ là `256×256` có 256 chunk hay `512×512` có 1,024 chunk).
- **Spatial Indexing (`objectsByChunk`):** Các vật thể tự nhiên (cây, bụi tre, đá) được phân chỉ mục theo chunk `(cx, cy)` ngay khi nạp thế giới để việc vẽ từng chunk đạt `O(k)` thay vì quét toàn bộ thế giới.
- **Incremental World Updates (`markTileDirty`):** Khi 1 ô thay đổi địa hình hoặc bị khai thác, chỉ chunk chứa ô đó (và chunk kế cận nếu nằm trên rìa blending) được đánh dấu vẽ lại.
- **Độc lập Simulation Core:** Việc ẩn/giải phóng visual chunk **không bao giờ** ảnh hưởng đến trạng thái Simulation chính thức; mọi NPC, nông trại, công trình và sản xuất ngoài khung hình camera vẫn chạy đầy đủ từng tick.
- **Tối ưu Minimap (`Minimap.tsx`):** Dùng lấy mẫu bước nhảy cố định `O(MINIMAP_PX²)` (`160×160`) nên bản đồ `256×256`, `512×512` hay `1024×1024` đều vẽ lại minimap trong `< 1ms`.

---

## 3. Kết quả Benchmark thực tế

Đo trực tiếp qua `tests/simulation/overhaul.test.mjs` trong bộ test chính thức (`npm test`, Node.js v22, Windows):

| Kích thước                 | World Gen (chạy lẻ / toàn suite) | A* Pathfinding (lệnh di chuyển) | Simulation Tick       | Save & Load Roundtrip  | Node Heap Used   |
| -------------------------- | -------------------------------- | ------------------------------- | --------------------- | ---------------------- | ---------------- |
| **`128×128`**              | `57.3 ms` / `112.1 ms`           | `1.17 – 2.09 ms`                | `0.18 – 0.41 ms/tick` | `124.2 – 245.0 ms`     | `47.7 – 47.9 MB` |
| **`256×256`** _(Mặc định)_ | `167.2 ms` / `229.1 ms`          | `0.41 – 0.78 ms`                | `0.01 – 0.04 ms/tick` | `538.4 – 586.9 ms`     | `162.6 MB`       |
| **`512×512`**              | `569.7 ms` / `571.0 ms`          | `0.76 – 1.37 ms`                | `0.01 ms/tick`        | `2,789.7 – 3,131.1 ms` | `446.9 MB`       |

### Kiểm thử trình duyệt thực tế (`http://localhost:5173/`, bản đồ mặc định `256×256`)

- **Viewport & Canvas:** `1014 × 914` (100% toàn màn hình, `0` thanh cuộn, `0` lỗi console, `0` lỗi mạng).
- **Camera Panning & Chunk Streaming:** Kéo chuột trái dài qua nhiều chunk `16×16` và vượt sông mượt mà, không gây chọn nhầm.
- **Zoom Responsiveness:** Con lăn chuột và nút `+`/`−` phản hồi mượt, `.zoom-readout` cập nhật liên tục (`100% → 110% → 120%`).
- **Ngân sách bộ nhớ Texture ước tính:** Với tối đa `40` chunk `1024×1024` RGBA trong LRU cache, mức trần VRAM texture địa hình được giữ chặt dưới `~160 MB` (và chỉ `~36–48 MB` cho 9–12 chunk đang hiển thị), bất kể kích thước bản đồ là `256×256` hay `512×512`.

---

## 4. Lộ trình tối ưu cho `1024×1024` (Tương lai)

- Chuyển lưu trữ mảng `tiles` từ object array sang **TypedArray** (`Uint8Array` cho `terrainId`, `elevation`, `moisture`, `fertility`) để giảm dung lượng RAM và thời gian serialize JSON Save/Load trên `512×512` (~3s → <200ms) và mở khóa `1024×1024`.
- Bổ sung Hierarchical Pathfinding (HPA* theo chunk) nếu phát hiện truy vấn A* xuyên bản đồ `512×512`+ vượt ngưỡng `10ms` khi có trên 200 dân làng cùng lúc.
