# Kiến trúc Hệ thống Online & Mô hình Tin cậy (Phase 10)

## 1. Hai miền kinh tế độc lập

LangTa vận hành single-player simulation tại client kết hợp tương tác online bất đồng bộ (asynchronous online interactions) qua `apps/server/src/modules/online.ts`:

- **Local Village Economy:** thuộc bản lưu single-player (IndexedDB/Cloud snapshot) và Thương nhân NPC cục bộ (`packages/simulation/src/economy/merchant.ts`).
- **Server-Authoritative Online Economy:** do backend kiểm soát tuyệt đối (`OnlineWallet`, `OnlineInventory`, `MarketplaceListing`, `Cooperative`, `OnlineEvent`).

## 2. Quy tắc ranh giới tin cậy (Trust Boundary)

- **Cấm** chuyển trực tiếp xu hay hàng hóa từ bản lưu cục bộ lên ví/kho online.
- Tài nguyên và xu online chỉ phát sinh từ Hợp đồng hằng ngày do server cấp (UTC), giao dịch chợ hợp lệ, thưởng Hợp tác xã và Sự kiện cộng đồng.
- Bảng xếp hạng cạnh tranh chỉ sử dụng điểm giao thương, đóng góp hợp tác xã và sự kiện do server xác minh — không dùng cấp làng/xu từ client save.
