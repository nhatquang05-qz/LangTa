# Hệ thống Khai thác Tài nguyên (Resource Gathering)

Tài liệu mô tả **Resource Gathering** triển khai ở Phase 4.1 và tích hợp vận chuyển vật lý ở Phase 4.2.

## 1. Nguồn khai thác & Lệnh khai thác (`packages/simulation/src/inventory/gathering.ts`)

- Hỗ trợ khai thác cả `NaturalObject` (cây gỗ, bụi tre, tảng đá, bụi củi) qua `requestGatherNaturalObject` và `ResourceDeposit` (đá, đất sét, cát, quặng, nước) qua `requestGatherDeposit`.
- Ngăn tạo job khai thác trùng lặp cho cùng một vật thể/mỏ.
- Dân làng tự động nhận job khai thác thông qua `JobScheduler`, tìm đường tới access point, chuyển trạng thái `GATHERING`, dùng hiệu suất nghề (`woodcutter`/`brickmaker` 100%, nghề khác 70%), kỹ năng `gathering`, tính cách và hệ số công cụ (`toolBonusMultiplier = 1.25`, không deadlock khi chưa có công cụ).
- Khi `remaining <= 0`, phát `RESOURCE_DEPLETED`, xóa vật thể tự nhiên chặn đường, cập nhật `NavigationGrid` giải phóng ô và hoàn thành job.
- Khi toàn bộ kho đã đầy, dừng khai thác và phát `STORAGE_FULL_WARNING`, không tạo tài nguyên vô hạn hay làm mất sản lượng.
