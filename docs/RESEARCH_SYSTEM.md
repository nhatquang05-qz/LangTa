# Hệ thống Nghiên cứu, Giáo dục & Y tế (Phase 7.2)

## 1. Tri thức (`knowledge`) & Giáo dục MVP

- `knowledge` là tài nguyên sổ cái phi vật lý (`ledger`).
- Khi làng có `village_school` hoàn thành và có dân trưởng thành đang thức, `stepResearchAndServices` định kỳ tạo `knowledge` thực và cộng EXP kỹ năng `research` cho học viên (không cộng miễn phí theo timer khi thiếu trường).

## 2. Hàng đợi Nghiên cứu (`ResearchQueue`)

- Vòng đời: `LOCKED` → `AVAILABLE` → `QUEUED` → `WAITING_RESOURCES` → `RESEARCHING` → `COMPLETED`.
- Chi phí `tech.researchCost` chỉ bị khấu trừ 1 lần khi dự án bắt đầu (`costsConsumed: true`); khi hoàn thành mở khóa công nghệ và cộng 30 EXP làng 1 lần duy nhất.

## 3. Y tế MVP (`clinic`)

- Khi làng có `clinic` hoàn thành, dân làng có sức khỏe thấp (`< 75`) được ưu tiên chăm sóc định kỳ theo hệ số `health_recovery`.
