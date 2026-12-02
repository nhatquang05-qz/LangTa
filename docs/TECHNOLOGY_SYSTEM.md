# Hệ thống Công nghệ & Modifier Engine (Phase 7.2)

## 1. Cây công nghệ & Kiểm tra chu trình

- Định nghĩa công nghệ trong `packages/game-data/src/progression.ts` (10 công nghệ lõi phủ các nhánh Nông nghiệp, Chăn nuôi, Xây dựng, Làng nghề, Vận tải, Giáo dục, Y tế, Năng lượng, Môi trường).
- `validateTechnologyGraph` (`packages/simulation/src/research/system.ts`) kiểm tra DAG không có vòng phụ thuộc (cycle detection).

## 2. Bộ máy Modifier tập trung (`getEffectiveModifier`)

- Áp dụng `technologyModifiersCatalog` theo thứ tự: cộng dồn (`additive`) trước, nhân (`multiplicative`) sau, có ngưỡng chặn `[minBound, maxBound]` và khử trùng lặp theo `mod.id`.
- Chống áp dụng thưởng nhiều lần và ngăn tiêu hao âm hoặc sản xuất vô hạn.
