# Tiến độ · 2026-12-03

## Đơn giản hóa gameplay · đang thực hiện 2026-12-04

Typecheck/lint/build và 92 kiểm thử đạt. Cloud browser smoke chưa đạt; xem [tiến độ chi tiết](./SIMPLIFICATION_PROGRESS.md). Chưa commit/push/deploy.

## UI & Branding, Gameplay UX & Real Work Simulation Overhaul · Hoàn thành

TypeScript strict (packages + client + server), ESLint, Prettier, `assets:validate` (`0` cảnh báo), production build và **89/89 tests** (bao gồm bộ kiểm thử mới `tests/simulation/workplace-workforce.test.mjs`) đều đạt.

- **Unified Workplace & WorkPoint System (`packages/shared/src/workplace.ts`, `packages/simulation/src/workplace/system.ts`):** Phân loại `WorkArea` (ruộng, công trường theo giai đoạn, chuồng trại, ao cá bờ khô, xưởng), cho phép nông dân đi vào trong ô ruộng, thợ xây bước vào công trường giai đoạn móng/khung và tự thoát an toàn ra `safeExitTile` khi công trình hoàn thiện (`evictVillagersFromSolidBuilding`).
- **Real Farming, Animal, Aquaculture & Production Job Systems:** Bật `farming`, `animal_care`, `fishing`, `cooking`, `manufacturing`, `resource_hauling` (`implemented: true`) trong `packages/game-data/src/jobs.ts`; triển khai `syncWorkplaceJobs` trên cùng Job Scheduler & bể nhân lực chung; loại bỏ hoàn toàn tự động gieo/tưới/thu hoạch không cần NPC trong `farming.ts`/`aquaculture.ts` và bỏ công thức `workingAgeCount` trong `production.ts`.
- **Save Schema v3 (`snapshot.ts`):** Nâng cấp migration `v1/v2 → v3` bảo toàn tài nguyên, cây trồng và mẻ sản xuất dở dang mà không trừ lặp nguyên liệu hay trùng công việc.
- **UI & Branding (`LangTa_UI_Branding_Pack`), Contextual Input & Animation Sync:** Tích hợp `langta-logo.svg`, `langta-mark.svg`, 41 icon SVG qua `GameIcon.tsx` và bộ token màu rustic Việt Nam (`App.css`); thiết kế lại `MainMenuModal` (ẩn Dev Mode khỏi màn hình chính, thêm Danh sách làng), tinh gọn `BuildMenu` tự thu gọn khi chọn đặt, nâng cấp `BuildingInspector` với quản lý nhân công & cảnh báo tắc nghẽn, thêm chuột phải giao việc ngữ cảnh khi chọn dân làng, và đồng bộ `VillagerAnimationController` theo `task.subTaskKind`.
- **Tài liệu mới:** [GAMEPLAY_INTERACTION_AUDIT.md](GAMEPLAY_INTERACTION_AUDIT.md), [UI_UX_OVERHAUL.md](UI_UX_OVERHAUL.md), [WORKPLACE_SYSTEM.md](WORKPLACE_SYSTEM.md), [WORKPOINT_NAVIGATION.md](WORKPOINT_NAVIGATION.md), [FARMING_JOB_SYSTEM.md](FARMING_JOB_SYSTEM.md), [PRODUCTION_WORKFORCE.md](PRODUCTION_WORKFORCE.md), [docs/art/UI_BRANDING_INTEGRATION.md](art/UI_BRANDING_INTEGRATION.md), [UI_GAMEPLAY_OVERHAUL_PROGRESS.md](UI_GAMEPLAY_OVERHAUL_PROGRESS.md).

## Gameplay Experience Overhaul & Large World HD Graphics · Hoàn thành

TypeScript strict (packages + client + server), ESLint, Prettier, production build và **85/85 tests** (gồm Fixed Game Time legacy save normalization và Large World benchmarks `128×128`, `256×256`, `512×512`) đều đạt. Browser E2E Smoke Tests trên `http://localhost:5173/` đạt `0` lỗi console và `0` lỗi mạng.

- **Fullscreen Gameplay & HUD Redesign:** Canvas Phaser `100vw × 100vh` không thanh cuộn, tích hợp Fullscreen API, HUD nổi quanh 4 cạnh, tối đa 1 drawer quản lý mở cùng lúc, Contextual Inspector góc dưới trái, Minimap + chỉ số zoom `%` góc dưới phải, công cụ phát triển ẩn sau Developer Mode.
- **Direct NPC Interaction & Camera Overhaul:** Click chọn dân làng → click thẳng ô đất đi được để di chuyển A* (có vòng đánh dấu đích, bảo vệ hàng hóa khi `TRANSPORTING`), kéo chuột trái pan camera với ngưỡng `6px` chống click/đặt nhầm, zoom con lăn bám con trỏ mượt mà.
- **Large World (`256×256` mặc định) & Chunk-based HD 2D Rendering:** Xây dựng `ChunkManager.ts` (chunk `16×16` HD `64px/tile`, camera viewport culling, spatial indexing, incremental updates, LRU cache, lọc `LINEAR`), địa hình liền mạch không viền ô (`paintLandscapeChunk`), tối ưu `Minimap.tsx` `O(MINIMAP_PX²)`, hỗ trợ preset `[128, 256, 512]` (validator mở tới `1024`), nâng cấp `AssetManifest` cho tài nguyên HD Stylized 2D (PNG/WebP/Atlas).
- **Fixed Game Time (`1×`):** Gỡ bỏ toàn bộ điều khiển tua nhanh `2×`/`5×`/`10×`, tự chuẩn hóa save cũ về `1×`.
- **Tài liệu mới:** [GAMEPLAY_EXPERIENCE_OVERHAUL.md](GAMEPLAY_EXPERIENCE_OVERHAUL.md), [CAMERA_CONTROLS.md](CAMERA_CONTROLS.md), [HUD_LAYOUT.md](HUD_LAYOUT.md), [WORLD_SCALABILITY.md](WORLD_SCALABILITY.md), [FIXED_TIME_POLICY.md](FIXED_TIME_POLICY.md), [docs/art/ART_DIRECTION.md](art/ART_DIRECTION.md), [docs/art/ASSET_SPECIFICATIONS.md](art/ASSET_SPECIFICATIONS.md), [GAMEPLAY_OVERHAUL_PROGRESS.md](GAMEPLAY_OVERHAUL_PROGRESS.md).

## Final Milestone — Phase 10 & Phase 11 (`v0.1.0-beta.1`) · Hoàn thành

TypeScript strict (packages + client + server), ESLint, Prettier, production build và **83/83 tests** (gồm **100-day / 144.000-tick simulation** và Phase 10 concurrent marketplace/social/cooperative/security HTTP tests) đều đạt. Browser E2E Smoke Tests đạt **5/5 nhóm** với 0 lỗi console/page (đã sửa thêm wrap header ở màn hình 375px).

- **Phase 10 (10.1–10.5):** Triển khai `packages/shared/src/online.ts`, `packages/simulation/src/economy/merchant.ts` (Thương nhân NPC cục bộ chống arbitrage), `apps/server/src/database/migrations/002_online_social.sql` và `apps/server/src/modules/online.ts` (Hồ sơ công khai, Bạn bè, Tham quan làng chỉ đọc, Kinh tế Online tách biệt, Chợ giao thương nguyên tử chống mua trùng hàng cuối, Quà tặng bạn bè, Hợp tác xã, Sự kiện UTC, Bảng xếp hạng xác minh, Thông báo, Góp ý Beta).
- **Phase 11 (11.1–11.8):** Thiết kế lại giao diện Cozy Vietnamese với CSS Design Tokens (`App.css`), `MainMenuModal` (Độ khó thực sự tác động simulation, Âm thanh Web Audio ngũ cung `audioManager.ts`, Đồ họa `low`/`medium`/`high`, Developer Mode), `CommunityPanel`, `GuidePanel` (Tutorial thực tế, 5 chương Local Quests, Sổ tay Làng Ta), `assetManifest.ts`, GitHub Actions CI (`.github/workflows/ci.yml`) và toàn bộ tài liệu phát hành Beta.
- **Trạng thái phát hành:** `BETA_CANDIDATE_WITH_BLOCKERS` (chưa chạy live MySQL migration vì máy local chưa cài MySQL server; đồ họa/nhạc đang dùng procedural/synthesized nguyên bản).

## Mega Milestone (Phase 7.1 – 9.2) · Hoàn thành

TypeScript strict (packages + client + server), ESLint, Prettier, build và toàn bộ **80 test Node.js** đều đạt (gồm Scenarios A–L, mô phỏng **30 ngày / 43.200 ticks** và HTTP/Auth/Cloud Save/Conflict/Security server tests). Kiểm thử trình duyệt đạt **6/6 nhóm** với 0 lỗi console/page.

- **Phase 7.1 — Village Progression:** Triển khai `packages/shared/src/progression.ts`, `packages/game-data/src/progressionData.ts`, `packages/simulation/src/progression/{unlocks,system}.ts` (50 cấp làng, chống trùng EXP, bộ giải mở khóa tập trung, nâng cấp công trình giữ nguyên ID/cư dân/kho qua thi công thực, 14 thành tựu chống nhận trùng thưởng, thống kê làng).
- **Phase 7.2 — Research & Technology:** Triển khai `packages/simulation/src/research/system.ts` (kiểm tra chu trình DAG, hàng đợi nghiên cứu, `getEffectiveModifier` chống cộng trùng, giáo dục tạo `knowledge` thực tại Trường làng, chăm sóc sức khỏe tại Trạm y tế, mạng điện toàn làng tiêu thụ nhiên liệu thực).
- **Phase 8.1 — Backend & Database:** Xây dựng workspace `apps/server` (Express + TypeScript + `mysql2`), `.env.example`, migration SQL `001_initial_schema.sql` + CLI (`db:migrate`, `db:status`, `db:seed`), xác thực cookie `HttpOnly` + `scrypt`, rate limiting, CORS chặt, REST `/api/v1` có kiểm tra quyền sở hữu và `apiClient.ts` + Guest Mode trên client.
- **Phase 8.2 — Save & Load:** Triển khai `packages/simulation/src/persistence/snapshot.ts` (schema `v2`, checksum FNV-1a, migration `v1 → v2`, kiểm tra toàn vẹn & chống prototype pollution, khôi phục tái dựng `NavigationGrid` + số dư), `localSaveDb.ts` (IndexedDB + xuất/nhập JSON), optimistic concurrency `409 SAVE_CONFLICT` + `Idempotency-Key` và chính sách Offline Paused.
- **Phase 9.1 — Vietnamese Culture:** Triển khai `packages/game-data/src/cultureData.ts`, `packages/simulation/src/culture/system.ts` và `generateRegionalWorld` cho 3 vùng miền (`Bắc Bộ`, `Trung Bộ`, `Nam Bộ`) và 5 lễ hội truyền thống theo lịch giả lập của game (tiêu thụ tài nguyên thực, chống trùng thưởng theo năm).
- **Phase 9.2 — Weather & Seasons:** Triển khai `packages/simulation/src/weather/system.ts` (luồng RNG thời tiết độc lập tất định, mùa vụ theo `GameCalendar`, dự báo 5 ngày, mưa tăng độ ẩm ruộng, thiên tai có kiểm soát với 4 mức độ, ô nhiễm/chất lượng nước/ứng phó môi trường, hiệu ứng mưa có nút giảm hiệu ứng trong `WorldScene.ts`).
- **Lỗi phát hiện & đã sửa khi tự kiểm thử:** `syncConstructionJobs` bỏ qua công trường có `building.status === 'completed'` khiến công trường nâng cấp chưa được giao việc → đã bổ sung nhận diện `isUpgradeSite` trong `packages/simulation/src/jobs/provider.ts`.

## Milestone 2 (Phase 4.1 – 6.2) · Hoàn thành

TypeScript strict, ESLint, Prettier, build và toàn bộ **74 test Node.js** đều đạt (14 `game-data`, 6 `camera-input`, 6 `buildings`, 7 `construction`, 3 `inventory`, 2 `logistics`, 8 `milestone2` gồm mô phỏng 10 ngày / 14.400 ticks, 5 `jobs`, 6 `navigation`, 6 `villagers`, 2 `clock`, 9 `world`). Vite build hoàn thành trong ~416 ms (vẫn còn cảnh báo kích thước chunk Phaser ~475 kB gzip).

- **Phase 4.1 — Resources & Inventory:** Thêm hợp đồng kho vật lý & sổ cái (`packages/shared/src/inventory.ts`), thao tác nguyên tử (`operations.ts`), nguồn chân lý duy nhất `computeGlobalResourceBalances` (`queries.ts`), khai thác tài nguyên tự nhiên/mỏ (`gathering.ts`), bảo vệ `STORAGE_NOT_EMPTY`, `InventoryPanel` và nút khai thác trong `TileInspector`.
- **Phase 4.2 — Logistics System:** Thêm `packages/shared/src/logistics.ts` và `packages/simulation/src/logistics/system.ts` vận hành vòng lặp `ResourceDrop` / kho → lấy hàng vào kho cá nhân dân làng → vận chuyển → giao hàng vào kho/công trường; bảo toàn 100% hàng hóa khi hủy vận chuyển giữa đường; hiển thị kiện hàng trên `VillagerRenderer` và `VillagerInspector`.
- **Phase 5.1 — Farming System:** Triển khai `packages/simulation/src/economy/farming.ts` với vòng đời `EMPTY → READY_TO_PLANT → PLANTED → GROWING → READY_TO_HARVEST`, khấu trừ hạt giống & nước tưới thực, thu hoạch qua Logistics.
- **Phase 5.2 — Aquaculture, Terraforming & Animal Husbandry:** Triển khai `packages/simulation/src/economy/aquaculture.ts` hỗ trợ cải tạo đất (`dig_pond`/`fill_pond`/`build_dirt_road`/`clear_object` cập nhật `navigation.revision`), nuôi cá ao (`fish_pond` → `fish`) và chuồng trại (`chicken_coop`/`duck_pen`/`pig_pen`/`cattle_shed` → `egg`/`meat`...).
- **Phase 5.3 — Production Chains & Craft Villages:** Triển khai `packages/simulation/src/economy/production.ts` với 4 chế độ lệnh (`ONCE`, `FIXED_QUANTITY`, `REPEAT`, `MAINTAIN_STOCK`), khấu trừ nguyên liệu 1 lần mỗi mẻ, tạo sản phẩm chính & phụ phẩm (`rice` + `rice_bran`, `brick`...) và xuất hàng qua Logistics.
- **Phase 6.1 — Time, Daily Schedule & Villager Needs:** Triển khai `packages/simulation/src/economy/needs.ts` với lịch ngày/tháng/năm (`computeGameCalendar`), 4 khung ngày (`dawn`/`day`/`dusk`/`night`), 5 khung sinh hoạt, tiêu thụ lương thực (`cooked_meal`/`rice`) & `water` thực từ kho, lớp ánh sáng ngày/đêm dịu trên `WorldScene`, và `getVillageNeedsForecast` loại trừ thóc chưa xay (`paddy`).
- **Phase 6.2 — Housing, Households & Population:** Triển khai `packages/simulation/src/economy/population.ts` với `syncHouseholds`, tự động phân bổ nhà ở, điểm sức hút làng (`computeVillageAttractiveness`), và cơ chế sinh/duyệt/từ chối `ImmigrationCandidate`.
- **Giao diện Client & Browser Smoke Tests:** Tạo `InventoryPanel`, `EconomyPanel` (3 tab: Vận chuyển, Nông & Chăn nuôi, Sản xuất), `PopulationPanel`, cập nhật `TimeControls` theo lịch làng, `VillagerRenderer`, `WorldScene` và `App`. Kiểm thử trình duyệt tại `http://localhost:5173/` (desktop 1280×800, tốc độ 5×, mở toàn bộ panel, regenerate seed `m2-smoke`, responsive 375×812) đạt 0 lỗi console, 0 lỗi trang.
- **Lỗi phát hiện & đã sửa khi tự kiểm thử:** `clampNeedValue` làm tròn số nguyên khiến mức suy giảm đói/khát `< 0.5` mỗi 10 ticks bị mất — đã sửa bằng `clampNeed1dp` (1 chữ số thập phân) và cân bằng tốc độ suy giảm trong `packages/simulation/src/economy/needs.ts`.
- Chi tiết tại [INVENTORY_SYSTEM.md](INVENTORY_SYSTEM.md), [RESOURCE_GATHERING.md](RESOURCE_GATHERING.md), [LOGISTICS_SYSTEM.md](LOGISTICS_SYSTEM.md), [FARMING_SYSTEM.md](FARMING_SYSTEM.md), [TERRAFORMING_SYSTEM.md](TERRAFORMING_SYSTEM.md), [AQUACULTURE_SYSTEM.md](AQUACULTURE_SYSTEM.md), [ANIMAL_SYSTEM.md](ANIMAL_SYSTEM.md), [PRODUCTION_SYSTEM.md](PRODUCTION_SYSTEM.md), [TIME_SYSTEM.md](TIME_SYSTEM.md), [NEEDS_SYSTEM.md](NEEDS_SYSTEM.md), [DAILY_SCHEDULE.md](DAILY_SCHEDULE.md), [HOUSING_SYSTEM.md](HOUSING_SYSTEM.md) và [POPULATION_SYSTEM.md](POPULATION_SYSTEM.md).

## Phase 3.3 · Hoàn thành

TypeScript strict, ESLint, Prettier, build và toàn bộ 61 test Node.js đều đạt (14 `game-data`, 6 `camera-input`, 6 `buildings`, 7 `construction`, 5 `jobs`, 6 `navigation`, 6 `villagers`, 2 `clock`, 9 `world`). Vite vẫn cảnh báo kích thước chunk client chứa Phaser (~457 kB gzip).

- Bổ sung hợp đồng `JobDefinition`, `JobInstance`, `TaskInstance`, `WorkerAssignment`, `WorkReservation`, `WorkContribution`, `WorkerPreference`, `JobSchedulerConfig`, `JobSummary` và 21 domain events trong `packages/shared/src/jobs.ts`; mở rộng `VillagerInstance` và `VillageState`.
- Thêm `jobDefinitions` (`construction` hoạt động + 6 định nghĩa mở rộng Phase 4+), `taskDefinitions`, `jobSchedulerConfig` và `defaultWorkerPreference` trong `packages/game-data/src/jobs.ts`.
- Triển khai `stateMachine.ts`, `registry.ts`, `efficiency.ts`, `provider.ts`, `commands.ts`, `scheduler.ts` và `execution.ts` trong `packages/simulation/src/jobs/`; **thay thế hoàn toàn Temporary Construction Workforce** bằng đóng góp thực tế từ NPC trong `stepVillageTick` theo thứ tự cập nhật tất định.
- Mở rộng `VillagerRenderer` (hoạt ảnh thi công 4 hướng `work_*`), tạo `JobManagementPanel` (2 tab: Danh sách công việc & Nhân lực/Ưu tiên), thay thế toàn bộ UI nhân công tạm trong `BuildingInspector` & `ConstructionPanel` bằng nhân công thật và mở rộng `VillagerInspector`.
- Sửa 2 lỗi phát hiện khi kiểm thử: (1) `isVillagerEligibleForJob` lọc loại trừ dân đang `MOVING`/`PATH_PENDING` trong lịch tự động để Job Scheduler không chiếm quyền lệnh di chuyển thủ công/dev; (2) cập nhật `tests/simulation/villagers.test.mjs` hoàn thành nhà tranh thứ 3 bằng nhân công thật thay vì temporary workforce.
- Benchmark Node.js (64×64, 3 công trường): Job Scheduler + Movement + Work Execution đạt ~0,53–0,75 ms/tick cho 50–250 NPC.
- Browser smoke tests trên `http://localhost:5173/` đạt 4/4 nhóm (mở `Quản lý công việc` & `Nhân lực & Ưu tiên`, đặt `Nhà tranh` tự động nhận việc → đi tới công trường → thi công hoàn thành tăng `Dân số 5/9` → `Hồ Lan Hạnh` nhận `59/75` EXP xây dựng → về `Đang chờ việc`, đặt `Giếng làng` hiển thị `2.27 công/tick` + pause/resume/hủy sạch, regenerate `job-regen-33`, responsive 375 px và StrictMode remount `PASS`, 0 lỗi console).
- Chi tiết tại [JOB_SYSTEM.md](JOB_SYSTEM.md), [TASK_SYSTEM.md](TASK_SYSTEM.md) và [WORKFORCE_MANAGEMENT.md](WORKFORCE_MANAGEMENT.md).

## Phase 3.2 · Hoàn thành

TypeScript strict, ESLint, Prettier, build và toàn bộ 56 test Node.js đều đạt (14 `game-data`, 6 `camera-input`, 6 `buildings`, 7 `construction`, 6 `navigation`, 6 `villagers`, 2 `clock`, 9 `world`). Vite vẫn cảnh báo kích thước chunk client chứa Phaser (~445 kB gzip).

- Bổ sung hợp đồng Navigation, Pathfinding, Movement (`NavigationGrid`, `NavigationCell`, `NavigationConfig`, `PathfindingResult`, `MovementState`, `MovementCommand`, `FacingDirection`, `BuildingAccessPoint`, `PathReservation` và 10 movement domain events) trong `packages/shared/src/navigation.ts`; thêm `BLOCKED_BY_VILLAGER` vào `PlacementErrorCode` và `'move_target'` vào `InputMode`.
- Thêm `navigationConfig` và `buildingAccessOffsets` trong `packages/game-data/src/navigation.ts`.
- Triển khai `grid.ts`, `heap.ts` (`BinaryMinHeap`), `astar.ts` (A* 4 hướng theo trọng số, heuristic admissible, `PathCache`), `access.ts` (xoay cổng công trình + chu vi + vật thể tự nhiên), `speed.ts`, `occupancy.ts` (tránh chồng lấn MVP), `commands.ts` và `movement.ts` trong `packages/simulation/src/navigation/`; tích hợp cập nhật vùng ảnh hưởng vào `placeBuilding`/`cancelConstruction`/`demolishBuilding` và chạy `stepVillagerMovement` trong `stepVillageTick`.
- Mở rộng `VillagerRenderer` (nội suy mượt + hoạt ảnh 4 hướng `idle_*`/`walk_*`), thêm `PathfindingDebugOverlay` (1 `Graphics` tái sử dụng, tắt mặc định), chế độ `move_target`, mục `Di chuyển & Tìm đường (Dev)` trong `VillagerInspector` và marker dân làng trên `Minimap`.
- Sửa 1 lỗi phát hiện trong unit test: `computeEffectiveMovementSpeed` ưu tiên `config.baseMovementSpeed` thay vì giá trị khởi tạo cố định trên `villager.movement.baseSpeed`.
- Benchmark Node.js: A* mất ~1,9–2,4 ms (32–64) và ~6,8–9,1 ms (128×128); movement tick mất ~0,05 ms/tick (5 NPC) đến ~0,50–0,79 ms/tick (500 NPC).
- Browser smoke tests trên `http://localhost:5173/` đạt 4/4 nhóm (Debug overlays `Nav Rev: 1`, `Di chuyển tới (Dev)` + `10×` đi tới đích `ARRIVED`, `Pause` đóng băng tọa độ + `Hủy di chuyển`, đặt `Giếng làng` tăng `Nav Rev: 2` + đi tới công trường, regenerate `nav-regen-32`, responsive 375 px và StrictMode remount `PASS`, 0 lỗi console).
- Chi tiết tại [PATHFINDING_SYSTEM.md](PATHFINDING_SYSTEM.md) và [NPC_MOVEMENT.md](NPC_MOVEMENT.md).

## Phase 3.1 · Hoàn thành

TypeScript strict, ESLint, Prettier, build và toàn bộ 50 test Node.js đều đạt (14 `game-data`, 6 `camera-input`, 6 `buildings`, 7 `construction`, 6 `villagers`, 2 `clock`, 9 `world`). Vite vẫn cảnh báo kích thước chunk client chứa Phaser (~435 kB gzip).

- Bổ sung hợp đồng dân làng (`VillagerInstance`, `VillagerSkillId`, traits, life stages, needs thresholds, appearance, commands và 10 domain events) trong `packages/shared/src/villagers.ts`; tích hợp `villagers`, `nextVillagerSeq` vào `VillageState` và `VillagerSelection` vào `SelectionTarget`.
- Thêm `villagerDataBundle` trong `packages/game-data/src/villagers.ts`: kho tên tiếng Việt (16 họ + tên đệm/tên gọi theo giới tính/trung tính), 4 giai đoạn sống, 14 tính cách (8 tích cực, 6 tiêu cực có xung khắc đối xứng & modifier), 12 kỹ năng (`woodworking`, `healthcare` mở rộng trên 10 `Skill` Phase 0.2), ngưỡng nhu cầu và bảng ngoại hình nông thôn Việt Nam.
- Triển khai `rules.ts`, `spawn.ts` (BFS fallback không chồng/không đặt trên nước/vật cản), `generator.ts` (PRNG độc lập `['villagers', world.version, world.seed]`), `registry.ts` và `commands.ts` trong `packages/simulation/src/villagers/`; đồng bộ `population` & `workforcePool` với Villager Registry và tự động chuyển/gỡ nhà ở khi `demolishBuilding`.
- Triển khai `VillagerRenderer` (nhân vật thủ tục nón lá/khăn rằn/áo bà ba, hover & selection ring, nhãn nổi), ưu tiên chọn `Villager > Building > Tile` trong `WorldScene`, cập nhật `ResourceHud` dùng dân số thật, thêm `VillagerInspector` và `VillagerPanel` (2 tab: Danh sách dân cư & Nghề nghiệp).
- Kiểm thử mở rộng tại `tests/simulation/villagers.test.mjs` xác minh tính tất định trên 25 seed, quy tắc trait/skill/need/occupation/housing/demolition và khả năng chịu tải 5/50/100/500 dân.
- Browser smoke tests trên `http://localhost:5173/` đạt 4/4 nhóm (HUD `Dân số 5/6 · Chỗ trống 1 · Lao động 5 · Hạnh phúc TB 65`, Villager Panel tìm kiếm/lọc/tab Nghề nghiệp 16 nghề, Villager Inspector chân dung/7 nhu cầu/12 kỹ năng/đổi nghề/bỏ & gán lại nhà ở/tập trung camera, regression đặt Giếng làng + regenerate seed mới + responsive 375 px + 4 lần StrictMode remount `PASS`, 0 lỗi console).
- Chi tiết tại [VILLAGER_SYSTEM.md](VILLAGER_SYSTEM.md).

## Phase 2.2 · Hoàn thành

TypeScript strict, ESLint, Prettier, build và toàn bộ 44 test Node.js đều đạt (14 `game-data`, 6 `camera-input`, 6 `buildings`, 7 `construction`, 2 `clock`, 9 `world`). Vite vẫn cảnh báo kích thước chunk client chứa Phaser (~425 kB gzip).

- Bổ sung hợp đồng thi công và 12 domain events trong `packages/shared/src/construction.ts`; thêm cấu hình tập trung `constructionConfig` trong `packages/game-data/src/construction.ts`.
- Triển khai `stateMachine.ts`, `adapters.ts` (material delivery & temporary workforce contracts), `queue.ts`, `commands.ts` và `tick.ts` (fixed timestep, áp dụng `gameSpeed` một lần, giới hạn catch-up ticks) trong `packages/simulation/src/construction/`.
- Cập nhật `placeBuilding` tạo công trình `under_construction` + `ConstructionSite`, chỉ kích hoạt `housingCapacity`/`storageCapacity` khi hoàn thành; starting buildings giữ `completed`.
- Mở rộng `BuildingRenderer` vẽ 6 giai đoạn thi công (0%, 1–25%, 26–50%, 51–75%, 76–99%, 100%) kèm thanh tiến độ và trạng thái; thêm `TimeControls`, `ConstructionPanel` và mở rộng `BuildingInspector` thành Construction Inspector.
- Sửa 2 lỗi phát hiện khi tự kiểm thử: (1) công trường có `workerCapacity < defaultWorkerCapacity` (`well`) dùng `Math.max` để có tối thiểu 2 chỗ nhân công xây dựng; (2) thêm `optimizeDeps.exclude` cho workspace packages trong `apps/client/vite.config.ts` để Vite dev không cache module barrel cũ.
- Browser smoke tests trên `http://localhost:5173/` đạt 5/5 nhóm (đặt công trường giữ Chỗ ở 6, phân bổ nhân công, ưu tiên, pause/resume công trường & game, tốc độ `10×` hoàn thành tăng Chỗ ở `6 → 9`, hủy công trường hoàn trả `Đá +8, Tre +2`, regenerate world và 4 lần StrictMode remount `PASS`).
- Chi tiết tại [CONSTRUCTION_SYSTEM.md](CONSTRUCTION_SYSTEM.md).

## Phase 2.1 · Hoàn thành

TypeScript strict, ESLint, Prettier, build và toàn bộ 37 test Node.js đều đạt (14 `game-data`, 6 `camera-input`, 6 `buildings`, 2 `clock`, 9 `world`). Vite vẫn cảnh báo kích thước chunk client chứa Phaser (~419 kB gzip).

- Bổ sung hợp đồng công trình và domain events trong `packages/shared/src/buildings.ts`; triển khai `footprint.ts`, `resources.ts`, `registry.ts`, `validation.ts` và `commands.ts` hoàn toàn thuần trong `packages/simulation/src/buildings/`.
- Khởi tạo miễn phí 2 Nhà tranh và 1 Kho vật liệu từ `startingScenario` và `world.spawn.buildings`; kiểm chứng hợp lệ trên 25 seed khác nhau.
- Triển khai `BuildingRenderer` (hình học placeholder theo nhóm, depth sorting 3/4, ghost preview xanh/đỏ, xoay 90°), cập nhật `InputManager` (`B`, `R`, `X`, `Esc`, ưu tiên chọn công trình) và `WorldScene`.
- Xây dựng các panel React: `ResourceHud`, `BuildMenu` (10 nhóm, tìm kiếm tiếng Việt, khóa Coming Soon / cấp độ / thiếu tài nguyên), `BuildingInspector` và xác nhận phá dỡ (không hoàn tài nguyên, bảo vệ chỗ ở tối thiểu và kho cuối cùng).
- Browser smoke tests trên `http://localhost:5173/` đạt 5/5 nhóm (Resource HUD, Build Menu, preview & xoay `R`, đặt nhiều công trình, chặn đặt sai không trừ tài nguyên, Building Inspector, phá dỡ & bảo vệ kho cuối, regenerate world, responsive 375 px và 4 lần StrictMode remount `PASS`).
- Chi tiết tại [BUILDING_SYSTEM.md](BUILDING_SYSTEM.md).

## Phase 1.2 · Hoàn thành

TypeScript strict, ESLint, Prettier, build và toàn bộ 31 test Node.js đều đạt (14 `game-data`, 6 `camera-input`, 2 `clock`, 9 `world`). Vite vẫn cảnh báo kích thước chunk client chứa Phaser (~411 kB gzip).

- Xây dựng `CameraController`, `InputManager`, hệ tọa độ thuần (`coordinates.ts`), toán học camera (`cameraMath.ts`), trạng thái input (`inputState.ts`) và cấu hình tập trung (`cameraConfig.ts`).
- Hỗ trợ di chuyển WASD/mũi tên (chuẩn hóa hướng chéo, độc lập frame rate), kéo chuột giữa, zoom mượt hướng con trỏ (`0.5×–3×`, bước `0.1`, chặn cuộn trang), edge scrolling tùy chọn (mặc định tắt), giới hạn camera bounds (căn giữa khi viewport lớn hơn bản đồ), reset camera và focus vùng khởi đầu.
- Tách riêng highlight hover và selection trên bản đồ bằng `Graphics` tái sử dụng; nhấp trái chọn ô, chuột phải hoặc `Esc` bỏ chọn; chặn phím game khi đang nhập liệu trên UI.
- Bổ sung các panel React: `CameraControls`, `TileInspector` đầy đủ thuộc tính từ catalog và `Minimap` dùng canvas có cache offscreen.
- Kiểm tra trình duyệt trên `http://localhost:5173/` đạt 7/7 nhóm smoke test (hover, chọn/bỏ chọn, zoom nút & cuộn chuột, WASD/mũi tên, input focus guard, minimap, regenerate 48×48 & 64×64, responsive 375 px, reload và bài thử 4 lần StrictMode remount `PASS`).
- Chi tiết tại [CAMERA_INPUT.md](CAMERA_INPUT.md).

## Phase 1.1 · Hoàn thành và đã qua review

TypeScript strict, ESLint, Prettier, build và toàn bộ 25 test Node.js đều đạt. Vite tiếp tục cảnh báo kích thước chunk client chứa Phaser, khoảng 405 kB gzip.

- Sinh bản đồ 32, 48 và 64 ô mỗi cạnh từ seed, catalog và scenario. Có sông, ao, cụm rừng, bảy nguồn tài nguyên và vùng khởi đầu đủ vị trí dự kiến.
- Batch mặc định `delta-0` đến `delta-99` đạt 100/100 ngay lần đầu; kiểm tra mở rộng thêm 220 seed (120 bản đồ 32×32, 50 bản đồ 48×48, 50 bản đồ 64×64) đạt 100%, trung bình 1,9–5,5 ms mỗi bản đồ.
- Review Phase 1.1 đã khắc phục: kiểm tra cấu hình lồng nhau bị thiếu/sai kiểu trong `validateWorldInputs` thay vì ném `TypeError`, bỏ tiền tố `Error: ` lặp lại khi báo lỗi seed trong `generateWorld`, bảo vệ khóa texture trước khi tạo/xóa ở `WorldScene`, bổ sung `type="button"` và truy cập an toàn ở `App.tsx`, cùng unit test cho seed biên, cấu hình lỗi và vùng khởi đầu bị cô lập.
- Trình duyệt đã kiểm tra đổi seed, seed khoảng trắng, đổi kích thước 32/48/64, regenerate liên tục, ba lớp hiển thị, chọn ô, responsive 375 px, reload và bốn lần remount StrictMode (`PASS`).
- Chi tiết cấu hình, pipeline và giới hạn trong [WORLD_GENERATION.md](WORLD_GENERATION.md).

## Phase 0.2 · Hoàn thành và đã qua review

Đã khai báo 201 definition trong 10 danh mục, một scenario MVP và cấu hình thời gian. Registry hỗ trợ tra ID, category và lọc tier. Validator kiểm tra cấu trúc, khóa tham chiếu, vòng phụ thuộc, đường cung cấp và sức chứa khởi đầu. Chi tiết tại [danh mục dữ liệu](GAME_DATA.md), [cân bằng](GAME_BALANCE.md) và [chuỗi sản xuất](PRODUCTION_CHAINS.md).

- Dữ liệu mặc định trả về 0 lỗi. Cả 16 test Node.js đạt, gồm 14 test dữ liệu và 2 test simulation từ Phase 0.1.
- Review Phase 0.2 đã khắc phục: địa hình xây chuồng trại (`chicken_coop`, `duck_pen`, `pig_pen`, `cattle_shed` dùng `grass`/`dirt` thay vì chỉ `fertile_soil`), nghịch lý chi phí nâng cấp của `three_bay_house`, đồng bộ điều kiện công nghệ `crop_rotation` cho `sugarcane`, bổ sung kiểm tra nguồn nước/bảo trì/tier trong `reachability.ts`, bổ sung kiểm tra trùng lặp danh sách và cạnh phụ thuộc `animals.housingIds` trong `validation.ts`, cùng tiêu đề `Phase 0.1` trong [quyết định kỹ thuật](DECISIONS.md).
- TypeScript strict, ESLint, Prettier và build đạt. Bundle client chứa Phaser vẫn có cảnh báo kích thước của Vite.
- Các giá trị cân bằng còn lại là giả định thiết kế chờ chơi thử ở phase có runtime.

## Phase 0.1

**Phase 0.1 đã hoàn thành và đã qua review.** Monorepo có client hoạt động, simulation độc lập, cấu hình dữ liệu, quy tắc phát triển và các thư mục dự phòng.

| Hạng mục                  | Kết quả                                                                                                                    |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Cài đặt                   | npm workspaces liên kết đầy đủ, đã loại bỏ `devDependencies` trùng lặp ở `apps/client`                                     |
| TypeScript, ESLint, build | Đạt. Đã khắc phục lỗi cấu hình ESLint khiến plugin `react-hooks` và `react-refresh` bị bỏ qua; Vite cảnh báo chunk Phaser  |
| Simulation                | Hai test Node.js đạt (`clock.test.mjs`), độc lập với React/Phaser/DOM/thời gian hệ thống                                   |
| Trình duyệt               | Đạt trên `http://localhost:5173/`: trạng thái `"Đã vào làng"`, giữ 1 canvas, bật/tắt lưới hoạt động, reload giữ 1 canvas   |
| Vòng đời                  | Bài thử StrictMode (`tests/e2e/remount.html`) đạt `PASS` sau 4 lần mount/unmount; đã gia cố hàng đợi hủy/tạo ở `lifecycle` |
| Định dạng                 | `npm run format:check` đạt, đã dọn tài nguyên mẫu Vite chưa sử dụng khỏi `apps/client`                                     |

Để chạy lại bài thử vòng đời, mở `http://localhost:5173/@fs/<đường-dẫn-tuyệt-đối>/tests/e2e/remount.html` trên dev server, dùng dấu `/` trong đường dẫn. Trang hiển thị `PASS` khi hoàn tất. Ví dụ trên Windows, đường dẫn bắt đầu bằng `/@fs/D:/Project/LangTa/`.

Server, database và các hệ thống gameplay chi tiết thuộc các phase sau.
