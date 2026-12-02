# Hệ thống Lễ hội Truyền thống (Phase 9.1)

## 1. Danh mục lễ hội (`festivalsCatalog`)

Gồm 5 lễ hội theo **lịch giả lập của game** (không phải bộ chuyển đổi âm lịch thực tế):

- Tết Nguyên Đán (Tháng 1 · Ngày 1)
- Hội Làng Mùa Xuân (Tháng 2 · Ngày 15)
- Lễ Mừng Vụ Mùa (Tháng 5 · Ngày 10)
- Tết Trung Thu (Tháng 8 · Ngày 15)
- Ngày Hội Làng Nghề (Tháng 10 · Ngày 20)

## 2. Vòng đời & Chống trùng thưởng (`packages/simulation/src/culture/system.ts`)

- `startFestival` kiểm tra địa điểm hoàn thành, khấu trừ tài nguyên thật (`rice`, `wood`, `bamboo` — không miễn phí), chọn dân tham gia không trong tình trạng đói/khát nguy kịch, chuyển `PREPARING` → `ACTIVE` → hoàn thành.
- Khi kết thúc: cộng `happinessBonus` & `socialBonus` có giới hạn `[0, 100]`, cộng `culturalExpReward` **đúng 1 lần** và đánh dấu `completedFestivalKeys[festivalId:Y<year>]` chặn tổ chức trùng trong cùng năm.
