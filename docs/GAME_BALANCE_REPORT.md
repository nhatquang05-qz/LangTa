# Báo cáo Cân bằng Game (v0.1.0-beta.1)

- **Đầu game (5 dân làng, 2 Nhà tranh, 1 Kho 310/400):** đủ gỗ (50), tre (30), đá (30), gạo (100), nước (100), xu (200) để khai thác, xây giếng, xây ruộng lúa, mở rộng nhà ở và lên Cấp 2 mà không cần cheat.
- **Chống exploit đã kiểm chứng:**
  - Thương nhân NPC cục bộ có `buyPrice > sellPrice` ở mọi mặt hàng (mua rồi bán lại luôn lỗ xu).
  - EXP làng, thành tựu, nhiệm vụ, lễ hội và hợp đồng online đều có khóa chống nhận trùng.
  - Hủy công trường chỉ hoàn phần nguyên liệu chưa tiêu hao; hủy vận chuyển trả hàng về `ResourceDrop` (bảo toàn 100%).
- **Độ khó thực sự tác động simulation:** `Thư giãn` (tắt thiên tai), `Bình thường` (thiên tai chuẩn), `Thử thách` (thiên tai khắc nghiệt).
