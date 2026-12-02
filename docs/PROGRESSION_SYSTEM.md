# Hệ thống Phát triển Làng (Phase 7.1)

## 1. Tổng quan

Hệ thống phát triển làng (`packages/simulation/src/progression/system.ts`, `unlocks.ts`) quản lý hành trình từ Cấp 1 đến Cấp 50 qua 6 bậc (`Xóm nhỏ`, `Thôn`, `Làng`, `Làng nghề`, `Làng kiểu mẫu`, `Thị trấn`) với một nguồn chân lý duy nhất `VillageState.progression` và `VillageState.villageLevel`.

## 2. Kinh nghiệm (EXP) & Chống trùng lặp

- EXP được cộng qua `grantVillageExperience(state, amount, uniqueKey, reason)` kèm tập `awardedExpKeys` ngăn cộng trùng sự kiện hoàn thành công trình, thu hoạch, sản xuất, nghiên cứu, lễ hội hay thành tựu.
- Không cộng EXP từ thao tác UI, hủy công trường, hay chuyển hàng giữa hai kho.

## 3. Lên cấp (`evaluateLevelUp` & `performVillageLevelUp`)

- Kiểm tra đồng thời EXP, dân số, hạnh phúc, lương thực ăn được, ngân quỹ, tri thức và công trình mốc (từ `packages/game-data/src/progression.ts`).
- Bảo toàn EXP dư sau khi lên cấp, chặn vượt cấp 50 và cập nhật bậc (`tierId`).

## 4. Bộ giải điều kiện mở khóa tập trung (`unlocks.ts`)

- `resolveUnlockCondition` và các helper (`isBuildingUnlocked`, `isTechnologyUnlocked`, `isRecipeUnlocked`, `isCropUnlocked`, `isAnimalUnlocked`, `isOccupationUnlocked`) được dùng chung giữa Simulation và UI.

## 5. Thành tựu & Thống kê

- 14 thành tựu tiếng Việt trong `achievementsCatalog` (`packages/game-data/src/progressionData.ts`), mỗi phần thưởng chỉ nhận đúng 1 lần (`rewardClaimed`).
- `VillageStatistics` dùng bộ đếm gọn nhẹ, tương thích save/load không lưu lịch sử sự kiện vô hạn.
