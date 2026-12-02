import { useState } from 'react'
import { PhaserGame } from './game/PhaserGame'
import { useGameView, testSizes, defaultSeed, defaultSize } from './game/bridge'
import { CameraControls } from './components/CameraControls'
import { Minimap } from './components/Minimap'
import { TileInspector } from './components/TileInspector'
import './App.css'

export default function App() {
  const ready = useGameView((s) => s.ready)
  const world = useGameView((s) => s.world)
  const stats = useGameView((s) => s.stats)
  const durationMs = useGameView((s) => s.durationMs)
  const error = useGameView((s) => s.error)
  const gridVisible = useGameView((s) => s.gridVisible)
  const spawnVisible = useGameView((s) => s.spawnVisible)
  const objectsVisible = useGameView((s) => s.objectsVisible)
  const minimapVisible = useGameView((s) => s.minimapVisible)
  const toggleGrid = useGameView((s) => s.toggleGrid)
  const toggleSpawn = useGameView((s) => s.toggleSpawn)
  const toggleObjects = useGameView((s) => s.toggleObjects)
  const generate = useGameView((s) => s.generate)

  const [seed, setSeed] = useState(defaultSeed)
  const [size, setSize] = useState(defaultSize)

  const percentage = (n: number) =>
    ((n / (stats?.tiles || 1)) * 100).toFixed(1) + '%'

  return (
    <>
      <header>
        <div className="brand">
          <span aria-hidden="true">❖</span> Làng Ta
        </div>
        <small>PHASE 1.2</small>
      </header>
      <main>
        <div className="title-row">
          <h1>Bản đồ làng</h1>
          <span role="status" className="status">
            <i className={ready ? 'ready' : ''} />
            {ready ? 'Đã vào làng' : 'Đang tải làng'}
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
                  aria-pressed={gridVisible}
                  onClick={toggleGrid}
                >
                  {gridVisible ? 'Ẩn lưới' : 'Hiện lưới'}
                </button>
                <button
                  type="button"
                  aria-pressed={spawnVisible}
                  onClick={toggleSpawn}
                >
                  Vùng khởi đầu
                </button>
                <button
                  type="button"
                  aria-pressed={objectsVisible}
                  onClick={toggleObjects}
                >
                  Vật thể
                </button>
              </div>
            </footer>
          </section>
          <aside>
            <CameraControls />
            {minimapVisible && <Minimap />}
            <TileInspector />
            <section>
              <h2>Tạo thế giới</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  generate(seed, size)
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
              {error && <p role="alert">Tạo thất bại · {error}</p>}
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
                  <dd>{durationMs.toFixed(1)} ms</dd>
                  <dt>Kiểm tra bản đồ</dt>
                  <dd>Hợp lệ · lần {world.attempt}</dd>
                </dl>
              </section>
            )}
          </aside>
        </div>
      </main>
    </>
  )
}
