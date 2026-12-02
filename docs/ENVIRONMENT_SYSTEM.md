# Hệ thống Môi trường & Thiên tai có kiểm soát (Phase 9.2)

## 1. Chất lượng môi trường & Ô nhiễm (`EnvironmentState`)

- Tính `pollutionLevel` từ các công trình công nghiệp/lò nung đã hoàn thành kết hợp hệ số công nghệ `pollution_generation` (ví dụ `biogas` giảm 30%).
- Tự động suy ra `waterQuality` và `environmentalQuality` theo chu kỳ 60 ticks (không quét từng frame).

## 2. Thiên tai có kiểm soát & Khôi phục

- Hỗ trợ 4 mức độ thiên tai (`off`, `mild`, `normal`, `harsh`), có thời gian ân hạn 3 ngày đầu và thời gian hồi 5 ngày giữa các đợt, không xóa ngẫu nhiên công trình.
- Các lệnh ứng phó thực tế (`recoverEnvironmentAction`, `repairDamagedBuilding`): `irrigate_all` (tốn 4 `water` thực để tưới khẩn cấp), `clean_waste`, `plant_trees`, và sửa chữa công trình hư hại (tốn 3 `wood`).
