# Báo cáo Hiệu năng (v0.1.0-beta.1)

Đo trực tiếp trên Windows + Node.js 24.19 (Vitest/Node test runner):

- _*A* Pathfinding:_* 32×32: `1,95 ms` · 48×48: `2,10 ms` · 64×64: `3,20 ms` · 128×128: `11,01 ms`.
- **Movement Tick:** 5 NPC: `0,07 ms/tick` · 50 NPC: `0,21 ms/tick` · 100 NPC: `0,29 ms/tick` · 250 NPC: `0,55 ms/tick` · 500 NPC: `1,50 ms/tick`.
- **Job Scheduler (64×64):** 50–250 NPC: `0,86–1,30 ms/tick`.
- **Long-running Simulation:** 10 ngày (14.400 ticks): `238 ms`; 30 ngày (43.200 ticks): `648 ms`; **100 ngày (144.000 ticks): `1.295 ms` (`~0,009 ms/tick`)**.
- **Client Production Build:** `461 ms` (`index.js` ~501 kB gzip gồm Phaser 3).
- **Graphics Profiles:** hỗ trợ `low` (giảm hiệu ứng thời tiết), `medium`, `high` mà không làm thay đổi kết quả simulation.
