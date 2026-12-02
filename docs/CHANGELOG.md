# Lịch sử thay đổi

## 2026-12-02 · Phase 0.2

- Bổ sung 10 danh mục, scenario 5 dân, cấu hình thời gian và 50 cấp làng. Bổ sung đồ đan lát cho đầu ra của xưởng tre.
- Tách definition và instance trong shared. Thêm registry, kiểm tra nguồn cung, điều kiện mở khóa, vòng phụ thuộc và tính hợp lệ của scenario.
- Mở rộng bộ test Node.js với dữ liệu hợp lệ và các trường hợp cố tình sai. Bổ sung tài liệu danh mục, cân bằng và chuỗi sản xuất.
- Review Phase 0.2: sửa `allowedTerrain` cho 4 chuồng chăn nuôi, sửa nghịch lý chi phí nâng cấp `three_bay_house`, đồng bộ điều kiện công nghệ `crop_rotation` cho `sugarcane`, bổ sung kiểm tra nước/bảo trì/tier trong `reachability.ts`, thêm kiểm tra trùng lặp và cạnh phụ thuộc `animals.housingIds` trong `validation.ts`, bổ sung unit test tương ứng và chuẩn hóa tiêu đề [DECISIONS.md](DECISIONS.md).

## 2026-12-02 · Phase 0.1

- Hoàn thiện npm workspaces và cấu hình TypeScript strict, ESLint, Prettier.
- Tích hợp ba scene Phaser với React StrictMode, canvas responsive và công tắc lưới qua Zustand.
- Thêm hợp đồng simulation, cấu hình tick, danh mục dữ liệu và kiểm thử đầu tiên.
- Tạo cấu trúc dự phòng cho server, database, kiểm thử và tài liệu dự án.
- Review Phase 0.1: sửa lỗi cấu hình ESLint không kích hoạt plugin React ở `apps/client`, gia cố vòng đời `lifecycle.ts` / `WorldScene.ts`, đồng bộ strict flags trong `tsconfig.packages.json`, bỏ `devDependencies` trùng lặp và dọn tài nguyên mẫu Vite dư thừa.
