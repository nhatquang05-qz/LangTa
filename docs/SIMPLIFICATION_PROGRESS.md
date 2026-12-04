# Tiến độ đơn giản hóa gameplay · 2026-12-03

## Đã thực hiện

### Xác minh 2026-12-04

- Đã sửa job xây dựng mồ côi giữ nhân công, hủy task và cập nhật navigation. Không sửa assertion kiểm thử.
- Typecheck, lint, build, Problems và 92/92 kiểm thử đạt. Asset validation chạy được, còn 194 asset HD chưa có (11 MustHave); bundle còn cảnh báo kích thước.
- Đã định dạng các file thay đổi; format toàn repo còn báo 7 tài liệu cũ ngoài phạm vi. Đã xóa file debug tạm.
- Cloud browser smoke còn lỗi: đọc latest khi POST save chưa kết thúc. Đã bổ sung chờ checkpoint đang chạy và ngăn báo thành công khi mất phiên; cần xác minh tiếp, chưa coi cloud hoàn tất.
- Đã đọc BuildingRenderer; chưa sửa renderer trong lượt này.

- Làng mới mở vùng 32×32; mở thêm đất theo cấp. Chặn xây, khai thác, cải tạo và đường đi ngoài vùng mở. Vật thể ngoài vùng mở nằm trong dữ liệu dự trữ, không vào registry hoạt động. Save cũ giữ toàn bộ đất đã có.
- Quy đổi các loại đất cũ sang đất thường khi tạo làng mới hoặc khôi phục. Giữ độ sâu nước phục vụ collision/hình ảnh. Đất thường ↔ đường đổi tức thì, miễn phí; hỗ trợ chọn ô hoặc kéo vùng tối đa 1.024 ô. Không lấp nước miễn phí.
- Rau lớn trong 60 tick, lúa 160 tick ở tốc độ cố định; bỏ độ ẩm/màu mỡ khỏi điều kiện tăng trưởng và UI. Rau, cá, trứng và một số nông sản đã nhập kho được dùng làm thức ăn cơ bản. Nhân công thật vẫn gieo, thu hoạch, vận chuyển.
- Store dùng `activePanel` và `activeModal`, Escape đóng lớp trên cùng; modal chặn input game. Inspector trực tiếp giữ controls nghiệp vụ. Thêm tiến độ canh tác, EXP và thông báo tăng tài nguyên nhập kho thực tế.
- Autosave IndexedDB, khôi phục lúc khởi động, checkpoint khi ẩn trang, đồng bộ cloud qua revision/idempotency. Mỗi làng mới có ID riêng. Không serialize navigation grid dẫn xuất.
- Sửa server luôn dùng RAM dù có cấu hình MySQL: thêm repository SQL, transaction tạo user/save, khóa hàng world khi cập nhật revision. Không thay đổi dữ liệu cũ hoặc thêm dependency runtime.

## Xác minh đến thời điểm hiện tại

- Typecheck và lint đã qua trước các bổ sung cuối; cần chạy lại toàn bộ kiểm tra lúc kết thúc.
- Bộ kiểm thử cũ từng phát hiện lỗi cấu hình crop/terrain và navigation; đã sửa nguyên nhân, 20 test catalog/navigation sau đó đạt.
- 3 test mới về mở đất, đổi đường miễn phí, tăng trưởng rau đạt.
- MySQL thật: `db:status` xác nhận migration 001/002; `node --test tests/integration/mysql-live.mjs` đạt đăng ký, login/logout, profile, lưu/đọc lại, tranh chấp revision và idempotency. Test chỉ xóa fixture do chính nó tạo.
- Browser smoke đang chạy bằng Playwright tạm thời vì công cụ browser tích hợp lỗi. Đã phát hiện và sửa thiếu cập nhật world khi đổi đường, và allowedTerrain riêng của ruộng/vườn còn yêu cầu đất phù sa.

## Còn phải hoàn tất

- Hoàn thành browser smoke: thu hoạch/nhập kho, reload, StrictMode, camera và responsive; kiểm tra cloud/offline/conflict qua UI.
- Rà soát giới hạn retry, chuyển làng khi đang lưu, xóa làng hiện tại, trạng thái load lỗi.
- Đo lại hiệu năng sau sửa và chạy assets/typecheck/lint/format/test/build.
- Lưu ý: generator vẫn sinh dữ liệu nền của toàn bản đồ một lần; hệ thống mở đất hiện dùng vùng chữ nhật mở rộng. Chưa chuyển generator sang sinh tài nguyên từng vùng theo yêu cầu.

## Cấu hình backend

Giữ `.env` ngoài Git. Cần `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `CLIENT_ORIGIN`, `SESSION_SECRET`. `MAX_SNAPSHOT_MB` mặc định 128, cấu hình MySQL `max_allowed_packet` phải đủ cho snapshot lớn. Backend hiện đã kết nối được MySQL trên máy phát triển.
