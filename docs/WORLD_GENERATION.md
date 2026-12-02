# Sinh bản đồ đồng bằng

Trong bảng **Tạo thế giới**, nhập seed, chọn cạnh 32, 48 hoặc 64 ô rồi nhấn **Tạo bản đồ**. **Ngẫu nhiên** điền seed mới để có thể đọc hoặc sao chép trước khi tạo. Rê chuột hoặc chạm bản đồ để đọc tọa độ, ID địa hình và đặc tính nền. Ba nút dưới bản đồ điều khiển lưới, vùng khởi đầu và vật thể tự nhiên.

## Mô hình và seed

`WorldState` lưu seed đã chuẩn hóa, phiên bản thuật toán, số thứ tự lần thử, kích thước và các ô theo hàng ngang. Ô (x, y) nằm ở chỉ số `y * width + x`. Mỗi ô chứa địa hình, độ cao, độ ẩm và độ phì trong khoảng 0–1. Các cờ đi bộ, xây, canh tác, đào và chi phí di chuyển tra theo `terrainId` trong catalog. Khi xét đi bộ, simulation xét thêm va chạm của vật thể.

Vật thể và điểm tài nguyên có bảng riêng, liên kết hai chiều với ô qua ID ổn định theo tọa độ. Hai lớp này chiếm ô riêng. `buildingId` dành cho công trình trong tương lai. Các dấu trong vùng khởi đầu chỉ thể hiện phương án bố trí của scenario.

Seed số hữu hạn được chuyển thành chuỗi, bỏ khoảng trắng hai đầu và chuẩn hóa Unicode NFC. Ví dụ, số 42 và chuỗi `" 42 "` tạo cùng thế giới. Mỗi lượt băm bộ [version, seed, attempt] bằng FNV-1a trên đơn vị mã UTF-16, sau đó lấy số từ PRNG Mulberry32. Thời gian tạo đo tại client. Để tái hiện bản đồ cần cùng seed, phiên bản, cấu hình, catalog và scenario. Test có dấu kiểm SHA-256 cho thế giới chuẩn phiên bản 1.

## Pipeline phiên bản 1

1. Tạo lưới ô theo kích thước cấu hình.
2. Sinh độ cao bằng nhiễu giá trị, nội suy trơn giữa các điểm lưới.
3. Sinh trường ẩm bằng một lưới nhiễu riêng.
4. Khắc sông từ cạnh bắc tới cạnh nam. Tim sông đổi tối đa một ô mỗi hàng, bề rộng lấy mẫu theo nhiễu. Hai mép là nước nông, phần giữa là nước sâu.
5. Đặt ao ôvan có độ lệch ngang, cách sông và ao khác. Số lần tìm vị trí bị giới hạn.
6. Duyệt đa nguồn từ mặt nước để tính khoảng cách đến bờ, điều chỉnh độ ẩm và độ phì. Bờ ẩm tạo cát, vành đất gần nước ưu tiên phù sa, vùng cao tạo cụm rừng. Đất nện là địa hình tự nhiên. Các cụm đất sét, đá và quặng có mật độ theo diện tích bản đồ.
7. Rải cây gỗ, bụi tre trong rừng, bụi cỏ và đá trên đất. Mỗi vật thể có definition, lượng tài nguyên còn lại, đặc tính va chạm và asset key.
8. Tạo điểm nước, cát, đất sét, đá và quặng theo danh sách tài nguyên của địa hình. Gỗ và tre có ở vật thể tự nhiên. Quặng xuất hiện trên bản đồ dù khai mỏ là nội dung tương lai.
9. Chấm điểm các vùng đất liền gần sông dựa trên độ dốc, khoảng cách tới bờ và số vật thể. Chọn vùng tốt nhất, san bằng và dọn vật thể bên trong. Xếp dấu nhà, kho theo footprint catalog, chừa chỗ cho dân và hai hàng phù sa. Nếu thiếu gỗ, tre hoặc đá gần làng, bổ sung vật thể thích hợp ngoài ranh giới.
10. Kiểm tra bản đồ và dùng BFS bốn hướng từ góc vùng khởi đầu để tìm nguồn thiết yếu. Có thể tiếp cận cây hoặc đá chặn đường từ một ô kề. Khoảng cách tính theo số bước, kể cả bước tiếp cận nguồn.
11. Trả về trạng thái cùng thống kê khi hợp lệ. Nếu hết số lần thử, trả về số lần và lỗi của lần cuối. Cấu hình sai trả lỗi trước lần thử đầu tiên.

## Cấu hình mặc định

Nguồn cấu hình là `packages/game-data/src/world.ts`. Kích thước 32 × 32 và cỡ ô 32 px lấy từ scenario. Các ngưỡng dưới đây là giá trị cân bằng tạm thời.

| Tham số                    | Mặc định                                  |
| -------------------------- | ----------------------------------------- |
| Bề rộng sông               | 3–5 ô                                     |
| Ao                         | 2 ao, bán kính tham chiếu 2 ô             |
| Vùng khởi đầu              | 8 × 6 ô, 2 nhà tranh, 1 kho, 5 vị trí dân |
| Nguồn thiết yếu            | Gỗ, tre, đá, nước trong 14 bước           |
| Ngưỡng mặt nước / rừng     | Tối đa 28% nước, tối thiểu 5,5% rừng      |
| Ngưỡng canh tác / xây dựng | Tối thiểu 7% / 45% tổng số ô              |
| Lượt tạo                   | Tối đa 8 lần cho mỗi yêu cầu              |

Validator kiểm tra tọa độ, số ô, khóa tham chiếu, trùng chỗ, mặt cắt và liên thông của sông, số ao, kích thước ao, bảy nguồn tài nguyên, tỷ lệ diện tích và tính hợp lệ của các dấu khởi đầu. Số liệu đất xây dựng và canh tác chỉ tính ô trống. Đất xây dựng loại trừ mặt nước, kể cả nước nông có thể dùng cho ao cá chuyên dụng.

## Kiểm tra và giới hạn

Chạy `npm test` để kiểm tra cùng seed, nhiều kích thước, seed biên (rỗng, dài, Unicode, số), cấu hình sai, đột biến dữ liệu sai, vùng khởi đầu bị cô lập, giới hạn retry và batch `delta-0` đến `delta-99`. Lỗi batch ghi rõ seed để tái hiện trên panel. Khi thay đổi thuật toán làm đổi bản đồ, cần xét nâng phiên bản và cập nhật mẫu kiểm tra.

Phiên bản 1 sinh một sông theo trục bắc–nam. Độ cao và độ ẩm phục vụ phân vùng địa hình. Bản đồ dùng màu, họa tiết pixel và marker tạm. Góc nhìn bao trọn bản đồ. Sinh và kiểm tra chạy đồng bộ, được giới hạn ở các cạnh từ 32 đến 64 ô. Thời gian do panel ghi nhận bao gồm các lượt thử và validation, kết thúc trước bước vẽ.
