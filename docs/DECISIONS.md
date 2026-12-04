# Quyết định kỹ thuật

## Đơn giản hóa gameplay · 2026-12-04

- Navigation là dữ liệu dẫn xuất: bỏ cells khỏi snapshot mới và dựng lại khi tải; giữ tương thích save cũ.
- MySQL dùng transaction và khóa world khi ghi revision; không thêm dependency runtime.
- Save cũ không có unlockedBounds giữ toàn bộ đất; làng mới mở 32×32. Generator hiện vẫn sinh nền một lần, chưa lazy-generation từng vùng.

## Gameplay Experience Overhaul & Large World HD Foundation

- **Chuyển định hướng mỹ thuật từ Pixel Art sang High-Resolution Stylized 2D (Non-Pixel Art):** Tắt hoàn toàn `pixelArt`, `roundPixels` và `image-rendering: pixelated`, chuyển sang `Phaser.AUTO` với `antialias: true`, `LINEAR` filtering và tách biệt kích thước ô logic (`32px`) với độ phân giải texture HD (`64px/tile` trên chunk; ảnh nguồn `128px–2048px`).
- **Chunk-based Rendering (`ChunkManager.ts`) cho bản đồ lớn `256×256` / `512×512`:** Chia địa hình thành các chunk `16×16` ô (`1024×1024px` mỗi chunk), chỉ render & gắn các chunk trong camera viewport + 1 chunk đệm, áp dụng LRU eviction (`maxCachedChunks = 40`) và spatial indexing cho vật thể tự nhiên để tránh vượt giới hạn `MAX_TEXTURE_SIZE` WebGL và giữ bộ nhớ texture ổn định dù mở rộng bản đồ.
- **Đặt `256×256` làm bản đồ mặc định, giữ tương thích tuyệt đối với file lưu cũ:** Benchmark thực tế xác nhận `256×256` tạo thế giới trong `~167–229ms`, mô phỏng `~0.01–0.04ms/tick` và A* `< 1ms`; mọi bản đồ đã lưu trước đó giữ nguyên kích thước gốc khi tải lại.
- **Thời gian gameplay cố định `1×` và bảo vệ hàng hóa khi điều khiển NPC trực tiếp:** Gỡ bỏ mọi tua nhanh `2×`/`5×`/`10×`, tự chuẩn hóa save cũ có `gameSpeed !== 1` về `1×`, và từ chối ngắt lệnh NPC đang `TRANSPORTING` khi click di chuyển trực tiếp để bảo toàn 100% hàng hóa vật lý.

## Mega Milestone (Phase 7.1 – 9.2)

- **Mạng điện toàn làng làm gameplay abstraction (Phase 7.2):** Sử dụng cân bằng phát/cầu toàn làng theo mức ưu tiên công trình thay vì kéo dây từng ô, giúp giữ hiệu năng và độ rõ ràng gameplay ở mức MVP.
- **Băm mật khẩu bằng Node.js `crypto.scryptSync` + HttpOnly Cookie Session (Phase 8.1):** Không cần biên dịch native addon trên Windows nhưng vẫn đảm bảo KDF chống brute-force và `timingSafeEqual`; token phiên chỉ lưu dạng HMAC-SHA256 trên server.
- **Ranh giới tin cậy (Trust Boundary):** Server lưu snapshot do client gửi và kiểm tra cấu trúc/checksum/ownership; snapshot single-player không được dùng làm dữ liệu authoritative cho bảng xếp hạng hay giao dịch online.
- **Tách luồng RNG thời tiết khỏi RNG sinh thế giới và dân làng (Phase 9.2):** Lưu `rngSeedState` trực tiếp trong `WeatherState` để đảm bảo save/load không bao giờ reroll chuỗi thời tiết sắp tới.

## Milestone 2 (Phase 4.1 – 6.2)

- **Một nguồn chân lý duy nhất cho tài nguyên (`computeGlobalResourceBalances`).** `VillageState.resources` luôn được tính lại từ tổng tồn kho vật lý (`inventories` loại `storage`) cộng sổ cái phi vật lý (`ledger` cho `coin`/`knowledge`), loại bỏ hoàn toàn nguy cơ lệch số giữa HUD và kho thực.
- **Bảo toàn hàng hóa 100% khi hủy vận chuyển.** Khi `cancelTransportRequest` xảy ra lúc dân làng đang mang hàng trên người, hàng được trả về `ResourceDrop` tại vị trí hiện tại của dân thay vì biến mất hoặc cộng khống.
- **Giữ tương thích ngược cho unit test Phase 2–4.1 qua `SimulationTickOptions`.** Các cờ `enablePhysicalLogistics` và `enableVillageLife` được bật đầy đủ ở client (`bridge.ts`) và bộ test Milestone 2, trong khi các unit test cô lập của Phase 2–4.1 giữ nguyên hành vi kiểm tra không bị nhiễu.
- **Làm tròn 1 chữ số thập phân (`clampNeed1dp`) cho suy giảm nhu cầu.** Tránh mất mát bước suy giảm nhỏ (`< 0.5` mỗi 10 ticks) khi kết hợp hệ số đặc điểm (traits) của dân làng.
- **Dự báo lương thực chỉ tính thực phẩm ăn được.** `getVillageNeedsForecast` tính `cooked_meal` và `rice`, loại trừ `paddy` chưa xay để phản ánh đúng an ninh lương thực thực tế.

## Phase 3.3

- **Thay thế hoàn toàn Temporary Construction Workforce bằng đóng góp NPC thật.** Khi làng có dân làng (`Object.keys(state.villagers).length > 0`), `stepVillageTick` chỉ chấp nhận `WorkContribution` từ các task `IN_PROGRESS` của NPC thực tế; `temporaryWorkforceAdapter` bị vô hiệu hóa để không tồn tại hai nguồn tiến độ song song (chỉ giữ tương thích cho unit test Phase 2.2 không có dân làng).
- **Cộng EXP kỹ năng xây dựng theo lượng công thực tế được chấp nhận.** Gắn EXP với `acceptedDelta` từ Construction System giúp ngăn cộng EXP khi đang di chuyển, đang tạm dừng, hay cộng trùng khi hoàn thành.
- **Job Scheduler không chiếm quyền dân đang chạy lệnh di chuyển thủ công/dev.** `isVillagerEligibleForJob` lọc loại trừ dân đang `MOVING`/`PATH_PENDING` trong lịch tự động; ngược lại, lệnh `Di chuyển tới (Dev)` chủ động gọi `unassignVillagerFromJob` trước để không làm lệch trạng thái assignment.

## Phase 3.2

- **Mô hình thống nhất cho Terrain Movement Cost và tốc độ hiệu dụng.** Chi phí đi vào ô `C` từ `packages/game-data/src/terrain.ts` đồng thời nhân tốc độ di chuyển với `1 / C`, bảo đảm thời gian đi thực tế khớp 100% với tổng chi phí đường đi A* và heuristic Manhattan `* minMovementCost` luôn admissible.
- **Tọa độ logic theo đơn vị ô tách biệt với render pixel.** `VillagerInstance.movement.logicalPosition` dùng đơn vị ô liên tục (`(tx, ty)`), hoàn toàn độc lập với `tileSizePx`/canvas; Phaser chỉ nội suy hiển thị và không bao giờ giữ vị trí authoritative.
- **Cập nhật Navigation Grid theo vùng ảnh hưởng thay vì rebuild toàn bộ.** Chỉ `placeBuilding`, `cancelConstruction` và `demolishBuilding` cập nhật các ô bị ảnh hưởng và tăng `navigation.revision`; dân làng di chuyển không bao giờ làm thay đổi static navigation grid.
- **Chính sách collision avoidance MVP không dùng physics engine.** Dân đang di chuyển được phép đi ngang nhau trên lối hẹp để tránh deadlock; xung đột đích được giải quyết bằng `pathReservations` và chọn ô walkable trống lân cận.

## Phase 3.1

- **Luồng PRNG sinh dân tách biệt hoàn toàn với world generation.** `generateStartingVillagers` dùng seed tổng hợp `['villagers', world.version, world.seed]` để giữ bản đồ sinh ở Phase 1.1 bất biến 100%, đồng thời đảm bảo danh tính và ngoại hình dân làng tất định theo seed.
- **Giữ nguyên 10 `Skill` của Phase 0.2 và mở rộng `VillagerSkillId` thành 12 kỹ năng.** Bổ sung `woodworking` và `healthcare` qua union type `VillagerSkillId` để không phá vỡ validator/test danh mục cũ.
- **Thống nhất mô hình 7 nhu cầu (`VillagerNeeds`, 0–100 cao là tốt).** Tái sử dụng trực tiếp contract từ Phase 0.2, hiển thị `hunger` là _"Độ no"_ và `thirst` là _"Độ đủ nước"_ để tránh hai hệ thang điểm mâu thuẫn.
- **Tích hợp `workforcePool` với `getWorkingAgePopulation` và dọn nhà ở khi phá dỡ.** `VillageState.population` và `workforcePool` phản ánh thực thể dân làng thật; phá dỡ nhà ở tự động chuyển dân sang nhà hoàn chỉnh còn trống và không bao giờ để lại `homeBuildingId` treo.

## Phase 2.2

- **Thống nhất occupancy giữa `BuildingInstance` và `ConstructionSite`.** Mỗi công trường liên kết 1-1 qua `buildingId` và dùng chung một bảng `occupancy`; sức chứa nhà ở/kho chỉ cộng khi `status === 'completed'`.
- **Áp dụng `gameSpeed` một lần tại fixed timestep.** `stepVillageTick` luôn tiến đúng 1 tick để giữ tính tất định; `advanceSimulationTime` nhân `gameSpeed` và giới hạn `maxCatchUpTicksPerFrame = 10`.
- **Tách adapter tạm thời cho nguyên liệu và nhân công.** `instantMaterialDeliveryAdapter` (chờ Phase 4.2 Logistics) và `temporaryWorkforceAdapter` (chờ Phase 3.3 Job System) tách thành contract độc lập để thay thế không phá vỡ lõi thi công.
- **Chính sách hoàn trả khi hủy công trường:** tiêu hao tính theo `floor(required * ratio)`, hoàn trả phần chưa tiêu hao và chặn hủy lặp.

## Phase 2.1

- **Simulation sở hữu toàn bộ logic công trình và số dư tài nguyên.** `VillageState` là nguồn chân lý duy nhất cho `buildings`, `occupancy` (O(1)), `resources`, `housingCapacity` và `storageCapacity`; React và Phaser chỉ đọc và gửi lệnh.
- **Công trình đặt hợp lệ chuyển ngay sang `completed` và phá dỡ không hoàn tài nguyên.** `BuildingStatus` (`planned`, `under_construction`) và `constructionProgress` đã sẵn sàng cho Phase 2.2; phá dỡ chặn làm giảm chỗ ở dưới dân số hoặc xóa kho cuối cùng.
- **Công trình khai thác được phép đặt trên ô deposit tương ứng.** `PROTECTED_RESOURCE` bảo vệ tài nguyên khỏi công trình dân dụng, trong khi `extraction` và `fish_pond` vẫn đặt được trên địa hình deposit/nước cho phép.

## Phase 1.2

- **Camera là trạng thái hiển thị của client.** Toàn bộ logic pan, zoom, bounds, input và selection đặt trong `apps/client/src/game`; `packages/shared` chỉ giữ kiểu hợp đồng, `packages/simulation` không biết đến camera.
- **Vẽ bản đồ theo kích thước thế giới thực và `Phaser.Scale.RESIZE`.** Mỗi ô dùng đúng `world.tileSizePx` trên một `CanvasTexture` tái sử dụng để tọa độ world/tile khớp chính xác khi pan, zoom và đổi kích thước viewport.
- **Tách tiện ích tọa độ và toán camera thành hàm thuần.** Cho phép Node.js chạy unit test trực tiếp mà không cần giả lập Phaser hay DOM.
- **Minimap dùng canvas nhẹ có cache offscreen.** Chỉ vẽ lại địa hình khi `world` đổi; khi camera di chuyển chỉ vẽ lại ảnh cache cùng khung viewport.

## Phase 1.1

- Simulation sở hữu thuật toán và BFS. Catalog, scenario và thông số sinh được truyền qua tham số. Đồng hồ đo thời gian thuộc client để giữ kết quả có thể tái hiện.
- Mỗi ô lưu ID địa hình. Khi cần xét di chuyển hoặc xây dựng, bên đọc kết hợp definition nền với vật thể hiện diện.
- Phiên bản 1 dùng nhiễu nội suy, sông nối hai biên và vùng khởi đầu được san bằng trong bước cuối. Dấu vị trí tương lai tách khỏi danh sách entity.
- Một texture chứa bản đồ tĩnh. Chọn ô chỉ cập nhật lớp viền. Cách này giới hạn số GameObject khi đổi sang bản đồ 64 × 64.

## Phase 0.2

- **ID theo từng danh mục.** Mỗi liên kết chỉ rõ danh mục đích. Kho vật lý và sổ cái là hai chế độ lưu trữ trong định nghĩa tài nguyên.
- **MVP đến cấp 5.** Tier cho phép lọc nội dung trước khi áp dụng các điều kiện cấp làng và công nghệ. Cạnh nâng cấp có thể trỏ sang nội dung tương lai.
- **Đường cung cấp có thể kiểm tra.** Việc xét khả năng lấy nguyên liệu tách khỏi lượng tồn kho theo thời gian. Cách này phát hiện cả xưởng cần chính sản phẩm của nó để xây mà chưa phải chạy mô phỏng kinh tế.
- **Phút game cho công việc, ngày game cho sinh trưởng.** Đồng hồ tick dùng mili giây. Thời gian trong ngày tính từ nửa đêm.
- **TypeScript và Node.js sẵn có.** Module dùng đường dẫn tương đối có phần mở rộng `.ts` để Node chạy test trực tiếp. Registry và validation dùng thư viện chuẩn.

## Phase 0.1

- **Một npm lockfile.** Các workspace được liên kết cục bộ để client và test dùng cùng hợp đồng dữ liệu.
- **Simulation là hàm thuần.** Bên gọi quyết định thời điểm và cấu hình tick. Node.js có thể chạy test mà không cần trình duyệt.
- **Kiểm tra kiểu riêng cho package.** Giới hạn thư viện chuẩn ở ES2023 và tắt tự nạp kiểu môi trường để phát hiện phụ thuộc DOM ngoài ý muốn.
- **Zustand lưu trạng thái hiển thị.** React gửi lựa chọn lưới và nhận trạng thái scene qua cùng một store.
- **Canvas 2D và đồ họa tạo tại chỗ.** Bản minh họa dùng kích thước logic cố định và Scale.FIT. Số đo, màu sắc trong bản vẽ chỉ phục vụ rendering.
- **Hủy game theo frame của Phaser.** Chờ sự kiện destroy trước khi cấp lượt tạo game tiếp theo để remount an toàn.
