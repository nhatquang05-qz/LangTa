# Hệ thống Thời tiết Tất định (Phase 9.2)

## 1. Sinh thời tiết tất định (`packages/simulation/src/weather/system.ts`)

- Sử dụng luồng LCG độc lập (`rngSeedState`) khởi tạo từ `weather:<worldSeed>:<regionId>`, hoàn toàn tách biệt với RNG sinh thế giới và sinh dân làng.
- Cập nhật theo chu kỳ giới hạn (mỗi 60 ticks = 1 giờ game), dự báo 5 ngày tiếp theo từ chính hàng đợi `forecast` đã tạo, không reroll khi save/load.

## 2. Tác động gameplay & Hiển thị

- Mưa (`rainfall >= 20`) tự tăng độ ẩm đất (`soilMoisture`) cho ruộng; nắng nóng/hạn hán làm giảm độ ẩm nhanh hơn.
- `WorldScene.ts` vẽ hiệu ứng mưa nhẹ trên 1 lớp `Graphics` duy nhất, tôn trọng công tắc `reducedEffects` (tắt/giảm hiệu ứng mưa) và dọn sạch khi đóng cảnh.
