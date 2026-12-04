# Lịch sử thay đổi

## 2026-12-04 · Đơn giản hóa gameplay (đang hoàn thiện)

- Mở đất theo cấp, đổi đất/đường miễn phí, đơn giản hóa canh tác, panel tập trung, autosave và repository MySQL.
- Sửa công việc xây dựng mồ côi giữ nhân công. 92 kiểm thử đạt; cloud browser smoke còn cần sửa race. Xem [tiến độ](./SIMPLIFICATION_PROGRESS.md).

## 2026-12-03 · UI & Branding, Gameplay UX & Real Work Simulation Overhaul

- **Workplace & WorkPoint System:** Thêm `packages/shared/src/workplace.ts` và `packages/simulation/src/workplace/system.ts` hỗ trợ `WorkArea`, `WorkPoint`, `resolveBestWorkPoint`, đi lại bên trong ruộng, điểm thi công theo giai đoạn và thoát an toàn `evictVillagersFromSolidBuilding` khi hoàn thiện công trình.
- **Real Workforce Simulation:** Kích hoạt `farming`, `animal_care`, `fishing`, `cooking`, `manufacturing`, `resource_hauling` (`implemented: true`), triển khai `syncWorkplaceJobs` trong `packages/simulation/src/jobs/workplaceProviders.ts`, loại bỏ tự động hóa không cần NPC ở `farming.ts`, `aquaculture.ts` và bỏ `workingAgeCount` trong `production.ts`, đồng bộ kỹ năng theo từng nghề trong `execution.ts`, nâng cấp migration `v2 → v3` trong `snapshot.ts`.
- **UI/UX, Branding & Contextual Controls:** Tích hợp `LangTa_UI_Branding_Pack` (`GameIcon.tsx`, `langta-logo.svg`, `langta-mark.svg`, 41 icon SVG, design tokens trong `App.css`), thay thế toàn bộ emoji trên HUD/rails/menus, nâng cấp `MainMenuModal`, `BuildMenu`, `BuildingInspector` (quản lý nhân công & cảnh báo tắc nghẽn), bổ sung chuột phải giao việc ngữ cảnh (`InputManager.ts`, `WorldScene.ts`, `bridge.ts`), chặn zoom khi cuộn panel, và đồng bộ `VillagerAnimationController` theo `subTaskKind`.
- **Kiểm thử & Tài liệu:** Thêm `tests/simulation/workplace-workforce.test.mjs` (tổng 89/89 tests đạt) cùng 8 tài liệu thiết kế & kiểm toán mới.

## 2026-12-03 · Gameplay Experience Overhaul & Large World HD Foundation

- **Fullscreen Gameplay & HUD Redesign:** Chuyển layout chơi game sang toàn màn hình `100vw × 100vh` (`overflow: hidden`), thêm nút Fullscreen API thực sự, bố trí HUD nổi theo 4 cạnh với tối đa 1 drawer mở cùng lúc, Contextual Inspector góc dưới trái, thanh thu phóng hiển thị `%` + Minimap thu gọn góc dưới phải, và ẩn công cụ Dev sau Developer Mode.
- **Direct NPC Interaction & Camera Overhaul:** Thêm `directMoveSelectedVillager` (click NPC → click ô đất đi được để di chuyển A*, bảo toàn hàng hóa khi `TRANSPORTING`, có vòng tròn đích động) và hỗ trợ kéo chuột trái (`left-mouse drag`, ngưỡng `6px` chống click nhầm) song song chuột giữa & WASD.
- **Chunk-based HD 2D Rendering & Large World:** Triển khai `ChunkManager.ts` (chunk `16×16` ở độ phân giải HD `64px/tile`, camera viewport culling, spatial indexing, incremental chunk dirtying, LRU eviction, lọc `LINEAR`, chồng mép `+0.5px`), nâng cấp `landscape.ts` vẽ địa hình liền mạch không viền ô, tối ưu `Minimap.tsx` `O(MINIMAP_PX²)`, chuyển `config.ts` sang `Phaser.AUTO` (`pixelArt: false`, `antialias: true`, `roundPixels: false`), mở rộng bản đồ mặc định lên **`256×256`** (`[128, 256, 512]`, validator `32..1024`) và nâng cấp `assetManifest.ts` theo quy chuẩn HD Stylized 2D (PNG/WebP/Atlas).
- **Fixed Game Time (`1×`):** Gỡ toàn bộ nút/phím tắt `2×`/`5×`/`10×`, khóa tốc độ gameplay cố định `1×` và tự chuẩn hóa save cũ về `1×` khi tải lại (`snapshot.ts`).
- **Kiểm thử & Tài liệu:** Thêm `tests/simulation/overhaul.test.mjs` (Fixed Time + benchmark `128×128`/`256×256`/`512×512`) và 8 tài liệu mới gồm `docs/art/ART_DIRECTION.md`, `docs/art/ASSET_SPECIFICATIONS.md`, `docs/WORLD_SCALABILITY.md`, `docs/CAMERA_CONTROLS.md`, `docs/HUD_LAYOUT.md`, `docs/FIXED_TIME_POLICY.md`, `docs/GAMEPLAY_EXPERIENCE_OVERHAUL.md`, `docs/GAMEPLAY_OVERHAUL_PROGRESS.md`.

## 2026-12-03 · v0.1.0-beta.1 (Phase 10 & Phase 11)

- **Phase 10.1–10.5:** Thêm hệ thống Social & Friends, Tham quan làng chỉ đọc (`PublicVillageSnapshot`), Server-Authoritative Online Economy & Marketplace nguyên tử (escrow, chống race condition mua trùng hàng cuối, hoàn trả khi hủy), Thương nhân NPC cục bộ chống arbitrage, Hợp tác xã, Sự kiện UTC, Bảng xếp hạng xác minh, Thông báo, Góp ý Beta và SQL migration `002_online_social.sql`.
- **Phase 11.1–11.8:** Bổ sung CSS Design Tokens Cozy Vietnamese, `MainMenuModal` (Độ khó, Đồ họa, Developer Mode), `AudioManager` Web Audio ngũ cung, `AssetManifest`, Tutorial thực tế, 5 chương Local Quests, Sổ tay Làng Ta, `tests/server/online.test.mjs`, `tests/simulation/final-qa.test.mjs` (100-day / 144.000-tick simulation), `.github/workflows/ci.yml` và bộ tài liệu phát hành Beta.

## 2026-12-02 · Mega Milestone (Phase 7.1 – 9.2)

- **Phase 7.1 – 7.2:** Thêm hệ thống phát triển làng 50 cấp, chống trùng EXP, bộ giải mở khóa tập trung, nâng cấp công trình giữ nguyên ID/cư dân/kho, 14 thành tựu, thống kê, cây công nghệ DAG, hàng đợi nghiên cứu, modifier engine, giáo dục (`knowledge`), y tế (`clinic`) và mạng điện toàn làng.
- **Phase 8.1 – 8.2:** Xây dựng backend `apps/server` (Express + TypeScript + `mysql2`), migration `001_initial_schema.sql`, xác thực `scrypt` + HttpOnly cookie, REST `/api/v1` kiểm soát ownership + optimistic concurrency (`409 SAVE_CONFLICT`) + `Idempotency-Key`, SaveSnapshot schema `v2` (migration `v1 → v2`), IndexedDB local save + xuất/nhập JSON và Guest Mode.
- **Phase 9.1 – 9.2:** Thêm 3 vùng miền Việt Nam (`bac_bo`, `trung_bo`, `nam_bo`) với `generateRegionalWorld`, 5 lễ hội truyền thống, thời tiết tất định theo mùa, môi trường & thiên tai có kiểm soát, hiệu ứng mưa Phaser (có nút giảm hiệu ứng) và 3 panel UI (`ProgressionPanel`, `CultureWeatherPanel`, `SaveAccountPanel`).
- Bổ sung `tests/simulation/mega-milestone.test.mjs` (Scenarios A–L gồm mô phỏng 30 ngày / 43.200 ticks), `tests/server/api.test.mjs` và 18 tài liệu thiết kế hệ thống.

## 2026-12-02 · Milestone 2 (Phase 4.1 – 6.2)

- **Phase 4.1:** Thêm hệ thống kho vật lý & sổ cái (`packages/shared/src/inventory.ts`, `packages/simulation/src/inventory/{operations,queries,gathering}.ts`), cấu hình khai thác (`packages/game-data/src/inventory.ts`), bảo vệ phá dỡ kho còn hàng, `InventoryPanel` và nút khai thác trên `TileInspector`.
- **Phase 4.2:** Thêm hệ thống vận chuyển vật lý (`packages/shared/src/logistics.ts`, `packages/simulation/src/logistics/system.ts`) với `ResourceDrop`, `TransportRequest`, bảo toàn hàng hóa khi hủy giữa đường và hiển thị kiện hàng trên `VillagerRenderer`/`VillagerInspector`.
- **Phase 5.1 – 5.3:** Thêm hệ thống nông nghiệp (`farming.ts`), cải tạo đất + thủy sản + chăn nuôi (`aquaculture.ts`), và chuỗi sản xuất làng nghề (`production.ts`) với kiểu dùng chung trong `packages/shared/src/economy.ts`.
- **Phase 6.1 – 6.2:** Thêm lịch làng, lịch sinh hoạt, nhu cầu tiêu thụ lương thực/nước thực (`needs.ts`), hộ gia đình, sức hút làng và nhập cư (`population.ts`), lớp ánh sáng ngày/đêm trên `WorldScene`, cập nhật `TimeControls`, thêm `EconomyPanel` và `PopulationPanel`.
- Bổ sung 13 bộ test mới (`inventory.test.mjs`, `logistics.test.mjs`, `milestone2.test.mjs` gồm kịch bản A–I và mô phỏng 14.400 ticks / 10 ngày game) và 13 tài liệu thiết kế hệ thống Milestone 2.

## 2026-12-02 · Phase 3.3

- Thêm hợp đồng `JobDefinition`, `JobInstance`, `TaskInstance`, `WorkerAssignment`, `WorkReservation`, `WorkContribution`, `WorkerPreference`, `JobSchedulerConfig`, `JobSummary` và 21 job/task domain events trong `packages/shared/src/jobs.ts`; mở rộng `VillagerInstance` và `VillageState`.
- Thêm `jobDefinitions`, `taskDefinitions`, `jobSchedulerConfig` và `defaultWorkerPreference` trong `packages/game-data/src/jobs.ts`.
- Triển khai `stateMachine.ts`, `registry.ts`, `efficiency.ts`, `provider.ts`, `commands.ts`, `scheduler.ts` và `execution.ts` trong `packages/simulation/src/jobs/`; thay thế hoàn toàn Temporary Construction Workforce bằng đóng góp lao động thực tế từ NPC trong `stepVillageTick` và đồng bộ pause/resume/priority/cancel.
- Mở rộng `VillagerRenderer` với hoạt ảnh thi công 4 hướng (`work_*`), xây dựng `JobManagementPanel` (2 tab: Danh sách công việc & Nhân lực/Ưu tiên), thay thế hoàn toàn UI nhân công tạm trong `BuildingInspector` & `ConstructionPanel` bằng nhân công thật, và mở rộng `VillagerInspector`.
- Bổ sung 5 bộ test unit/integration/benchmark (gồm vòng lặp đầy đủ đặt nhà → nhận việc → di chuyển → thi công → hoàn thành → EXP → nhận việc tiếp) tại `tests/simulation/jobs.test.mjs` và tài liệu [JOB_SYSTEM.md](JOB_SYSTEM.md), [TASK_SYSTEM.md](TASK_SYSTEM.md), [WORKFORCE_MANAGEMENT.md](WORKFORCE_MANAGEMENT.md).

## 2026-12-02 · Phase 3.2

- Thêm hợp đồng `NavigationGrid`, `NavigationCell`, `NavigationConfig`, `PathfindingRequest`/`Result`/`Status`, `MovementState`/`Command`/`Target`/`Speed`, `FacingDirection`, `BuildingAccessPoint`, `PathReservation` và 10 movement domain events trong `packages/shared/src/navigation.ts`; bổ sung `movement` trên `VillagerInstance`, `navigation`/`pathQueue`/`pathReservations` trên `VillageState`, `BLOCKED_BY_VILLAGER` trên `PlacementErrorCode` và `'move_target'` trên `InputMode`.
- Thêm `navigationConfig` và `buildingAccessOffsets` trong `packages/game-data/src/navigation.ts`.
- Triển khai `grid.ts` (cập nhật vùng ảnh hưởng + `revision`), `heap.ts` (`BinaryMinHeap`), `astar.ts` (A* 4 hướng theo trọng số, heuristic admissible, `PathCache`), `access.ts` (xoay cổng công trình + fallback chu vi + tiếp cận vật thể tự nhiên), `speed.ts`, `occupancy.ts` (tránh chồng lấn MVP), `commands.ts` và `movement.ts` trong `packages/simulation/src/navigation/`.
- Tích hợp cập nhật `NavigationGrid` trong `placeBuilding`/`cancelConstruction`/`demolishBuilding`, kiểm tra `BLOCKED_BY_VILLAGER` trong `validateBuildingPlacement`, và chạy `stepVillagerMovement` trong `stepVillageTick`.
- Mở rộng `VillagerRenderer` (nội suy mượt, hoạt ảnh 4 hướng `idle_*`/`walk_*`), thêm `PathfindingDebugOverlay`, chế độ `move_target` trong `InputManager`, mục `Di chuyển & Tìm đường (Dev)` trong `VillagerInspector`, overlay dân làng trên `Minimap` và công tắc debug trên thanh công cụ.
- Bổ sung 6 bộ test + benchmark (đối chiếu Dijkstra, 32–128 lưới, 5–500 NPC) tại `tests/simulation/navigation.test.mjs` và tài liệu [PATHFINDING_SYSTEM.md](PATHFINDING_SYSTEM.md), [NPC_MOVEMENT.md](NPC_MOVEMENT.md).

## 2026-12-02 · Phase 3.1

- Thêm hợp đồng `VillagerInstance`, `VillagerSkillId`, `VillagerTraitDefinition`, `LifeStageDefinition`, `NeedThresholds`, `VillagerAppearance`, lệnh và 10 villager domain events trong `packages/shared/src/villagers.ts`; bổ sung `villagers`, `nextVillagerSeq` vào `VillageState` và `VillagerSelection` vào `SelectionTarget`.
- Thêm `villagerDataBundle` (`vietnameseNames`, 4 `lifeStages`, 14 `villagerTraits`, 12 `villagerSkills`, `skillProgressionConfig`, `needThresholds`, `villagerAppearanceCatalog`, `villagerGenerationConfig`) trong `packages/game-data/src/villagers.ts`.
- Triển khai `rules.ts`, `spawn.ts` (BFS fallback), `generator.ts` (PRNG độc lập `['villagers', world.version, world.seed]`), `registry.ts` và `commands.ts` trong `packages/simulation/src/villagers/`; tích hợp đồng bộ `population`/`workforcePool` và chuyển/gỡ nhà ở khi phá dỡ trong `packages/simulation/src/buildings/commands.ts`.
- Triển khai `VillagerRenderer`, ưu tiên chọn `Villager > Building > Tile` trong `WorldScene`, cập nhật `ResourceHud` dùng dân số thật, thêm `VillagerInspector` và `VillagerPanel` (Danh sách dân cư & Nghề nghiệp).
- Bổ sung 6 bộ test dân làng (gồm benchmark 5/50/100/500 dân) tại `tests/simulation/villagers.test.mjs` và tài liệu [VILLAGER_SYSTEM.md](VILLAGER_SYSTEM.md).

## 2026-12-02 · Phase 2.2

- Thêm hợp đồng `ConstructionSite`, `ConstructionStatus`, `ConstructionPriority`, `ConstructionConfig`, `ConstructionSummary`, `ConstructionTask` và 12 construction domain events trong `packages/shared/src/construction.ts`.
- Thêm `constructionConfig` trong `packages/game-data/src/construction.ts`.
- Triển khai Construction state machine, temporary material/workforce adapters, Construction Queue (ưu tiên + phân bổ tự động), Pause/Resume/Cancel có hoàn trả tỷ lệ, và fixed-timestep simulation tick (`0/1×/2×/5×/10×`) trong `packages/simulation/src/construction/`.
- Mở rộng `BuildingRenderer` với 6 giai đoạn hình ảnh thi công + thanh tiến độ; thêm `TimeControls`, `ConstructionPanel`, Construction Inspector và `optimizeDeps.exclude` trong `apps/client/vite.config.ts`.
- Bổ sung 7 bộ test thi công tại `tests/simulation/construction.test.mjs` và tài liệu [CONSTRUCTION_SYSTEM.md](CONSTRUCTION_SYSTEM.md).

## 2026-12-02 · Phase 2.1

- Thêm mô hình `BuildingInstance`, `VillageState`, `PlacementRequest`/`Result`/`Error`, `DemolitionRequest`/`Result` và domain events trong `packages/shared/src/buildings.ts`.
- Triển khai Building Registry (occupancy O(1)), tính footprint/xoay 4 hướng, placement validation đa lỗi, placement/demolition commands và nền tảng số dư tài nguyên tạm thời trong `packages/simulation/src/buildings/`.
- Triển khai `BuildingRenderer`, ghost placement preview xanh/đỏ, phím tắt `B`/`R`/`X`/`Esc` và ưu tiên chọn công trình trong `apps/client/src/game/`.
- Bổ sung `ResourceHud`, `BuildMenu`, `BuildingInspector`, unit test tại `tests/simulation/buildings.test.mjs` và tài liệu [BUILDING_SYSTEM.md](BUILDING_SYSTEM.md).

## 2026-12-02 · Phase 1.2

- Thêm hợp đồng tọa độ, camera và selection trong `packages/shared/src/camera.ts`.
- Triển khai `CameraController`, `InputManager`, tiện ích tọa độ/toán camera thuần và cấu hình mặc định trong `apps/client/src/game/`.
- Chuyển `WorldScene` sang vẽ ở kích thước thế giới thực (`tileSizePx`), dùng `Phaser.Scale.RESIZE`, tách lớp hover và selection tái sử dụng, và dọn toàn bộ listener khi đóng cảnh.
- Bổ sung `CameraControls`, `TileInspector`, `Minimap` (cache địa hình offscreen), unit test tại `tests/integration/camera-input.test.mjs` và tài liệu [CAMERA_INPUT.md](CAMERA_INPUT.md).

## 2026-12-02 · Phase 1.1

- Thêm bộ sinh bản đồ phiên bản 1, RNG theo seed, dữ liệu vật thể, nguồn tài nguyên và vị trí khởi đầu theo scenario.
- Bổ sung validator không gian, BFS, batch 100 seed và test tái hiện bản đồ theo phiên bản.
- Thay bản vẽ làng tĩnh bằng bản đồ sinh từ simulation. Thêm điều khiển seed, kích thước, lớp hiển thị, thống kê và thông tin ô.
- Review Phase 1.1: gia cố `validateWorldInputs` trước cấu hình thiếu/sai kiểu lồng nhau, làm gọn thông báo lỗi seed trong `generateWorld`, bảo vệ khóa texture trong `WorldScene`, thêm `type="button"` ở `App.tsx` và mở rộng test cho seed biên, cấu hình lỗi và vùng khởi đầu bị cô lập.

## 2026-12-02 · Phase 0.2

- Bổ sung 10 danh mục, scenario 5 dân, cấu hình thời gian và 50 cấp làng. Bổ sung đồ đan lát cho đầu ra của xưởng tre.
- Tách definition và instance trong shared. Thêm registry, kiểm tra nguồn cung, điều kiện mở khóa, vòng phụ thuộc và tính hợp lệ của scenario.
- Mở rộng bộ test Node.js với dữ liệu hợp lệ và các trường hợp cố tình sai. Bổ sung tài liệu danh mục, cân bằng và chuỗi sản xuất.
- Review Phase 0.2: sửa `allowedTerrain` cho 4 chuồng chăn nuôi, sửa nghịch lý chi phí nâng cấp `three_bay_house`, đồng bộ điều kiện công nghệ `crop_rotation` cho `sugarcane`, bổ sung kiểm tra nước/bảo trì/tier trong `reachability.ts`, thêm kiểm tra trùng lặp và cạnh phụ thuộc `animals.housingIds` trong `validation.ts`, bổ sung unit test tương ứng và chuẩn hóa tiêu đề [DECISIONS.md](DECISIONS.md).

## 2026-12-02 · Phase 0.1

- Hoàn thiện npm workspaces và cấu hình TypeScript strict, ESLint, Prettier.
- Tích hợp ba scene Phaser với React StrictMode, canvas responsive và công tắc lưới qua Zustand.
- Thêm hợp đồng simulation, cấu hình tick, danh mục dữ liệu và kiểm thử đầu tiên.
- Tạo cấu trúc dự phòng cho server, database, kiểm thử và tài liệu dự án.
- Review Phase 0.1: sửa lỗi cấu hình ESLint không kích hoạt plugin React ở `apps/client`, gia cố vòng đời `lifecycle.ts` / `WorldScene.ts`, đồng bộ strict flags trong `tsconfig.packages.json`, bỏ `devDependencies` trùng lặp và dọn tài nguyên mẫu Vite dư thừa.
