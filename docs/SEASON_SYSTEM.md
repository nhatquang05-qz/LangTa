# Hệ thống Mùa vụ (Phase 9.2)

## 1. Ánh xạ mùa theo `GameCalendar` (`resolveSeasonForCalendar`)

- Sử dụng trực tiếp tháng trong `VillageState.calendar` (không tạo đồng hồ riêng): Tháng 1–3 (`spring`), Tháng 4–6 (`summer`), Tháng 7–9 (`autumn`), Tháng 10–12 (`winter`).
- Mỗi vùng miền (`bac_bo`, `trung_bo`, `nam_bo`) cấu hình riêng nhiệt độ nền, xác suất mưa, bão, hạn hán và rét đậm theo từng mùa (ví dụ Nam Bộ có `coldSpellProbability = 0` quanh năm).
