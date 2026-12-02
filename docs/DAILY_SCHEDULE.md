# Hệ thống Lịch sinh hoạt hằng ngày (Phase 6.1)

## 1. Phân bổ khung giờ (`ScheduleActivity`)

Hàm `computeGameCalendar` trong `packages/simulation/src/economy/needs.ts` ánh xạ giờ trong ngày sang 5 hoạt động:

- `05:00 – 05:59`: `wake_eat` (Thức dậy & ăn sáng).
- `06:00 – 11:29` và `13:00 – 16:59`: `work` (Lao động).
- `11:30 – 12:59`: `lunch_rest` (Nghỉ trưa & ăn trưa).
- `17:00 – 20:59`: `evening_social` (Sinh hoạt tối, tăng chỉ số `social`).
- `21:00 – 04:59`: `sleep` (Ngủ nghỉ, hồi phục `energy` và `hygiene`).

## 2. Ảnh hưởng đến mô phỏng

- Trong các khung giờ ăn (`wake_eat`, `lunch_rest`, `evening_social`), dân làng chủ động ăn/uống khi độ no/nước `<= 70` (ngoài giờ ăn chỉ ăn khẩn cấp khi `<= 35`).
- Trong giờ `sleep`, thể lực hồi phục liên tục và nhà ở giúp tăng tốc độ hồi phục.
