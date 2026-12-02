# Hệ thống Nhà ở & Hộ gia đình (Phase 6.2)

## 1. Phân bổ nhà ở tự động (`autoAssignHomelessVillagers`)

- Khi `populationPolicy.autoHousingAssignment` bật, hệ thống tự động ghép dân làng chưa có nhà vào các công trình nhà ở đã hoàn thành còn chỗ trống (`housingCapacity`).
- Khi công trình nhà ở bị phá dỡ, dân cư được giải phóng khỏi `homeBuildingId` và hệ thống hộ gia đình tự đồng bộ lại.

## 2. Hộ gia đình (`Household` & `syncHouseholds`)

- Mỗi công trình nhà ở có cư dân hình thành một `Household` (`hh_<buildingId>`) với chủ hộ (`headVillagerId`), tên hộ tiếng Việt (`Hộ <tên chủ hộ>`) và danh sách thành viên (`memberIds`).
- Khi nhà không còn cư dân, hộ tương ứng tự động được dọn sạch để tránh rác dữ liệu.
