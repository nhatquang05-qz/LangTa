# Hệ thống Dân làng (Villager System)

Tài liệu mô tả kiến trúc **Villager System** triển khai ở Phase 3.1. Hệ thống biến cư dân làng từ con số dân số tĩnh thành các thực thể độc lập có danh tính tiếng Việt tất định, độ tuổi, giai đoạn sống, tính cách, kỹ năng, nhu cầu, nghề nghiệp, nhà ở và hiển thị trên bản đồ.

## 1. Mô hình dữ liệu (`packages/shared/src/villagers.ts`)

- `VillagerInstance`: thực thể dân làng độc lập, chứa:
  - Danh tính & nhân khẩu: `id`, `definitionId`, `firstName`, `middleName`, `lastName`, `fullName`, `gender` (`male` | `female`), `age` (năm), `ageDays`, `lifeStage` (`child` | `teenager` | `adult` | `elder`).
  - Tính cách, kỹ năng, nhu cầu: `traits` (1–3 ID), `skills` (`Record<VillagerSkillId, VillagerSkillProgress>` với `level`, `experience`, `nextLevelExperience`), `needs` (`VillagerNeeds` gồm 7 chỉ số `0–100`).
  - Công việc & nhà ở: `occupationId`, `workplaceBuildingId`, `homeBuildingId`, `currentTaskId`, `state`.
  - Vị trí & ngoại hình: `position` (`tileX`, `tileY`, `worldX`, `worldY`, `facing`), `appearance` (`bodyStyle`, `skinTone`, `hairStyle`, `hairColor`, `clothingStyle`, `clothingColor`, `headwear`, `accessory`).
  - Dấu thời gian mô phỏng: `createdAtTick`, `updatedAtTick`.
- `VillageState` (trong `packages/shared/src/buildings.ts`): bổ sung `villagers: readonly VillagerInstance[]` và `nextVillagerSeq: number`. Trường `population` và `workforcePool` được đồng bộ trực tiếp từ Villager Registry.
- 10 domain events trong `VillagerDomainEvent`: `VILLAGER_SPAWNED`, `VILLAGER_HOME_ASSIGNED`, `VILLAGER_HOME_UNASSIGNED`, `VILLAGER_OCCUPATION_CHANGED`, `VILLAGER_STATE_CHANGED`, `VILLAGER_SKILL_GAINED_EXP`, `VILLAGER_SKILL_LEVELED_UP`, `VILLAGER_NEED_CHANGED`, `VILLAGER_NEED_CRITICAL`, `VILLAGER_POPULATION_CHANGED`.

## 2. Sinh dân làng tất định (`packages/simulation/src/villagers/generator.ts`)

- `generateStartingVillagers` sử dụng một luồng PRNG tách biệt hoàn toàn khỏi world generation bằng seed tổng hợp `['villagers', world.version, world.seed]` qua `createSeededRandom`.
- Cùng một `world.seed` và cấu hình luôn sinh ra danh sách dân làng giống hệt nhau (ID, họ tên, giới tính, tuổi, tính cách, ngoại hình, vị trí, nhà ở) mà không làm thay đổi địa hình hay tài nguyên đã sinh ở Phase 1.1.
- Dân khởi đầu sinh đúng `startingScenario.population` (5 người), cân bằng giới tính, tuổi trong khoảng trưởng thành (`18–50`), `state = 'idle'`, nghề khởi đầu theo cấu hình `startingOccupations` (`farmer`, `builder`, `woodcutter`, `cook`, `farmer`).
- Mọi dân khởi đầu đều được kiểm tra vị trí hợp lệ trước khi đặt và phân bổ tuần tự vào các nhà ở hoàn chỉnh (`completed`).

## 3. Kho tên tiếng Việt (`packages/game-data/src/villagers.ts`)

- `vietnameseNames` lưu tập trung theo cấu hình dữ liệu, không hardcode trong simulation:
  - 16 họ phổ biến Việt Nam (`Nguyễn`, `Trần`, `Lê`, `Phạm`, `Hoàng`, `Huỳnh`, `Phan`, `Vũ`, `Võ`, `Đặng`, `Bùi`, `Đỗ`, `Hồ`, `Ngô`, `Dương`, `Lý`).
  - Tên đệm và tên gọi chia riêng cho `male`, `female` và nhóm trung tính (`neutral`), mang nét bình dị nông thôn Việt Nam (`Văn`, `Hữu`, `Thị`, `Ngọc`, `Thu`, `Thanh`, `An`, `Bình`, `Hùng`, `Lan`, `Linh`, `Mai`, `Hạnh`, `Phúc`, `Thảo`, `Quang`, `Tuấn`, ...).
- Bộ sinh tránh trùng `fullName` trong cùng batch khởi đầu.

## 4. Tính cách & Modifier (`villagerTraits`, `rules.ts`)

- 14 tính cách chia thành 2 nhóm trong `packages/game-data/src/villagers.ts`:
  - **8 tích cực:** `hardworking` (Chăm chỉ), `careful` (Cẩn thận), `energetic` (Năng động), `sociable` (Hòa đồng), `skilled_hands` (Khéo tay), `quick_learner` (Ham học), `persistent` (Kiên trì), `caring` (Chu đáo).
  - **6 tiêu cực:** `lazy` (Lười biếng), `shy` (Nhút nhát), `hot_tempered` (Nóng tính), `gluttonous` (Háu ăn), `impatient` (Thiếu kiên nhẫn), `forgetful` (Hay quên).
- Ràng buộc xung khắc đối xứng (`incompatibleIds`): `hardworking ↔ lazy`, `energetic ↔ lazy`, `careful ↔ impatient`, `persistent ↔ impatient`, `sociable ↔ shy`, `caring ↔ hot_tempered`, `quick_learner ↔ forgetful`.
- Mỗi dân làng có từ `1` đến `3` tính cách (không trùng, không xung khắc). Hàm `computeVillagerTraitModifiers` tổng hợp cộng dồn các hệ số (`workEfficiency`, `craftingEfficiency`, `movementSpeed`, `energyConsumption`, `foodConsumption`, `socialGain`, `experienceGain`) để phục vụ Job System & Needs Simulation sau này.

## 5. Độ tuổi & Giai đoạn sống (`lifeStages`)

| Giai đoạn  | Tên tiếng Việt | Độ tuổi | Lao động (`canWork`) | Giữ nghề (`canHoldOccupation`) |
| ---------- | -------------- | ------- | -------------------- | ------------------------------ |
| `child`    | Trẻ em         | 0–12    | Không                | Không                          |
| `teenager` | Thiếu niên     | 13–17   | Không                | Không                          |
| `adult`    | Trưởng thành   | 18–59   | Có                   | Có                             |
| `elder`    | Cao tuổi       | 60+     | Không                | Không                          |

- Hàm `resolveLifeStageFromAge` suy ra giai đoạn sống từ `age`; `canVillagerWork` dựa trên cấu hình `lifeStages`.
- Phase 3.1 chưa chạy lão hóa tự động theo ngày game (thuộc các phase sau).

## 6. Nền tảng Nghề nghiệp (`changeVillagerOccupation`)

- Tái sử dụng 16 nghề từ `catalogs.occupations` của Phase 0.2.
- Nghề MVP (cấp 1–5) khả dụng ngay theo cấp làng mở khóa (`farmer`, `woodcutter`, `builder`, `cook`, `mason`, `miller`, `carpenter`, v.v.); các nghề cấp cao hơn (`tier: 'future'` hoặc chưa đạt cấp làng mở khóa) hiển thị rõ nhãn _Coming Soon_ / điều kiện mở khóa trong UI và bị chặn đổi ở simulation với mã `OCCUPATION_NOT_UNLOCKED`.
- `changeVillagerOccupation` kiểm tra: tồn tại dân làng, tồn tại nghề, giai đoạn sống được phép giữ nghề (`VILLAGER_CANNOT_WORK`), tier MVP và `unlock.villageLevel <= state.villageLevel`, phát sự kiện `VILLAGER_OCCUPATION_CHANGED`.

## 7. Nền tảng Kỹ năng (`villagerSkills`, `grantVillagerSkillExperience`)

- Giữ nguyên 10 `Skill` của Phase 0.2 (`farming`, `fishing`, `construction`, `gathering`, `crafting`, `cooking`, `animal_care`, `logistics`, `trading`, `research`) và mở rộng thêm 2 kỹ năng chuyên biệt trong `VillagerSkillId`: `woodworking` (Nghề mộc) và `healthcare` (Y tế) — tổng 12 kỹ năng.
- Cấu hình `skillProgressionConfig`: `minLevel = 0`, `maxLevel = 10`, `baseExpPerLevel = 50`, `expGrowthFactor = 1.5` (cấp 1 cần `75` EXP để lên cấp 2), `efficiencyPerLevel = 0.08` (`+8%` hiệu suất mỗi cấp).
- `grantVillagerSkillExperience` hỗ trợ cộng nhiều cấp trong một lần nhận EXP, áp dụng modifier `experienceGain` từ tính cách, tự kẹp ở `maxLevel = 10` và phát `VILLAGER_SKILL_GAINED_EXP` / `VILLAGER_SKILL_LEVELED_UP`.

## 8. Nền tảng Nhu cầu (`VillagerNeeds`, `needThresholds`)

- Dùng thống nhất 7 chỉ số trong `VillagerNeeds` (0–100, giá trị cao là tốt hơn, đồng bộ với `docs/GAME_BALANCE.md`):
  - `health` (Sức khỏe), `hunger` (Độ no), `thirst` (Độ đủ nước), `energy` (Thể lực), `happiness` (Hạnh phúc), `hygiene` (Vệ sinh), `social` (Giao tiếp).
- Ngưỡng phân loại (`needThresholds`):
  - `critical` (`≤ 20`): nguy cấp.
  - `low` (`21–40`): thấp.
  - `normal` (`41–70`): ổn định.
  - `high` (`> 70`): tốt.
- `updateVillagerNeed` luôn kẹp giá trị trong `0..100`, phát `VILLAGER_NEED_CHANGED` và thêm `VILLAGER_NEED_CRITICAL` khi tụt vào ngưỡng nguy cấp.
- Phase 3.1 **chưa** bật tự động giảm nhu cầu theo tick hay tiêu thụ gạo/nước.

## 9. Phân bổ Nhà ở & Tích hợp Phá dỡ (`assignVillagerHome`, `demolishBuilding`)

- Mỗi công trình nhà ở `completed` có sức chứa theo `def.housingCapacity` (Nhà tranh = 3).
- `assignVillagerHome` xác thực:
  - Công trình tồn tại, có `status === 'completed'` (chặn gán vào công trường đang xây bằng `BUILDING_NOT_COMPLETED`).
  - Công trình là nhà ở (`housingCapacity > 0`, mã lỗi `BUILDING_NOT_HOUSING`).
  - Chưa vượt quá sức chứa (`BUILDING_HOUSING_FULL`).
- Khi chuyển dân từ nhà cũ sang nhà mới, phát `VILLAGER_HOME_UNASSIGNED` rồi `VILLAGER_HOME_ASSIGNED`.
- Khi `demolishBuilding` phá dỡ một nhà ở:
  - Nếu các nhà hoàn chỉnh còn lại vẫn đủ chỗ cho dân bị ảnh hưởng, hệ thống tự động chuyển họ sang nhà còn trống và phát cặp sự kiện `VILLAGER_HOME_UNASSIGNED` / `VILLAGER_HOME_ASSIGNED`.
  - Không bao giờ để lại `homeBuildingId` trỏ tới công trình đã xóa.
  - Phá dỡ vẫn bị chặn nếu tổng chỗ ở sau khi phá nhỏ hơn tổng dân số hiện tại (`HOUSING_BELOW_POPULATION`).

## 10. Hệ thống Spawn & Kiểm tra Vị trí (`packages/simulation/src/villagers/spawn.ts`)

- `isValidVillagerSpawnTile` kiểm tra 4 điều kiện:
  1. Nằm trong biên bản đồ (`0 <= x < width`, `0 <= y < height`).
  2. Địa hình nền có `walkable === true` (không đặt trên sông/ao sâu).
  3. Không nằm trên ô đang bị chiếm bởi công trình/công trường (`occupancy`) hoặc vật thể tự nhiên chặn đường (`walkable === false`).
  4. Không chồng vị trí với dân làng khác (trừ khi toàn bộ ô hợp lệ đã hết chỗ, có fallback có kiểm soát).
- `findValidVillagerSpawnPositions` ưu tiên các điểm `world.spawn.villagers`, sau đó mở rộng bằng BFS 4 hướng có giới hạn quanh các điểm khởi đầu và trung tâm vùng khởi đầu để tìm ô đi bộ hợp lệ gần nhất.

## 11. State Machine nền tảng (`rules.ts`, `setVillagerState`)

Các trạng thái của `VillagerState`: `idle`, `moving`, `working`, `resting`, `eating`, `drinking`, `socializing`, `sleeping`, `seeking_need`.

- `VALID_VILLAGER_STATE_TRANSITIONS` định nghĩa đồ thị chuyển trạng thái hợp lệ.
- `setVillagerState` kiểm tra tính hợp lệ, cập nhật `state` và `updatedAtTick`, đồng thời phát `VILLAGER_STATE_CHANGED`.
- Ở Phase 3.1, toàn bộ dân làng đứng ở trạng thái `idle` tại vị trí hợp lệ trên bản đồ.

## 12. Hiển thị Dân làng (`apps/client/src/game/VillagerRenderer.ts`)

- Vẽ nhân vật nông thôn Việt Nam bằng đồ họa thủ tục (procedural graphics, không dùng ảnh bên ngoài):
  - Bóng đổ mặt đất, thân hình (`standard` / `slender` / `sturdy`), trang phục (`ao_nau`, `ao_ba_ba`, `ao_lao_dong`), đầu theo `skinTone`, kiểu tóc và mũ/khăn (`non_la`, `khan_ran`, `khan_doi_dau`) cùng phụ kiện (`khan_ran_neck`, `satchel`).
  - Hiệu ứng đứng thở/nhấp nhô nhẹ theo pha riêng từng dân (dừng mượt khi game pause).
  - Viền chọn/hover riêng biệt, chấm màu trạng thái và nhãn nổi hiển thị tên + nghề nghiệp khi hover hoặc đang chọn.
- Quản lý bộ nhớ theo map `villagerId -> Visual`, tự động đồng bộ thêm/sửa/xóa và dọn toàn bộ GameObject khi đổi bản đồ hoặc `WorldScene` shutdown.

## 13. Chọn & Tương tác (`WorldScene.ts`, `VillagerInspector.tsx`)

- **Thứ tự ưu tiên chọn** khi nhấp trái ở chế độ `Default` / `Inspect`:
  1. **Dân làng** (`VillagerRenderer.findAtWorldPoint`, vùng nhấn trực quan quanh nhân vật).
  2. **Công trình / Công trường** (`getBuildingAtTile`).
  3. **Ô địa hình** (`Tile`).
- Khi đang ở chế độ đặt công trình (`Build`) hoặc phá dỡ (`Demolish`), thao tác đặt/phá công trình vẫn được ưu tiên như Phase 2.1–2.2; nhấp chuột phải hoặc nhấn `Esc` bỏ chọn.
- `VillagerInspector` hiển thị chân dung theo đúng `appearance`, thông tin cá nhân, tính cách (phân biệt tích cực/tiêu cực), trạng thái, nơi ở (dropdown chuyển nhà / bỏ gán), nghề nghiệp (dropdown đổi nghề MVP & hiển thị nghề Coming Soon), 7 thanh nhu cầu với màu cảnh báo, 12 kỹ năng kèm cấp/EXP và nút **Tập trung camera**.

## 14. Bảng Quản lý Dân làng (`apps/client/src/components/VillagerPanel.tsx`)

- Mở nhanh bằng nút `Dân làng (N)` trên thanh công cụ bản đồ.
- Gồm thanh tóm tắt (Lao động, Chưa có nhà, Chỗ ở, Hạnh phúc TB) và 2 tab:
  - **Danh sách dân cư:** tìm theo tên, lọc theo nghề/giai đoạn sống/nhà ở, sắp xếp theo tên/tuổi/hạnh phúc, đổi nghề trực tiếp trên từng dòng, chọn để mở Inspector và nút tập trung camera tới vị trí dân.
  - **Nghề nghiệp:** phân bổ số lượng dân theo cả 16 nghề, hiển thị kỹ năng chính và trạng thái mở khóa (`MVP` vs `Coming Soon`).

## 15. Tích hợp với Nhân công Thi công Tạm thời & Resource HUD

- `ResourceHud` hiển thị số liệu thật từ `getPopulationSummary(state)` và `getHousingSummary(state)`: `Dân số 5/6`, `Chỗ trống 1`, `Lao động 5`, `Hạnh phúc TB 65`.
- `VillageState.population` luôn bằng `villagers.length`; `VillageState.workforcePool` luôn bằng `getWorkingAgePopulation(state)` (số dân ở giai đoạn có `canWork === true`, mặc định 5).
- Construction System Phase 2.2 vẫn tiếp tục vận hành bằng pool nhân công tạm thời này mà không tạo NPC giả.

## 16. Giới hạn đã biết trong Phase 3.1–3.3

- Phase 3.2 đã bổ sung Navigation Grid, tìm đường A*, di chuyển NPC theo simulation tick và hoạt ảnh đi bộ 4 hướng ([PATHFINDING_SYSTEM.md](PATHFINDING_SYSTEM.md), [NPC_MOVEMENT.md](NPC_MOVEMENT.md)).
- Phase 3.3 đã bổ sung Job & Task System, Job Scheduler, thay thế nhân công thi công tạm thời bằng đóng góp thực tế từ NPC kèm EXP kỹ năng xây dựng và hoạt ảnh thi công ([JOB_SYSTEM.md](JOB_SYSTEM.md), [TASK_SYSTEM.md](TASK_SYSTEM.md), [WORKFORCE_MANAGEMENT.md](WORKFORCE_MANAGEMENT.md)).
- Chưa có cơ chế tự động giảm nhu cầu theo thời gian, tiêu thụ gạo/nước, ăn uống, ngủ nghỉ, lão hóa hay sinh tử.
- Hình ảnh nhân vật là procedural placeholder; sprite pixel art chính thức thuộc giai đoạn mỹ thuật sau.

## 17. Kế hoạch tích hợp Phase 3.2 & Phase 3.3

- **Phase 3.2 — Pathfinding & NPC Movement:** dùng trực tiếp `position` (`tileX`, `tileY`, `worldX`, `worldY`, `facing`), `VillagerState` (`idle ↔ moving`) và `isValidVillagerSpawnTile` / `occupancy` để tính đường đi A* và cập nhật tọa độ mượt theo simulation tick.
- **Phase 3.3 — Job System & AI:** dùng `occupationId`, `workplaceBuildingId`, `currentTaskId`, `computeVillagerTraitModifiers`, `getSkillEfficiencyMultiplier`, `grantVillagerSkillExperience` và `getConstructionTasks` để thay `temporaryWorkforceAdapter` bằng đóng góp công thật từ từng `VillagerInstance`.
