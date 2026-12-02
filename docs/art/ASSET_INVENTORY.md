# LangTa — Kiểm kê Toàn bộ Renderer & Tài nguyên (Asset Inventory & Rendering Audit)

## 1. Kiểm kê Kiến trúc Renderer Hiện tại (Thực tế Source Code)

| Thông số                         | Giá trị thực tế trong code                                                                                                                    | File nguồn                                                                      |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| **Renderer Engine**              | Phaser 3 (`Phaser.AUTO` WebGL/Canvas) + React 19 HUD                                                                                          | `apps/client/src/game/config.ts`                                                |
| **Kích thước thế giới mặc định** | **`256×256` tiles** (Presets: `128`, `256`, `512`; Validator: `32..1024`)                                                                     | `apps/client/src/game/bridge.ts`, `packages/simulation/src/world/validation.ts` |
| **Logical Tile Size**            | **`32×32 px`** world units (`worldGenerationConfig.tileSizePx = 32`)                                                                          | `packages/game-data/src/world.ts`                                               |
| **Camera Zoom**                  | Default: **`1.0×`**, Min: **`0.5×`**, Max: **`3.0×`**, Step: **`0.1×`**                                                                       | `apps/client/src/game/cameraConfig.ts`                                          |
| **Viewport & DPR**               | `100vw × 100vh` (`Phaser.Scale.RESIZE`), `pixelArt: false`, `antialias: true`, `antialiasGL: true`, `roundPixels: false`                      | `apps/client/src/game/config.ts`                                                |
| **Texture Filtering**            | **`Phaser.Textures.FilterMode.LINEAR`** (`LINEAR_MIPMAP_LINEAR` WebGL)                                                                        | `apps/client/src/game/ChunkManager.ts`, `assetLoader.ts`                        |
| **Chunk Rendering**              | `16×16` tiles/chunk @ `64px/tile` HD (`1024×1024px`/chunk), padding `1`, LRU cache `40` chunks, camera frustum culling, `+0.5px` seam overlap | `apps/client/src/game/ChunkManager.ts`                                          |
| **Terrain & Nature**             | Canvas 2D thủ tục mượt (`paintLandscapeChunk`: feathered blending, bờ sông cong, tán cây 4 lớp, bóng đổ mềm)                                  | `apps/client/src/game/landscape.ts`                                             |
| **Buildings**                    | Phaser `Graphics` thủ tục theo footprint + trạng thái thi công                                                                                | `apps/client/src/game/BuildingRenderer.ts`                                      |
| **Villagers**                    | Phaser `Graphics` thủ tục 4 hướng × 4 frame (`idle_*`, `walk_*`, `work_*`)                                                                    | `apps/client/src/game/VillagerRenderer.ts`                                      |
| **UI Icons**                     | Hiện dùng **Emoji** (`🏗️`, `👥`, `⚒️`, `📦`, `☀️`, ...) + CSS cards                                                                           | `apps/client/src/App.tsx`                                                       |

### Phân loại thành phần cần thay thế vs giữ lại

- **Cần thay bằng HD Stylized 2D Artwork (PNG/WebP/Atlas):** Toàn bộ địa hình nền, vật thể tự nhiên (cây/tre/đá), 48 công trình + 5 nâng cấp + 5 giai đoạn thi công, spritesheet dân làng + chân dung, 7 cây trồng, 6 vật nuôi, 39 icon tài nguyên, 53 icon UI/Logo/Menu BG, và hiệu ứng môi trường.
- **Giữ nguyên (không cần thay bằng ảnh):** Lớp phủ chọn ô/công trình (`hoverGraphics`, `selectionGraphics`, `destinationMarkerGraphics`), khung bóng tối ngày–đêm (`dayNightOverlay`), Debug overlays (`PathfindingDebugOverlay`), CSS layout HUD giấy dó (`App.css`), và hệ thống âm thanh ngũ cung (`audioManager.ts`).

---

## 2. Tổng hợp Kiểm kê 203 Tài nguyên (`docs/art/ASSET_CATALOG.json`)

| #   | Nhóm tài nguyên (Category)                                        |                  Số lượng | Must-Have |   High |  Normal | Optional |
| --- | ----------------------------------------------------------------- | ------------------------: | --------: | -----: | ------: | -------: |
| 1   | **Terrain & Transitions** (`terrain`)                             |                    **14** |         6 |      7 |       1 |        0 |
| 2   | **Nature & Vegetation** (`nature`)                                |                    **10** |         2 |      4 |       3 |        1 |
| 3   | **Buildings, Upgrades & Construction** (`buildings`)              |                    **58** |         4 |     23 |      31 |        0 |
| 4   | **Villagers & Portraits** (`villagers`)                           |                     **7** |         1 |      3 |       2 |        1 |
| 5   | **Crops & Growth Stages** (`crops`)                               | **7** _(22 stage frames)_ |         0 |      2 |       5 |        0 |
| 6   | **Animals** (`animals`)                                           |                     **6** |         0 |      2 |       4 |        0 |
| 7   | **Resources & Items** (`resources`)                               |                    **39** |         7 |      0 |      32 |        0 |
| 8   | **UI, Branding, Occupations, Tech, Achievements, Weather** (`ui`) |                    **53** |         0 |      2 |      26 |       25 |
| 9   | **Environmental Effects** (`effects`)                             |                     **9** |         0 |      2 |       4 |        3 |
|     | **TỔNG CỘNG**                                                     |                   **203** |    **20** | **45** | **108** |   **30** |

_Chi tiết từng mã ID, đường dẫn file, kích thước ảnh nguồn/hiển thị và origin được lưu có cấu trúc tại [ASSET_CATALOG.json](./ASSET_CATALOG.json)._
