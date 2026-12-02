# LangTa — Quy cách Tài nguyên Công trình (Building Asset Specifications)

Danh sách đầy đủ **48 công trình**, **5 biến thể nâng cấp** và **5 giai đoạn thi công** trích xuất trực tiếp từ `packages/game-data/src/buildings.ts`.

- **Ô logic:** `32×32 px` world units. **Camera Max Zoom:** `3.0×` → công trình `2×2` hiển thị tối đa `192×222 px` (`512×512` ảnh nguồn đạt supersampling > 2.3×); công trình `3×3` hiển thị tối đa `288×331 px` (`1024×1024` ảnh nguồn đạt supersampling > 3×).
- **Điểm neo (Origin) & Depth Anchor:** `(0.5, 0.85)` — tâm đáy mặt trước công trình để depth-sort chính xác với dân làng.
- **Xoay (Rotation):** Hỗ trợ 4 hướng logic (`0°/90°/180°/270°`); MVP sử dụng 1 góc chính 3/4 nhìn về Nam + lật ngang cho Đông/Tây.
- **Biến thể vùng miền:** Bổ sung sau khi khóa art direction chuẩn Bắc Bộ (Trung Bộ: mái thấp đá ong; Nam Bộ: nhà sàn ven sông).

## 1. Bảng kiểm kê 48 công trình chính

| Building ID           | Tên tiếng Việt          | Nhóm          | Footprint | Kích thước logic (px) | Render hiện tại              | Ảnh nguồn HD (px) | Hiển thị (px) | Origin      | Tên file chuẩn                      |
| --------------------- | ----------------------- | ------------- | --------- | --------------------- | ---------------------------- | ----------------- | ------------- | ----------- | ----------------------------------- |
| `straw_house`         | Nhà tranh               | `housing`     | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_straw_house.webp`         |
| `tile_house`          | Nhà gỗ mái ngói         | `housing`     | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_tile_house.webp`          |
| `three_bay_house`     | Nhà ba gian             | `housing`     | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_three_bay_house.webp`     |
| `stilt_house`         | Nhà sàn                 | `housing`     | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_stilt_house.webp`         |
| `well`                | Giếng làng              | `services`    | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_well.webp`                |
| `community_kitchen`   | Bếp ăn tập thể          | `services`    | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_community_kitchen.webp`   |
| `bath_house`          | Nhà tắm                 | `services`    | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_bath_house.webp`          |
| `tea_stall`           | Quán nước               | `services`    | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_tea_stall.webp`           |
| `clinic`              | Trạm y tế               | `services`    | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_clinic.webp`              |
| `rice_field`          | Ruộng lúa               | `agriculture` | `3×3`     | 96×96                 | Phaser Graphics (Procedural) | 1024×1024         | 96×110        | (0.5, 0.85) | `building_rice_field.webp`          |
| `vegetable_garden`    | Vườn rau                | `agriculture` | `3×3`     | 96×96                 | Phaser Graphics (Procedural) | 1024×1024         | 96×110        | (0.5, 0.85) | `building_vegetable_garden.webp`    |
| `corn_field`          | Ruộng ngô               | `agriculture` | `3×3`     | 96×96                 | Phaser Graphics (Procedural) | 1024×1024         | 96×110        | (0.5, 0.85) | `building_corn_field.webp`          |
| `cane_field`          | Vườn mía                | `agriculture` | `3×3`     | 96×96                 | Phaser Graphics (Procedural) | 1024×1024         | 96×110        | (0.5, 0.85) | `building_cane_field.webp`          |
| `orchard`             | Vườn trái cây           | `agriculture` | `3×3`     | 96×96                 | Phaser Graphics (Procedural) | 1024×1024         | 96×110        | (0.5, 0.85) | `building_orchard.webp`             |
| `fish_pond`           | Ao cá                   | `agriculture` | `3×3`     | 96×96                 | Phaser Graphics (Procedural) | 1024×1024         | 96×110        | (0.5, 0.85) | `building_fish_pond.webp`           |
| `chicken_coop`        | Chuồng gà               | `agriculture` | `3×3`     | 96×96                 | Phaser Graphics (Procedural) | 1024×1024         | 96×110        | (0.5, 0.85) | `building_chicken_coop.webp`        |
| `duck_pen`            | Chuồng vịt              | `agriculture` | `3×3`     | 96×96                 | Phaser Graphics (Procedural) | 1024×1024         | 96×110        | (0.5, 0.85) | `building_duck_pen.webp`            |
| `pig_pen`             | Chuồng heo              | `agriculture` | `3×3`     | 96×96                 | Phaser Graphics (Procedural) | 1024×1024         | 96×110        | (0.5, 0.85) | `building_pig_pen.webp`             |
| `cattle_shed`         | Chuồng trâu bò          | `agriculture` | `3×3`     | 96×96                 | Phaser Graphics (Procedural) | 1024×1024         | 96×110        | (0.5, 0.85) | `building_cattle_shed.webp`         |
| `logging_camp`        | Trại đốn gỗ             | `extraction`  | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_logging_camp.webp`        |
| `quarry`              | Khu khai thác đá        | `extraction`  | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_quarry.webp`              |
| `clay_pit`            | Khu khai thác đất sét   | `extraction`  | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_clay_pit.webp`            |
| `ore_mine`            | Mỏ quặng                | `extraction`  | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_ore_mine.webp`            |
| `rice_mill`           | Nhà xay xát             | `production`  | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_rice_mill.webp`           |
| `carpentry_shop`      | Xưởng mộc               | `production`  | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_carpentry_shop.webp`      |
| `brick_kiln`          | Lò gạch                 | `production`  | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_brick_kiln.webp`          |
| `tile_kiln`           | Lò nung ngói            | `production`  | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_tile_kiln.webp`           |
| `pottery_kiln`        | Lò gốm                  | `production`  | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_pottery_kiln.webp`        |
| `distillery`          | Lò rượu                 | `production`  | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_distillery.webp`          |
| `smithy`              | Lò rèn                  | `production`  | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_smithy.webp`              |
| `sugar_house`         | Lò đường                | `production`  | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_sugar_house.webp`         |
| `fish_sauce_workshop` | Xưởng nước mắm          | `production`  | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_fish_sauce_workshop.webp` |
| `weaving_shop`        | Xưởng đan lát           | `production`  | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_weaving_shop.webp`        |
| `compost_yard`        | Khu ủ phân              | `production`  | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_compost_yard.webp`        |
| `storehouse`          | Kho vật liệu            | `logistics`   | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_storehouse.webp`          |
| `granary`             | Kho lương thực          | `logistics`   | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_granary.webp`             |
| `river_dock`          | Bến sông                | `logistics`   | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_river_dock.webp`          |
| `market`              | Chợ quê                 | `logistics`   | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_market.webp`              |
| `communal_house`      | Đình làng               | `culture`     | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 1024×1024         | 64×74         | (0.5, 0.85) | `building_communal_house.webp`      |
| `village_gate`        | Cổng làng               | `culture`     | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 1024×1024         | 64×74         | (0.5, 0.85) | `building_village_gate.webp`        |
| `courtyard`           | Sân đình                | `culture`     | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_courtyard.webp`           |
| `village_school`      | Trường làng             | `culture`     | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_village_school.webp`      |
| `banyan_tree`         | Cây đa                  | `culture`     | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 1024×1024         | 64×74         | (0.5, 0.85) | `building_banyan_tree.webp`         |
| `culture_hall`        | Nhà văn hóa             | `culture`     | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 1024×1024         | 64×74         | (0.5, 0.85) | `building_culture_hall.webp`        |
| `water_pump`          | Trạm bơm nước           | `technology`  | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_water_pump.webp`          |
| `mechanized_mill`     | Nhà máy xay xát cơ giới | `technology`  | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_mechanized_mill.webp`     |
| `power_station`       | Trạm điện               | `technology`  | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_power_station.webp`       |
| `biogas_station`      | Trạm biogas             | `technology`  | `2×2`     | 64×64                 | Phaser Graphics (Procedural) | 512×512           | 64×74         | (0.5, 0.85) | `building_biogas_station.webp`      |

## 2. Biến thể Nâng cấp (5 nâng cấp)

| Upgrade ID                     | Tên tiếng Việt               | Ảnh nguồn HD | Tên file chuẩn                                       |
| ------------------------------ | ---------------------------- | ------------ | ---------------------------------------------------- |
| `upgrade_straw_to_tile_house`  | Nâng cấp Nhà gỗ mái ngói     | 1024×1024    | `building_upgrade_upgrade_straw_to_tile_house.webp`  |
| `upgrade_tile_to_three_bay`    | Nâng cấp Nhà ba gian         | 1024×1024    | `building_upgrade_upgrade_tile_to_three_bay.webp`    |
| `upgrade_storehouse_expanded`  | Mở rộng Kho vật liệu         | 1024×1024    | `building_upgrade_upgrade_storehouse_expanded.webp`  |
| `upgrade_rice_field_irrigated` | Ruộng lúa tưới tiêu cải tiến | 1024×1024    | `building_upgrade_upgrade_rice_field_irrigated.webp` |
| `upgrade_rice_mill_improved`   | Nhà xay xát cải tiến         | 1024×1024    | `building_upgrade_upgrade_rice_mill_improved.webp`   |

## 3. Giai đoạn Thi công (5 giai đoạn trung gian)

| Stage        | Mô tả hình ảnh                            | Ảnh nguồn HD | Tên file chuẩn                       |
| ------------ | ----------------------------------------- | ------------ | ------------------------------------ |
| `planned`    | Cọc tre căng dây đánh dấu nền móng        | 512×512      | `construction_stage_planned.webp`    |
| `foundation` | Nền đất đầm & móng gạch/đá                | 512×512      | `construction_stage_foundation.webp` |
| `framing`    | Khung cột kèo gỗ & giàn giáo tre          | 512×512      | `construction_stage_framing.webp`    |
| `roofing`    | Lợp mái tranh / ngói đang dang dở         | 512×512      | `construction_stage_roofing.webp`    |
| `finishing`  | Hoàn thiện tường vách, cửa & dọn vật liệu | 512×512      | `construction_stage_finishing.webp`  |
