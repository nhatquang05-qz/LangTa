# Hệ thống Nơi làm việc (Unified Workplace System)

## 1. Kiến trúc Hợp đồng (`packages/shared/src/workplace.ts`)
Hệ thống tách bạch rõ ràng các thực thể:
- `WorkAreaKind`: `'farm_plot' | 'construction_site' | 'animal_pen' | 'aquaculture_pond' | 'workshop' | 'building_perimeter' | 'natural_resource'`.
- `WorkPoint`: Điểm đứng làm việc cụ thể (`id`, `tile`, `buildingId`, `kind`, `insideFootprint`, `facingTarget`, `stage`).
- `WorkArea`: Tập hợp `accessPoints`, `workPoints`, `safeExitTiles` và cờ `allowInternalFootprint` cho từng công trình.
- `WorkReservation`: Giữ chỗ WorkPoint theo `taskId` và `villagerId` với thời hạn (`expiresAtTick`) nhằm tránh dồn cục và tự giải phóng khi hủy/hoàn tất.

## 2. Phân loại Khu vực Làm việc (`packages/simulation/src/workplace/system.ts`)
| Loại công trình | `WorkAreaKind` | Cho phép bước vào footprint | Quy tắc WorkPoint |
| --- | --- | --- | --- |
| Ruộng lúa, vườn rau, ruộng ngô, mía, vườn cây | `farm_plot` | Có (toàn bộ ô đất ruộng) | Các ô đất trong ruộng đi lại được (`movementCost: 1.35`). |
| Công trường đang thi công | `construction_site` | Có ở giai đoạn Móng & Khung | Móng (`<35%`): nội bộ + rìa; Khung (`35–75%`): rìa trong + rìa ngoài; Hoàn thiện (`>=75%`): rìa ngoài. |
| Ao cá | `aquaculture_pond` | Không | Chỉ dùng các ô bờ/cầu ao trên đất khô; **tuyệt đối không đi vào ô nước**. |
| Chuồng gà, vịt, lợn, trâu bò | `animal_pen` | Không | Điểm tiếp cận rìa chuồng và máng ăn hợp lệ. |
| Xưởng sản xuất & Nhà ở hoàn thiện | `workshop` / `building_perimeter` | Không | Điểm vào tường minh (`explicit`) và rìa ngoài; **không bao giờ đi xuyên tường nhà hoàn thiện**. |

## 3. Nguồn nhân lực dùng chung (Single Shared Labor Pool)
Mọi nơi làm việc (xây dựng, nông nghiệp, chăn nuôi, thủy sản, sản xuất) đều đồng bộ công việc vào `state.jobs` thông qua `syncConstructionJobs` và `syncWorkplaceJobs`, được phân phối bởi cùng một `runJobScheduler`. Một dân làng chỉ có tối đa **01** phân công hoạt động tại bất kỳ tick nào.
