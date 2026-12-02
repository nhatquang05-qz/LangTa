# Hệ thống Vùng miền Việt Nam (Phase 9.1)

## 1. Ba vùng miền (`regionsCatalog` trong `packages/game-data/src/cultureData.ts`)

- **Đồng bằng Bắc Bộ (`bac_bo`)**: đồng bằng phù sa, lúa nước, tre, đất sét, 4 mùa rõ rệt (có rét mùa đông).
- **Duyên hải Trung Bộ (`trung_bo`)**: nguồn đá & thủy sản phong phú, mùa khô nóng và mùa mưa bão mạnh hơn.
- **Sông nước Nam Bộ (`nam_bo`)**: sông rạch & ao cá dồi dào, lúa/mía/trái cây phát triển mạnh, ôn hòa quanh năm (không có rét đậm).

## 2. Sinh thế giới theo vùng (`generateRegionalWorld`)

- Kết hợp `region.id` và `worldBias` (`pondDensity`, v.v.) vào bộ sinh bản đồ tất định, đảm bảo cùng `(seed, regionId, version)` luôn ra đúng cùng bản đồ và luôn vượt qua `validateWorld` về vùng khởi đầu và tiếp cận tài nguyên.
- Không gắn đặc điểm năng lực hay tính cách dân làng dựa trên vùng miền.
