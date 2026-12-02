# LangTa — Kế hoạch Sản xuất Tài nguyên theo Đợt (Asset Production Plan)

Toàn bộ **203 tài nguyên** được chia thành **8 đợt sản xuất** theo đúng mức độ xuất hiện trên màn hình khi người chơi bắt đầu tạo làng mới:

|   Đợt | Nhóm tài nguyên                      | Tổng số | Must-Have | High | Normal | Optional | Mục tiêu hoàn thành                                                                                    |
| ----: | ------------------------------------ | ------: | --------: | ---: | -----: | -------: | ------------------------------------------------------------------------------------------------------ |
| **1** | **Terrain & Landscape**              |      14 |         6 |    7 |      1 |        0 | Nền cỏ, đất, phù sa, nước sông nông/sâu, chuyển tiếp bờ sông                                           |
| **2** | **Nature & Vegetation**              |      10 |         2 |    4 |      3 |        1 | Cây gỗ tự nhiên, bụi tre làng, cây đa, đá/sỏi, bụi cỏ                                                  |
| **3** | **Buildings (Khởi đầu → Làng nghề)** |      58 |         4 |   23 |     31 |        0 | Ưu tiên `straw_house`, `storehouse`, `well`, `rice_field` và 5 giai đoạn thi công                      |
| **4** | **Villagers & Portraits**            |       7 |         1 |    3 |      2 |        1 | Ưu tiên nông dân mẫu (`idle/walk/work/carry`) + 2 chân dung nam/nữ                                     |
| **5** | **Crops & Animals**                  |      13 |         0 |    4 |      9 |        0 | Lúa nước 4 giai đoạn, rau, gà, cá ao → sau đó ngô/mía/trâu/bò                                          |
| **6** | **Resources & Items**                |      39 |         7 |    0 |     32 |        0 | Ưu tiên 7 icon thanh HUD trên cùng (`wood`, `stone`, `bamboo`, `rice`, `water`, `cooked_meal`, `coin`) |
| **7** | **UI & Branding**                    |      53 |         0 |    2 |     26 |       25 | Logo chính thức, ảnh nền Menu 1920×1080, 10 icon thời tiết, 16 icon nghề                               |
| **8** | **Environmental Effects**            |       9 |         0 |    2 |      4 |        3 | Bóng đổ mềm dùng chung, gợn nước, khói bếp, bụi xây dựng, đèn lồng hội                                 |

### Nguyên tắc kiểm soát chất lượng giữa các đợt

- **Chỉ chuyển sang sản xuất hàng loạt sau khi duyệt xong Đợt 0 ([FIRST_VISUAL_TEST_PACK.md](./FIRST_VISUAL_TEST_PACK.md)).**
- Mọi đợt đều phải vượt qua `npm run assets:validate` (0 cảnh báo) và kiểm tra tỷ lệ thực tế trong **Asset Showcase**.
