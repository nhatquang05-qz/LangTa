# Camera & Hệ thống Điều khiển

Tài liệu mô tả kiến trúc Camera & Input System của Phase 1.2 trong `apps/client/src/game` và các hợp đồng kiểu dùng chung trong `packages/shared/src/camera.ts`.

## 1. Kiến trúc Camera

Camera và trạng thái quan sát nằm hoàn toàn ở tầng client (`apps/client`), độc lập với `packages/simulation`:

- `packages/shared/src/camera.ts`: khai báo kiểu dùng chung (`ScreenPosition`, `WorldPosition`, `WorldRect`, `CameraViewportRect`, `CameraConfig`, `InputMode`, `SelectionKind`, `SelectionTarget`).
- `apps/client/src/game/cameraConfig.ts`: nguồn cấu hình mặc định duy nhất (`DEFAULT_CAMERA_CONFIG`).
- `apps/client/src/game/coordinates.ts`: các hàm chuyển đổi tọa độ thuần, không phụ thuộc Phaser hay DOM.
- `apps/client/src/game/cameraMath.ts`: các hàm thuần tính giới hạn cuộn, clamp zoom, chuẩn hóa hướng di chuyển chéo, tâm viewport và công thức zoom hướng về con trỏ.
- `apps/client/src/game/CameraController.ts`: điều khiển `scene.cameras.main` bằng nội suy mượt theo `delta` (độc lập frame rate), cập nhật bounds khi đổi bản đồ hoặc thay đổi kích thước viewport.
- `apps/client/src/game/InputManager.ts`: quản lý tập trung bàn phím, con trỏ, kéo chuột giữa, cuộn zoom và lọc sự kiện khi đang nhập liệu trên UI.
- `apps/client/src/game/bridge.ts`: store Zustand chỉ giữ trạng thái hiển thị (`zoom`, `cameraViewport`, `hoveredTile`, `selection`, `inputMode`, `cameraSpeed`, `edgeScrollEnabled`, `minimapVisible`) và cầu nối lệnh `cameraActions`.

## 2. Phím điều khiển

| Phím                  | Tác dụng                                                                |
| --------------------- | ----------------------------------------------------------------------- |
| `W` / `A` / `S` / `D` | Di chuyển camera lên / trái / xuống / phải (tốc độ chéo đã chuẩn hóa)   |
| `↑` / `←` / `↓` / `→` | Di chuyển camera tương đương `WASD` (chặn cuộn trang bằng phím mũi tên) |
| `Esc`                 | Hủy ô đang chọn                                                         |

Mọi phím điều khiển game tự động bị bỏ qua khi tiêu điểm đang nằm trong `<input>`, `<textarea>`, `<select>` hoặc phần tử `contentEditable`. Khi cửa sổ mất focus (`blur`), trạng thái phím giữ được xóa và chuyển động dừng ngay.

## 3. Điều khiển chuột

| Thao tác                | Tác dụng                                                              |
| ----------------------- | --------------------------------------------------------------------- |
| Rê chuột trên canvas    | Cập nhật ô đang hover và vẽ viền highlight nhẹ; tự xóa khi rời canvas |
| Nhấp chuột trái         | Chọn ô (chỉ kích hoạt khi không vượt ngưỡng kéo `dragThresholdPx`)    |
| Nhấp chuột phải         | Hủy ô đang chọn (chặn menu ngữ cảnh trình duyệt trên canvas)          |
| Giữ & kéo chuột giữa    | Kéo bản đồ theo tỷ lệ 1:1 với mức zoom hiện tại                       |
| Cuộn con trỏ chuột      | Thu phóng mượt hướng về vị trí con trỏ, chặn cuộn toàn trang          |
| Nhấp / kéo trên Minimap | Di chuyển camera trực tiếp tới vị trí tương ứng trên bản đồ           |

## 4. Hệ tọa độ

Hệ thống phân tách rõ ba không gian tọa độ:

- **Screen coordinates (`ScreenPosition`)**: tọa độ pixel trên bề mặt canvas Phaser.
- **World coordinates (`WorldPosition`)**: tọa độ pixel trên thế giới (`width * tileSizePx` × `height * tileSizePx`), không hard-code kích thước ô.
- **Tile coordinates (`TilePosition`)**: tọa độ ô nguyên `(x, y)` trong `[0, width - 1] × [0, height - 1]`.

Các hàm chính trong `coordinates.ts`: `screenToWorld`, `worldToScreen`, `worldToTile`, `tileToWorld`, `tileCenter`, `tileBounds`, `worldPixelSize`, `isWithinTileBounds`, `isWithinWorldBounds`.

## 5. Chế độ tương tác (Input Modes)

`InputMode` hỗ trợ sẵn 5 chế độ mở rộng: `default`, `inspect`, `build`, `demolish`, `terraform`. Phase 1.2 triển khai hành vi của `default` và `inspect`; ba chế độ còn lại là contract chờ các phase gameplay sau.

## 6. Chọn ô & Tile Inspector

- Hover (`hoveredTile`) và chọn (`selection`) dùng hai `Graphics` tái sử dụng riêng biệt trong `WorldScene`, không tạo mới GameObject mỗi frame.
- `SelectionTarget` là union mở rộng sẵn (`SelectionKind`: `tile`, `building`, `villager`, `natural_object`, `deposit`).
- `TileInspector` đọc dữ liệu trực tiếp từ `WorldState` và `registry` trong `@langta/game-data` (tọa độ, `terrainId`, tên địa hình tiếng Việt, độ cao/ẩm/độ phì, `walkable`, `buildable`, `farmable`, `diggable`, `movementCost`, `deposit` và `naturalObject`).
- Khi regenerate bản đồ, selection và hover được đặt lại và camera quay về vùng khởi đầu hợp lệ.

## 7. Minimap

- `Minimap.tsx` dùng một thẻ `<canvas>` (`160 × 160` px) với lớp cache offscreen cho địa hình, sông, ao, rừng và vùng khởi đầu.
- Lớp cache chỉ vẽ lại khi `world` thay đổi; khi camera di chuyển hoặc zoom, minimap chỉ vẽ lại ảnh cache kèm khung viewport hiện tại.
- Có nút bật/tắt minimap trong panel Camera.

## 8. Cấu hình Camera mặc định

Định nghĩa tập trung tại `apps/client/src/game/cameraConfig.ts`:

| Tham số               | Giá trị mặc định                                                    |
| --------------------- | ------------------------------------------------------------------- |
| `defaultZoom`         | `1` (`100%`)                                                        |
| `minZoom` / `maxZoom` | `0.5` / `3` (minZoom tự điều chỉnh nhẹ khi bản đồ lớn hơn viewport) |
| `zoomStep`            | `0.1`                                                               |
| `moveSpeed`           | `480` px/s (điều chỉnh được trong `200`–`1000` px/s)                |
| `dragThresholdPx`     | `5` px                                                              |
| `edgeScrollEnabled`   | `false` (mặc định tắt, bật được trên panel Camera)                  |

Khi vùng nhìn lớn hơn kích thước bản đồ (ví dụ phóng nhỏ trên bản đồ `32 × 32`), camera tự căn giữa bản đồ với nền tối `#263e32`.

## 9. Vòng đời & Dọn tài nguyên

- `Phaser.Scale.RESIZE` giữ canvas khớp kích thước container `.game-host` trên mọi viewport và phát sự kiện resize cho `CameraController`.
- `WorldScene` chỉ vẽ lại `CanvasTexture` khi `world` hoặc lớp hiển thị thay đổi, đồng bộ trạng thái camera lên Zustand chỉ khi vượt ngưỡng thay đổi (`> 0.5 px` hoặc `> 0.002` zoom).
- Khi cảnh đóng (`SHUTDOWN` / `DESTROY`), `WorldScene` hủy toàn bộ listener bàn phím/chuột/wheel/blur/resize, hủy đăng ký Zustand, giải phóng texture và xóa `cameraActions`.

## 10. Giới hạn hiện tại

- Chưa có gesture cảm ứng đa điểm (pinch-to-zoom) trên thiết bị di động; màn hình nhỏ hỗ trợ quan sát, chạm chọn ô và điều khiển qua panel Camera.
- Chưa chọn thực thể công trình hoặc cư dân runtime (thuộc các phase sau).
