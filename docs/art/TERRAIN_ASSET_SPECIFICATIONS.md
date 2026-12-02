# LangTa — Quy cách Địa hình & Chuyển tiếp (Terrain Asset Specifications)

## 1. Danh sách 10 Địa hình gốc & 4 Lớp Chuyển tiếp

Trích xuất từ `packages/game-data/src/terrain.ts` và `apps/client/src/game/landscape.ts`:

| ID                             | Tên tiếng Việt          | Loại       | Kích thước nguồn HD | Ghi chú mỹ thuật                                                     |
| ------------------------------ | ----------------------- | ---------- | ------------------- | -------------------------------------------------------------------- |
| `terrain_grass`                | Đất cỏ đồng bằng        | Land       | `256×256` seamless  | Cỏ xanh dịu `#8eb35c`, có độ biến thiên sắc độ nhẹ, không đường viền |
| `terrain_fertile_soil`         | Đất phù sa màu mỡ       | Land       | `256×256` seamless  | Xanh lục đậm pha nâu phù sa `#7e9f4e`, phù hợp đặt ruộng lúa         |
| `terrain_dirt`                 | Đất nện / Lối đi        | Land       | `256×256` seamless  | Nâu vàng ấm `#c5ab76`, hạt đất mịn tự nhiên                          |
| `terrain_sand`                 | Bãi cát ven sông        | Land       | `256×256` seamless  | Cát vàng sáng `#e2cc99`, gợn gió mềm                                 |
| `terrain_forest`               | Nền đất rừng            | Vegetation | `256×256` seamless  | Rêu xanh đậm `#5c8446` điểm lá rụng                                  |
| `terrain_shallow_water`        | Nước sông nông          | Water      | `256×256` seamless  | Xanh ngọc pha phù sa `#6eb8ad`, gợn sáng                             |
| `terrain_deep_water`           | Nước sông sâu           | Water      | `256×256` seamless  | Xanh lam trầm `#3f868d`, chiều sâu êm                                |
| `terrain_clay_deposit`         | Bãi đất sét             | Deposit    | `256×256` seamless  | Đất sét nâu đỏ `#c1855c`                                             |
| `terrain_stone_deposit`        | Bãi đá                  | Deposit    | `256×256` seamless  | Nền đá xám sáng `#9ca49a` + vân đá                                   |
| `terrain_ore_deposit`          | Vỉa quặng sắt           | Deposit    | `256×256` seamless  | Đá sẫm `#7d857b` ánh quặng gỉ đồng                                   |
| `terrain_riverbank_transition` | Chuyển tiếp bờ sông     | Transition | `256×256` RGBA      | Mép cỏ/cát cong mềm bo vào mặt nước + viền bọt trắng mờ              |
| `terrain_pond_edge`            | Chuyển tiếp bờ ao làng  | Transition | `256×256` RGBA      | Bờ đất cỏ tròn ôm ao cá                                              |
| `terrain_dirt_road_curved`     | Đường đất làng uốn lượn | Transition | `256×256` RGBA      | Lối mòn đất cong mềm (autotile) không góc vuông cứng                 |
| `terrain_mud_wet`              | Đất bùn ẩm              | Transition | `256×256` RGBA      | Dùng ven ruộng lúa và sau mưa                                        |

---

## 2. Tích hợp với Chunk Engine (`ChunkManager.ts`)

- Mỗi chunk quản lý `16×16` ô logic (`512×512` world units) và được vẽ lên `CanvasTexture` ở độ phân giải **`64px/tile` (`1024×1024px`)** với `Phaser.Textures.FilterMode.LINEAR`.
- Khi có ảnh địa hình `256×256` seamless, `paintLandscapeChunk` có thể dùng `ctx.createPattern(img, 'repeat')` kết hợp mặt nạ chuyển tiếp alpha mềm giữa các biome để xóa hoàn toàn vết ghép ô vuông.
- **Lưới logic (Grid):** Luôn **ẩn** trong normal gameplay; chỉ vẽ lưới mờ khi vào Build Mode hoặc bật trong Developer Mode.
