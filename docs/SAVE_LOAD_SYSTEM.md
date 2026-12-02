# Hệ thống Lưu & Tải Game (Phase 8.2)

## 1. Kiến trúc lưu trữ

- **Pure Simulation (`packages/simulation/src/persistence/snapshot.ts`)**: `createSaveSnapshot`, `computeSnapshotChecksum` (FNV-1a 32-bit), `migrateSaveSnapshot`, `validateSaveSnapshot`, `restoreVillageFromSnapshot`.
- **Local Save (`apps/client/src/services/localSaveDb.ts`)**: lưu snapshot vào IndexedDB (`langta_local_saves`), hỗ trợ lưu, tải, liệt kê, xóa, xuất/nhập JSON.
- **Cloud Save (`apps/client/src/services/apiClient.ts` & `apps/server`)**: đồng bộ qua `/api/v1/worlds/:worldId/saves` với optimistic concurrency (`expectedRevision` → `409 SAVE_CONFLICT`) và `Idempotency-Key`.

## 2. Chính sách Offline & Khôi phục

- **Offline Paused Policy**: khi thoát game, simulation dừng hoàn toàn; khi tải lại, khôi phục đúng `saved tick`, không cộng tài nguyên hay làm dân đói theo thời gian thực đã offline.
- Khi tải (`restoreVillageFromSnapshot`), hệ thống tự tái dựng `NavigationGrid` và `VillageState.resources` từ kho vật lý + sổ cái mà không tạo trùng job hay nhân đôi tài nguyên.
