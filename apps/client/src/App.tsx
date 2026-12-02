import { useState } from 'react'
import { registry } from '@langta/game-data'
import { tileAt } from '@langta/simulation'
import { PhaserGame } from './game/PhaserGame'
import { useGameView, testSizes, defaultSeed, defaultSize } from './game/bridge'
import './App.css'
export default function App() {
  const view = useGameView()
  const { world, stats, selected } = view
  const [seed, setSeed] = useState(defaultSeed),
    [size, setSize] = useState(defaultSize)
  const tile =
    world && selected ? tileAt(world, selected.x, selected.y) : undefined
  const terrain = tile && registry.terrain.get(tile.terrainId)
  const percentage = (n: number) =>
    ((n / (stats?.tiles || 1)) * 100).toFixed(1) + '%'
  return (
    <>
      <header>
        <div className="brand">
          <span aria-hidden="true">❖</span> Làng Ta
        </div>
        <small>PHASE 1.1</small>
      </header>
      <main>
        <div className="title-row">
          <h1>Bản đồ làng</h1>
          <span role="status" className="status">
            <i className={view.ready ? 'ready' : ''} />
            {view.ready ? 'Đã vào làng' : 'Đang tải làng'}
          </span>
        </div>
        <div className="workspace">
          <section className="map">
            <PhaserGame />
            <footer>
              <span>Lớp bản đồ</span>
              <div className="switches">
                <button
                  type="button"
                  aria-pressed={view.gridVisible}
                  onClick={view.toggleGrid}
                >
                  {view.gridVisible ? 'Ẩn lưới' : 'Hiện lưới'}
                </button>
                <button
                  type="button"
                  aria-pressed={view.spawnVisible}
                  onClick={view.toggleSpawn}
                >
                  Vùng khởi đầu
                </button>
                <button
                  type="button"
                  aria-pressed={view.objectsVisible}
                  onClick={view.toggleObjects}
                >
                  Vật thể
                </button>
              </div>
            </footer>
          </section>
          <aside>
            <section>
              <h2>Tạo thế giới</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  view.generate(seed, size)
                }}
              >
                <label htmlFor="seed">Seed</label>
                <div className="seed-row">
                  <input
                    id="seed"
                    value={seed}
                    required
                    onChange={(e) => setSeed(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setSeed(
                        crypto
                          .getRandomValues(new Uint32Array(1))[0]
                          .toString(36),
                      )
                    }
                  >
                    Ngẫu nhiên
                  </button>
                </div>
                <label htmlFor="size">Kích thước bản đồ</label>
                <select
                  id="size"
                  value={size}
                  onChange={(e) => setSize(Number(e.target.value))}
                >
                  {testSizes.map((n) => (
                    <option key={n} value={n}>
                      {n} × {n}
                    </option>
                  ))}
                </select>
                <button className="primary" type="submit">
                  Tạo bản đồ
                </button>
              </form>
              {view.error && <p role="alert">Tạo thất bại · {view.error}</p>}
            </section>
            {stats && world && (
              <section>
                <h2>Thống kê</h2>
                <dl>
                  <dt>Seed bản đồ</dt>
                  <dd>{world.seed}</dd>
                  <dt>Tổng số ô</dt>
                  <dd>{stats.tiles}</dd>
                  <dt>Mặt nước / rừng</dt>
                  <dd>
                    {percentage(stats.water)} / {percentage(stats.forest)}
                  </dd>
                  <dt>Đất canh tác</dt>
                  <dd>{stats.farmable} ô</dd>
                  <dt>Đất xây dựng</dt>
                  <dd>{stats.buildable} ô</dd>
                  <dt>Vật thể / nguồn tài nguyên</dt>
                  <dd>
                    {stats.objects} / {stats.deposits}
                  </dd>
                  <dt>Lần tạo gần nhất</dt>
                  <dd>{view.durationMs.toFixed(1)} ms</dd>
                  <dt>Kiểm tra bản đồ</dt>
                  <dd>Hợp lệ · lần {world.attempt}</dd>
                </dl>
              </section>
            )}
            <section>
              <h2>Thông tin ô</h2>
              {tile && terrain ? (
                <dl>
                  <dt>Tọa độ</dt>
                  <dd>
                    ({tile.x}, {tile.y})
                  </dd>
                  <dt>Địa hình</dt>
                  <dd>
                    {terrain.name} <code>{tile.terrainId}</code>
                  </dd>
                  <dt>Cao / ẩm / độ phì</dt>
                  <dd>
                    {[tile.elevation, tile.moisture, tile.fertility]
                      .map((n) => n.toFixed(2))
                      .join(' / ')}
                  </dd>
                  <dt>Chi phí di chuyển</dt>
                  <dd>{terrain.movementCost}</dd>
                  <dt>Đặc tính nền</dt>
                  <dd>
                    {[
                      terrain.walkable && 'Đi bộ',
                      terrain.buildable && 'Xây dựng',
                      terrain.farmable && 'Canh tác',
                      terrain.diggable && 'Đào',
                    ]
                      .filter(Boolean)
                      .join(', ') || '—'}
                  </dd>
                  {(tile.naturalObjectId || tile.depositId) && (
                    <>
                      <dt>Hiện diện</dt>
                      <dd>
                        {tile.naturalObjectId
                          ? world?.objects[tile.naturalObjectId]?.definitionId
                          : world?.deposits[tile.depositId!]?.resourceId}
                      </dd>
                    </>
                  )}
                </dl>
              ) : (
                <p>Rê chuột hoặc chạm vào một ô trên bản đồ.</p>
              )}
            </section>
          </aside>
        </div>
      </main>
    </>
  )
}
