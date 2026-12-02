# Danh mục dữ liệu

Phase 0.2 cung cấp 10 danh mục trong `@langta/game-data`. ID tiếng Anh dùng snake_case và duy nhất trong từng danh mục. Ví dụ, `animals.fish` là đàn cá, còn `resources.fish` là cá thu hoạch. Tên và mô tả tiếng Việt dùng để hiển thị. Asset key dành cho bước nối hình ảnh sau này.

| Danh mục      | Số lượng | Dữ liệu chính                                                                           |
| ------------- | -------: | --------------------------------------------------------------------------------------- |
| resources     |       39 | Đơn vị, kho hoặc sổ cái, giao thương, hạn bảo quản theo ngày game                       |
| buildings     |       48 | Nhóm, số ô, chi phí, sức chứa, địa hình, nghề sản xuất qua công thức, nâng cấp          |
| crops         |        7 | Công trình, giai đoạn tăng trưởng, mùa, nước, hạt giống, tái thu hoạch                  |
| animals       |        6 | Chuồng, nước, thức ăn, sức khỏe, tuổi sinh sản và chu kỳ cho sản phẩm                   |
| occupations   |       16 | Công việc, kỹ năng và hệ số năng suất. `professions` là tên truy cập tương thích từ 0.1 |
| recipes       |       14 | Đầu vào, đầu ra, cơ sở, nghề, số lao động và phút game mỗi mẻ                           |
| terrain       |       10 | Di chuyển, canh tác, xây dựng, đào, tài nguyên tự nhiên                                 |
| technologies  |       10 | Mỗi nhánh một công nghệ, chi phí nghiên cứu, điều kiện tiên quyết và nội dung mở        |
| villageLevels |       50 | Sáu giai đoạn, chỉ tiêu thăng cấp và phần tăng chiều dài cạnh bản đồ                    |
| villagers     |        1 | Mẫu người trưởng thành, tên, tính cách, tuổi, 7 nhu cầu, 10 kỹ năng và lịch trong ngày  |

Từ Phase 3.1, `packages/game-data/src/villagers.ts` bổ sung gói dữ liệu cấu hình dân làng (`villagerDataBundle`): `vietnameseNames` (16 họ, tên đệm & tên gọi theo giới tính/trung tính), `lifeStages` (4 giai đoạn), `villagerTraits` (14 tính cách có xung khắc đối xứng và modifier), `villagerSkills` (12 kỹ năng, mở rộng `woodworking` và `healthcare` trên 10 `Skill` của Phase 0.2), `skillProgressionConfig`, `needThresholds`, `villagerAppearanceCatalog` và `villagerGenerationConfig`.

Từ Phase 3.2–3.3, `packages/game-data/src/navigation.ts` bổ sung `navigationConfig` và `buildingAccessOffsets`; `packages/game-data/src/jobs.ts` bổ sung `jobDefinitions` (`construction` hoạt động + 6 định nghĩa mở rộng cho Phase 4+), `taskDefinitions`, `jobSchedulerConfig` và `defaultWorkerPreference`.

## Tra cứu và kiểm tra

```ts
import {
  balance,
  catalogs,
  createRegistry,
  gameConfig,
  registry,
  startingScenario,
  validateGameData,
} from '@langta/game-data'

const rice = registry.resources.get('rice')
const homes = registry.buildings.byCategory('housing')
const mvpBuildings = createRegistry(catalogs.buildings, 'mvp')
const diagnostics = validateGameData(
  catalogs,
  startingScenario,
  balance,
  gameConfig,
)
```

ID lạ trả về `undefined`, nhóm trống trả về danh sách rỗng. Registry đầy đủ phục vụ tra cứu thiết kế. Khi giới hạn nội dung MVP, chọn tier trước, sau đó xét đồng thời cấp làng và toàn bộ công nghệ trong `unlock`. Kiểm tra danh mục bằng `npm test`. Mỗi lỗi ghi đường dẫn đến trường sai.

## Quy ước biên tập

1. Tạo definition trong module phụ trách danh mục và đặt tier. MVP gồm cấp 1–5, phần còn lại là thiết kế tương lai.
2. Khai báo đầu vào, đầu ra bằng ID tài nguyên và số lượng nguyên dương. Đặt công trình chính ở recipe. Danh sách recipe của công trình được lập ngược từ trường này.
3. Nếu cần nghiên cứu, khai báo công nghệ ở điều kiện của nội dung và đích mở tương ứng ở công nghệ. Đồ thị phải có đường đi từ scenario khởi đầu.
4. Với nguồn ngoài công thức, dùng địa hình, thu hoạch cây/con hoặc trường `supply`. Muối và men lấy qua chợ. Đồng tiền và tri thức có nguồn từ hoạt động của làng.
5. Khi tích hợp runtime sau này, sao chép giá trị mặc định vào từng instance trước khi cập nhật. Definition dùng chung giữa nhiều instance.

Trường `outputs` của vật nuôi mô tả sản lượng định kỳ, `harvestOutputs` mô tả sản lượng khi xuất chuồng. Nước nông và mỏ có thể đặt công trình chuyên dụng khi ID địa hình nằm trong `allowedTerrain`. Cờ `walkable` quyết định khả năng đi bộ trước khi xét chi phí di chuyển.
