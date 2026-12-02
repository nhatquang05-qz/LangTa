# Hệ thống Nhu cầu Dân làng (Phase 6.1)

## 1. Cập nhật nhu cầu (`stepVillagerNeeds`)

- Nhu cầu cập nhật mỗi 10 ticks (10 phút game) và làm tròn 1 chữ số thập phân trong `[0, 100]` (`clampNeed1dp`) để bảo toàn các hệ số đặc điểm (traits) nhỏ.
- **Đói & Khát**: tiêu thụ thực từ kho chứa — ưu tiên `cooked_meal` (+55 độ no, +4 hạnh phúc), sau đó `rice` (+40 độ no); uống `water` (+55 độ đủ nước). **Không bao giờ ăn/uống miễn phí**.
- **Thể lực & Ngủ nghỉ**: suy giảm nhanh hơn khi đang làm việc, hồi phục trong khung giờ `sleep` (cao hơn khi có nhà ở `homeBuildingId`).
- **Sức khỏe & Hạnh phúc**: điều chỉnh mềm theo độ no/khát/thể lực và trạng thái nhà ở (không gây chết đột ngột trong Milestone 2).

## 2. Dự báo lương thực (`getVillageNeedsForecast`)

- Chỉ tính lương thực ăn được (`cooked_meal`, `rice`) — **không tính thóc chưa xay (`paddy`)**.
- Trả về số ngày dự trữ ước tính (`estimatedFoodDays`, `estimatedWaterDays`), số dân đang đói/khát/kiệt sức/nguy kịch và chỉ số trung bình.
