# Cân bằng ban đầu

## Scenario MVP

| Thông số         | Giá trị                                                         |
| ---------------- | --------------------------------------------------------------- |
| Làng             | Cấp 1, ngày 1, 06:00                                            |
| Thế giới dự kiến | 32 × 32 ô, mỗi ô 32 px                                          |
| Dân số và chỗ ở  | 5 dân, 2 nhà tranh × 3 chỗ, còn 1 chỗ trống                     |
| Kho              | 1 kho hỗn hợp, sức chứa 400 đơn vị vật lý                       |
| Dự trữ           | 50 gỗ, 30 đá, 30 tre, 100 gạo, 100 nước, tổng 310 đơn vị vật lý |
| Quỹ làng         | 200 đồng. Tiền và tri thức ghi sổ riêng                         |

Mỗi đơn vị hàng vật lý chiếm một đơn vị sức chứa. Gạo và suất ăn đều dùng được làm thực phẩm. Để dựng giếng cấp 1, làng có sẵn đủ 8 đá và 2 tre. Hạt giống tính bằng đồng. Dân có thể gieo lúa trước mốc mở nhà xay xát ở cấp 2.

## Đồng hồ

Một ngày game có 1.440 phút game và dài 24 phút thực ở tốc độ 1×. Với tick cơ sở 1.000 ms, một tick tương ứng một phút game ở tốc độ 1×. Thời lượng xây dựng, sản xuất và mốc lịch sinh hoạt dùng phút game. Tăng trưởng, hạn bảo quản, bảo trì, sinh sản và tái thu hoạch dùng ngày game. `startMinute = 360` là số phút sau nửa đêm. Các hệ số tốc độ là 0, 1, 2, 5, 10. Hệ số 0 biểu thị tạm dừng. Tiến trình ngoại tuyến được tắt trong cấu hình.

## Các giá trị cần thử nghiệm

- Giá hạt giống, suất thu hoạch, khẩu phần vật nuôi, tốc độ tăng trưởng, thời lượng theo mẻ, hạn bảo quản và chi phí bảo trì là giá trị tạm thời. Ví dụ, một thửa lúa cho 12 đơn vị sau 8 ngày game. Cây mía có lứa tái sinh sau 7 ngày.
- Các chỉ số nhu cầu biểu thị mức được đáp ứng từ 0 đến 100. Giá trị cao thuận lợi hơn, kể cả đối với đói và khát. Mẫu dân trưởng thành mặc định 25 tuổi, kỹ năng khởi điểm 1. Lịch sinh hoạt bắt đầu từ 00:00, mỗi mốc áp dụng đến mốc kế tiếp.
- Số dân, kinh nghiệm, hạnh phúc, lương thực dự trữ, tài sản, tri thức và văn hóa là các ngưỡng để đạt cấp đích. Ví dụ, để lên cấp 3 cần nhà xay đã mở từ cấp 2. Cây đa mở ở cấp 2 là nguồn văn hóa sớm. Hoạt động học hỏi và trao đổi trong làng được thiết kế làm nguồn tri thức và tiền ban đầu.
- Mỗi mốc 6, 11, 21, 31 và 41 tăng thêm 8 ô theo cả chiều rộng và chiều cao. Các mốc sau cấp 5, công nghệ, ngưỡng thăng cấp và mọi con số năng suất cần được kiểm chứng bằng chơi thử khi có runtime.

Validation kiểm tra sự tồn tại của đường cung cấp theo cấp và tier. Kiểm tra định tính này chưa dự báo dòng tiền, tốc độ tiêu hao, năng suất dài hạn hoặc thời gian thực tế để đạt cấp 50.

## Quy ước xây dựng, thi công & phá dỡ (Phase 2.1–2.2)

- Công trình khởi đầu từ scenario (`2 straw_house`, `1 storehouse`) được tạo sẵn miễn phí ở trạng thái `completed`, không trừ vào tồn kho ban đầu.
- Công trình mới đặt hợp lệ tạo công trường chưa hoàn thành (`under_construction`, tiến độ `0%`), trừ và giữ nguyên liệu một lần; `housingCapacity` và `storageCapacity` chỉ kích hoạt sau khi thi công hoàn tất (`100%`).
- **Thông số thi công tạm thời (`packages/game-data/src/construction.ts`):** `1 công = 1 constructionMinute`, `1 nhân công mô phỏng = 1 công/tick` (tức 1 phút game/tick ở `1×`), tối thiểu `2` và tối đa `4` nhân công mỗi công trường, tổng pool nhân công mô phỏng giới hạn bằng `startingScenario.population` (`5`).
- **Chính sách hủy công trường (tạm thời):** nguyên liệu đã tiêu hao tính theo `floor(required * completedWork / requiredWork)`; phần còn lại (`reserved - consumed`) được hoàn trả 100% (ví dụ `40` gỗ ở `25%` → tiêu hao `10`, hoàn trả `30`).
- **Phá dỡ công trình hoàn chỉnh không hoàn trả tài nguyên** trong Phase 2.1–2.2. Hệ thống chặn phá nhà ở khi tổng chỗ ở sẽ thấp hơn dân số scenario, và chặn phá kho chứa cuối cùng của làng.

## Quy ước dân làng (Phase 3.1)

- **Dân số khởi đầu:** 5 thực thể `VillagerInstance` trưởng thành (`18–50` tuổi, cân bằng giới tính, nghề khởi đầu theo cấu hình `startingOccupations`: `farmer`, `builder`, `woodcutter`, `cook`, `farmer`), sinh tất định từ `['villagers', world.version, world.seed]` và gán tuần tự vào 2 Nhà tranh (`3 + 2 = 5`, còn `1` chỗ trống).
- **Giai đoạn sống:** `child` (0–12), `teenager` (13–17), `adult` (18–59, `canWork = true`), `elder` (60+). `workforcePool` của nhân công thi công tạm thời đồng bộ trực tiếp với số dân trong độ tuổi lao động (`workingAge`, mặc định 5).
- **Tính cách & kỹ năng:** mỗi dân có `1–3` tính cách từ bảng 14 tính cách (8 tích cực, 6 tiêu cực, tôn trọng xung khắc đối xứng); 12 kỹ năng (`0..10`, khởi đầu cấp 1, `baseExpPerLevel = 50`, `expGrowthFactor = 1.5`, hiệu suất `+8%` mỗi cấp).
- **Nhu cầu:** 7 chỉ số `0–100` (cao là tốt), ngưỡng `critical ≤ 20`, `low ≤ 40`, `normal ≤ 70`, `high > 70`. Phase 3.1 chưa giảm nhu cầu tự động hay tiêu thụ lương thực/nước theo tick.

## Quy ước di chuyển & tìm đường (Phase 3.2)

- **Tốc độ di chuyển cơ bản (`packages/game-data/src/navigation.ts`):** `0,5` ô/tick trên địa hình chuẩn (`movementCost = 1`: đất cỏ, phù sa, đất nện), chặn trong biên `0,08–2,5` ô/tick.
- **Chi phí địa hình nhất quán:** tốc độ hiệu dụng nhân `1 / movementCost` (cát/rừng/đất sét/đá = `0,5×`, nước nông/quặng = `0,33×`, nước sâu không đi qua được), khớp trực tiếp với tổng chi phí đường đi A*.
- **Tính cách ảnh hưởng tốc độ:** tính cách `energetic` (Năng động) tăng `+10%` tốc độ di chuyển (`movementSpeed: 0.1`).
- **Chính sách tìm lại đường (repath):** cooldown `2` tick, tối đa `4` lần thử hoặc `12` tick bị chặn trước khi chuyển `FAILED`; giới hạn duyệt `4.096` nút A* và `24` yêu cầu hàng đợi mỗi tick.

## Quy ước công việc & năng suất thi công thực tế (Phase 3.3)

- **Thay thế nhân công tạm thời:** khi làng có dân làng thật, tiến độ thi công chỉ đến từ các NPC thực sự đã đến công trường (`IN_PROGRESS` / `BUILDING`); `temporaryWorkforceAdapter` bị vô hiệu hóa hoàn toàn.
- **Công thức năng suất (`effectiveWorkRate`):** `baseWorkRate (1.0) × occupationModifier × skillModifier × traitModifier`:
  - `occupationModifier`: Thợ xây (`builder`) = `100%` (`1.0`); nghề khác hỗ trợ = `70%` (`0.7`).
  - `skillModifier`: `1 + constructionLevel × 0.08` (`+8%` mỗi cấp kỹ năng xây dựng).
  - `traitModifier`: `max(0.25, 1 + workEfficiency)` (`hardworking +15%`, `lazy -15%`, `skilled_hands/persistent +5%`).
- **Kinh nghiệm kỹ năng xây dựng:** `1.0` EXP cho mỗi `1` công thực tế được Construction System chấp nhận (`+5` EXP thưởng hoàn thành công trình), nhân hệ số `experienceGain` từ tính cách (`quick_learner +20%`, `forgetful -15%`), không cộng khi đang di chuyển hay tạm dừng.
