# LangTa — Báo cáo Kiểm định Chất lượng Hoạt ảnh (Animation Quality Report)

**Ngày kiểm định:** 2026-12-03  
**Bộ tài nguyên kiểm định:** `LangTa_Villager_Animation_Full_Pack` (18 sheets: 8 runtime candidates + 10 draft sheets)  
**Quy chuẩn kiểm định:** `1024×1536` (`256×384`/frame, 4×4, alpha trong suốt, đủ 4 hướng South/West/East/North, không cắt khung, không nhòe phóng to, đồng nhất khuôn mặt/trang phục/tỷ lệ và điểm chạm chân).

---

## 1. Bảng kết quả kiểm định 18 Animation

|   # | Animation ID | File kiểm định                                      | Trạng thái                                   | Runtime đang dùng                  | Đánh giá chi tiết                                                                                                                |
| --: | ------------ | --------------------------------------------------- | -------------------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
|   1 | `IDLE`       | `villager_farmer_idle_sheet.webp`                   | **VERIFIED** (`INTEGRATED`)                  | Sheet chính thức (3 FPS)           | Đạt chuẩn: 4 hướng rõ nét, nhịp thở nhẹ tự nhiên, chân thẳng hàng, alpha sạch.                                                   |
|   2 | `WALK`       | `villager_farmer_walk_sheet.webp`                   | **VERIFIED** (`INTEGRATED`)                  | Sheet chính thức (8 FPS)           | Đạt chuẩn: bước đi 4 hướng mượt, đồng nhất kích thước và điểm chạm chân.                                                         |
|   3 | `CARRY`      | `villager_farmer_carry_sheet.webp`                  | **VERIFIED** (`INTEGRATED`)                  | Sheet chính thức (8 FPS)           | Đạt chuẩn: mang thùng gỗ 4 hướng rõ ràng (hướng North quay lưng hợp lý), không cần vẽ thùng ngoài.                               |
|   4 | `BUILD`      | `villager_farmer_build_sheet.webp`                  | **VERIFIED** (`INTEGRATED`)                  | Sheet chính thức (6 FPS)           | Đạt chuẩn: 4 hướng đóng búa + bàn gỗ, frame 3 va chạm có tia sáng khớp hiệu ứng bụi/vụn gỗ.                                      |
|   5 | `CHOP`       | `villager_farmer_chop_sheet.webp`                   | **VERIFIED** (`INTEGRATED`)                  | Sheet chính thức (5 FPS)           | Đạt chuẩn: 4 hướng vung rìu chặt gỗ/tre rõ nét, đồng nhất trang phục & nón lá.                                                   |
|   6 | `MINE`       | `villager_farmer_mine_sheet.webp`                   | **VERIFIED** (`INTEGRATED`)                  | Sheet chính thức (5 FPS)           | Đạt chuẩn: 4 hướng vung cuốc chim đập đá/quặng sắc nét, alpha sạch.                                                              |
|   7 | `DIG`        | `villager_farmer_dig_sheet.webp`                    | **VERIFIED** (`INTEGRATED`)                  | Sheet chính thức (5 FPS)           | Đạt chuẩn: 4 hướng cuốc đất/đào ao rõ nét, tư thế cúi giữ nguyên tỷ lệ cơ thể.                                                   |
|   8 | `PLANT`      | `villager_farmer_plant_sheet.webp`                  | **VERIFIED** (`INTEGRATED`)                  | Sheet chính thức (5 FPS)           | Đạt chuẩn: 4 hướng đeo túi hạt giống và rải hạt tự nhiên.                                                                        |
|   9 | `WATER`      | `draft-sheets/villager_farmer_water_sheet.webp`     | **NEEDS_REPLACEMENT** (`DRAFT` → `FALLBACK`) | Fallback `PLANT` + hạt nước        | Không đạt: cắt từ ảnh tổng quan độ phân giải thấp nên bị nhòe; hàng South quay mặt sang West; frame 0 hàng East bị cắt mép phải. |
|  10 | `HARVEST`    | `draft-sheets/villager_farmer_harvest_sheet.webp`   | **NEEDS_REPLACEMENT** (`DRAFT` → `FALLBACK`) | Fallback `DIG` + tia thu hoạch     | Không đạt: nhòe nặng; hàng South quay mặt sang West; dụng cụ liềm/bó lúa đổi bất nhất giữa các frame.                            |
|  11 | `FISH`       | `draft-sheets/villager_farmer_fish_sheet.webp`      | **NEEDS_REPLACEMENT** (`DRAFT` → `FALLBACK`) | Fallback `IDLE` + gợn sóng nước    | Không đạt: nhòe nặng, cần câu mờ vỡ, hàng South lệch hướng sang ngang.                                                           |
|  12 | `FEED`       | `draft-sheets/villager_farmer_feed_sheet.webp`      | **NEEDS_REPLACEMENT** (`DRAFT` → `FALLBACK`) | Fallback `PLANT` + hạt rải         | Không đạt: nhòe và vẽ dính sẵn gà nhỏ vào frame (gây trùng lặp với thực thể vật nuôi).                                           |
|  13 | `COOK`       | `draft-sheets/villager_farmer_cook_sheet.webp`      | **NEEDS_REPLACEMENT** (`DRAFT` → `FALLBACK`) | Fallback `IDLE` + khói hơi nước    | Không đạt: nhòe, vẽ dính bếp than/nồi lớn (trùng bếp công trình), hàng West mất bếp ở frame 1–3, hàng North cắt chóp nón lá.     |
|  14 | `EAT`        | `draft-sheets/villager_farmer_eat_sheet.webp`       | **NEEDS_REPLACEMENT** (`DRAFT` → `FALLBACK`) | Fallback `IDLE`                    | Không đạt: khuôn mặt và bát cơm nhòe nặng; hàng North cắt chóp nón lá.                                                           |
|  15 | `DRINK`      | `draft-sheets/villager_farmer_drink_sheet.webp`     | **NEEDS_REPLACEMENT** (`DRAFT` → `FALLBACK`) | Fallback `IDLE`                    | Không đạt: nhòe nặng, hàng North cắt chóp nón lá.                                                                                |
|  16 | `REST`       | `draft-sheets/villager_farmer_rest_sheet.webp`      | **NEEDS_REPLACEMENT** (`DRAFT` → `FALLBACK`) | Fallback `IDLE`                    | Không đạt: nhòe, tư thế ngồi lặp gần như giống hệt giữa các hàng hướng.                                                          |
|  17 | `SLEEP`      | `draft-sheets/villager_farmer_sleep_sheet.webp`     | **NEEDS_REPLACEMENT** (`DRAFT` → `FALLBACK`) | Indoor sleeping / Fallback `IDLE`  | Không đạt: nhòe, cùng 1 dáng nằm ngang lặp nguyên xi trên cả 4 hàng hướng.                                                       |
|  18 | `CELEBRATE`  | `draft-sheets/villager_farmer_celebrate_sheet.webp` | **NEEDS_REPLACEMENT** (`DRAFT` → `FALLBACK`) | Fallback `IDLE` + pháo giấy lễ hội | Không đạt: nhòe, hàng West/East vẫn quay mặt về South, hàng North cắt chóp nón lá.                                               |

---

## 2. Kết luận Quality Gate

- **Đạt chuẩn & đã kích hoạt trong gameplay:** **8/18** (`IDLE`, `WALK`, `CARRY`, `BUILD`, `CHOP`, `MINE`, `DIG`, `PLANT`).
- **Chưa đạt chuẩn (giữ ở trạng thái `NEEDS_REPLACEMENT` + fallback sạch):** **10/18** (`WATER`, `HARVEST`, `FISH`, `FEED`, `COOK`, `EAT`, `DRINK`, `REST`, `SLEEP`, `CELEBRATE`). Không có draft sheet nào bị nhòe được kích hoạt tự động trong gameplay.
