# Thiết kế trò chơi

Làng Ta mô phỏng một làng nghề Việt Nam nhìn từ trên xuống theo góc 3/4. Ruộng lúa, bờ sông và mái ngói định hình ngôn ngữ hình ảnh pixel art. Nhịp chơi hướng đến sự thư giãn, với chiều sâu đến từ lựa chọn phân công người và tài nguyên.

## Vòng chơi dự kiến

Người chơi quan sát nhu cầu của làng, chọn công việc cho cư dân và dùng sản phẩm để duy trì sinh hoạt hoặc mở rộng sản xuất. Trồng trọt, chăn nuôi và khai thác cung cấp nguyên liệu. Công trình, nghề nghiệp và công thức quyết định cách chuyển nguyên liệu thành hàng hóa.

## Khởi đầu và phạm vi MVP

Năm người lập xóm lúc 06:00 với hai nhà tranh và một kho hỗn hợp. **Gạo dự trữ dùng trực tiếp làm thức ăn**, theo quy ước giản lược bữa ăn đầu làng. Nước có sẵn trong kho. Giếng, bếp và vườn rau mở từ cấp 1 để làng có thể chuyển dần sang dùng suất ăn. Người chơi có một chỗ ở trống trước khi cần dựng thêm nhà.

MVP tập trung vào xóm nhỏ từ cấp 1–5, với các chuỗi trồng lúa, xay gạo, nấu ăn, xẻ gỗ và nung gạch. Từ cấp 6, thiết kế mở dần chăn nuôi, chợ, làng nghề, trường làng rồi điện nông thôn và khí sinh học. Các mốc và công nghệ này thuộc nội dung tương lai.

Phase 1.1 đặt xóm ven sông trên bản đồ sinh theo seed. Phase 1.2 bổ sung điều khiển camera, thu phóng, chọn ô, Tile Inspector và minimap. Phase 2.1 triển khai hệ thống đặt công trình, Build Menu, ghost preview và phá dỡ. Phase 2.2 bổ sung chu trình thi công công trường theo simulation tick, tốc độ `1×–10×`, nhân công mô phỏng tạm thời, hàng đợi ưu tiên và hủy xây có hoàn trả phần chưa dùng. Phase 3.1 bổ sung hệ thống dân làng độc lập (danh tính tiếng Việt tất định, tính cách, 12 kỹ năng, 7 nhu cầu, nghề nghiệp, nhà ở, hiển thị trên bản đồ, Villager Inspector và bảng quản lý dân cư). Phase 3.2 bổ sung Navigation Grid, tìm đường A* theo trọng số địa hình, di chuyển NPC theo simulation tick, điểm tiếp cận công trình, xử lý vật cản động, hoạt ảnh đi bộ 4 hướng và công cụ debug/dev controls. Phase 3.3 bổ sung Job & Task System, thay thế hoàn toàn nhân công thi công tạm thời bằng dân làng thật tự động nhận việc, di chuyển tới công trường, thi công, nhận EXP kỹ năng xây dựng và giải phóng cho công việc tiếp theo. Xem [hệ thống công việc](JOB_SYSTEM.md), [hệ thống nhiệm vụ](TASK_SYSTEM.md), [quản lý nhân lực](WORKFORCE_MANAGEMENT.md), [hệ thống tìm đường](PATHFINDING_SYSTEM.md), [di chuyển NPC](NPC_MOVEMENT.md), [hệ thống dân làng](VILLAGER_SYSTEM.md), [hệ thống thi công](CONSTRUCTION_SYSTEM.md), [hệ thống công trình](BUILDING_SYSTEM.md), [camera & điều khiển](CAMERA_INPUT.md), [sinh bản đồ](WORLD_GENERATION.md), [danh mục](GAME_DATA.md), [cân bằng](GAME_BALANCE.md) và [chuỗi sản xuất](PRODUCTION_CHAINS.md).
