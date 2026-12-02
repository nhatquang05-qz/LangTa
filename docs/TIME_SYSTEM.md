# Hệ thống Thời gian & Lịch làng (Phase 6.1)

## 1. Quy ước thời gian xác định (`computeGameCalendar`)

- 1 simulation tick = 1 phút trong game (`tickDurationMs = 1000ms` ở tốc độ `1×`).
- 1 ngày = 1.440 phút (1.440 ticks), 1 tháng = 30 ngày, 1 năm = 12 tháng (360 ngày).
- Khởi đầu mặc định: Ngày 1 tháng 1 năm 1, lúc `06:00` (`startMinute = 360`).

## 2. Khung ngày (`DayPhase`) & hiệu ứng ánh sáng

- `dawn` (05:00–06:59): ánh sáng bình minh dịu nhẹ (`0xf2b56b`, alpha `0.06`).
- `day` (07:00–17:29): ánh sáng ban ngày rõ nét (alpha `0`).
- `dusk` (17:30–19:29): ánh sáng hoàng hôn ấm (`0xd97a3a`, alpha `0.10`).
- `night` (19:30–04:59): ánh sáng ban đêm dịu (`0x131d3b`, alpha `0.18`), chỉ áp dụng lên lớp canvas Phaser và không làm tối React UI.
