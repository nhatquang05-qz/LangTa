# Đặc tả Save Schema (Phase 8.2 & 9.2)

- **Phiên bản schema hiện tại:** `CURRENT_SAVE_SCHEMA_VERSION = 2` (`packages/shared/src/persistence.ts`).
- **Metadata:** `worldId`, `worldName`, `regionId`, `saveRevision`, `saveType`, `schemaVersion`, `gameDataVersion`, `simulationVersion`, `worldGenerationVersion`, `createdAt`, `gameTick`, `gameDay`, `villageLevel`, `population`, `checksum`.
- **Persisted State:** toàn bộ `VillageState` (world tiles/objects/deposits, buildings, constructionSites, villagers, inventories, ledger, resourceDrops, transportRequests, jobs/tasks/assignments, farms, ponds, enclosures, productions, calendar, households, progression, research, energy, culture, weather, environment).
- **Derived / Rebuilt khi load:** `navigation` (`NavigationGrid`), `resources` (`computeGlobalResourceBalances`), Phaser scene & sprites.
- **Migration v1 → v2:** tự động bổ sung mặc định `progression`, `research`, `energy`, `culture`, `weather`, `environment` và tính lại checksum; từ chối bản lưu có `schemaVersion > 2` hoặc khóa `__proto__`/`constructor`.
