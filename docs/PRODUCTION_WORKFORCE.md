# Hệ thống Nhân lực Sản xuất, Chăn nuôi & Thủy sản Thực

## 1. Sản xuất Xưởng (`packages/simulation/src/economy/production.ts`)
- **Đã loại bỏ hoàn toàn** công thức giả `Math.min(recipe.workers, workingAgeCount)`.
- Mỗi xưởng hoàn thiện có lệnh sản xuất hoạt động sẽ tạo công việc thực (`cooking` cho Bếp chung, `manufacturing` cho Xay lúa, Giếng nước, Lò gạch, Xưởng mộc, Khung dệt...) trong `syncWorkplaceJobs`.
- Tiến độ mẻ sản xuất (`completedWork`) **chỉ tăng** bằng tổng `WorkContribution.amount` của những thợ đã thực sự tới WorkPoint của xưởng và đang ở trạng thái `IN_PROGRESS`.
- Nếu `desiredWorkers = 0` hoặc thợ chưa tới xưởng → `workDelta = 0`, nguyên liệu không bị trừ sớm, trạng thái hiển thị rõ `"Chờ nhân công tại xưởng."`.
- Khi có thợ tại xưởng, nguyên liệu đầu vào được trừ nguyên tử đúng 1 lần khi bắt đầu mẻ (`inputsConsumedForBatch = true`), không bao giờ trừ lặp khi lưu/tải game.

## 2. Chăn nuôi & Thủy sản (`packages/simulation/src/economy/aquaculture.ts`)
- Tăng trưởng sinh học của đàn vật nuôi và cá vẫn diễn ra tự nhiên theo thời gian mô phỏng dựa trên lượng thức ăn/nước hiện có trong chuồng/ao.
- Mọi thao tác **cho ăn, cấp nước (`FEED_ANIMALS`, `FEED_POND`)** và **thu hoạch (`COLLECT_ANIMAL`, `HARVEST_POND`)** đều đòi hỏi công nhân thực sự tới WorkPoint của chuồng hoặc bờ ao khô ráo.
- Khi cá đạt `growthProgress >= 1`, ao chuyển sang `READY_TO_HARVEST` và chờ người tới bờ ao thu hoạch, không tự thu hoạch không cần người.
