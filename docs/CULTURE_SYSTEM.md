# Hệ thống Văn hóa Làng quê (Phase 9.1)

## 1. Giá trị văn hóa (`computeCulturalValue`)

- Chỉ tính `culturalValue` từ các công trình đã hoàn thành (`status === 'completed'`) như Đình làng (`communal_house`), Cổng làng (`village_gate`), Nhà văn hóa (`culture_hall`), Chợ quê (`market`).
- Giá trị văn hóa đóng góp trực tiếp vào điểm sức hút làng (`computeVillageAttractiveness`) và tiến trình phát triển.

## 2. Giao diện Văn hóa (`CultureWeatherPanel.tsx`)

- Hiển thị thông tin vùng miền, phong cách kiến trúc, thuận lợi/thử thách, điểm văn hóa hiện tại, lịch lễ hội và dự báo thời tiết.
