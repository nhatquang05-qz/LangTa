# Hệ thống Chợ Giao thương Online & Thương nhân NPC (Phase 10.2)

- **Chợ Online (`/api/v1/market/listings`):** dùng số nguyên cho giá và số lượng, ký quỹ (`escrow`) khi đăng bán, xử lý mua nguyên tử (chống mua trùng hàng cuối cùng — trả `409 LISTING_UNAVAILABLE` cho yêu cầu đến sau), tự tính tổng tiền ở server, hoàn trả đúng phần chưa bán khi hủy (`POST .../cancel`), hỗ trợ `Idempotency-Key` và tặng quà bạn bè (tối đa 5 lần/ngày, 10 đơn vị/lần).
- **Thương nhân NPC cục bộ (`packages/simulation/src/economy/merchant.ts`):** hoạt động ngoại tuyến trong kinh tế làng, có `buyPrice > sellPrice` ở mọi mặt hàng nhằm chống đầu cơ tạo xu vô hạn.
