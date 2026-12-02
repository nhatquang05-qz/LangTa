# Danh mục Asset & Trạng thái Sản xuất (v0.1.0-beta.1)

Nguồn khai báo: `apps/client/src/assets/assetManifest.ts` (`validateAssetManifest()` kiểm tra không trùng key và fallback an toàn khi thiếu texture ngoài).

| Key                          | Nhóm      | Trạng thái          | Ghi chú                                                  |
| ---------------------------- | --------- | ------------------- | -------------------------------------------------------- |
| `terrain_delta_tileset`      | terrain   | `procedural_ready`  | Vẽ thủ tục 32×32 (đất, nước, rừng, mỏ, vùng miền)        |
| `buildings_vietnamese_rural` | buildings | `procedural_ready`  | Hình học 3/4 theo nhóm công trình + 6 giai đoạn xây      |
| `villagers_non_la_layered`   | villagers | `procedural_ready`  | Nhân vật nón lá/khăn rằn/áo bà ba + 4 hướng + khuân hàng |
| `crops_paddy_stages`         | crops     | `pending_pixel_art` | Cần bộ sprite 6 giai đoạn lúa nước vẽ tay                |
| `animals_rural_pack`         | animals   | `pending_pixel_art` | Cần bộ sprite gà, vịt, heo, trâu, bò, cá                 |
| `effects_weather_rain`       | effects   | `procedural_ready`  | Lớp mưa & ánh sáng ngày/đêm Phaser                       |
| `audio_pentatonic_sfx`       | audio     | `procedural_ready`  | Âm thanh ngũ cung tổng hợp Web Audio nguyên bản          |
