# Hệ thống Dân số & Nhập cư (Phase 6.2)

## 1. Sức hút làng (`computeVillageAttractiveness`)

Điểm sức hút (0–100) tổng hợp từ 5 yếu tố thực tế:

- Chỗ ở còn trống (tối đa 25 điểm).
- Dự trữ lương thực ăn được theo ngày (tối đa 25 điểm).
- Dự trữ nước sạch theo ngày (tối đa 20 điểm).
- Hạnh phúc trung bình dân làng (tối đa 20 điểm).
- Giá trị văn hóa từ công trình đã hoàn thành (tối đa 10 điểm).

## 2. Điều kiện & Quy trình Nhập cư

- Chỉ đủ điều kiện đón dân (`eligibleForImmigration`) khi đồng thời có chỗ ở trống, đủ số ngày lương thực (`minFoodDaysForImmigration`), đủ ngày nước (`minWaterDaysForImmigration`), hạnh phúc đạt ngưỡng và chưa vượt `maxPopulationCap`.
- Khi đủ điều kiện và hết thời gian chờ (`immigrationCooldownTicks`), hệ thống sinh `ImmigrationCandidate` xác định (seeded) với danh tính tiếng Việt hợp lệ.
- Người chơi có thể `Chấp nhận` (`acceptImmigrationCandidate` — chặn duyệt trùng, cấp kho cá nhân, ghép nhà & hộ gia đình) hoặc `Từ chối` (`rejectImmigrationCandidate`), hoặc bật `autoAcceptImmigration`.
