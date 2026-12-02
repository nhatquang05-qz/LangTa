import { PhaserGame } from './game/PhaserGame'
import { useGameView } from './game/bridge'
import './App.css'
export default function App() {
  const { ready, gridVisible, toggleGrid } = useGameView()
  return (
    <>
      <header>
        <div className="brand">
          <span aria-hidden="true">❖</span> Làng Ta
        </div>
        <small>PHASE 0.1</small>
      </header>
      <main>
        <div className="title-row">
          <h1>Toàn cảnh làng</h1>
          <span role="status" className="status">
            <i className={ready ? 'ready' : ''} />
            {ready ? 'Đã vào làng' : 'Đang tải làng'}
          </span>
        </div>
        <section className="map">
          <PhaserGame />
          <footer>
            <span>Bản đồ làng</span>
            <button
              type="button"
              disabled={!ready}
              aria-pressed={gridVisible}
              onClick={toggleGrid}
            >
              {gridVisible ? 'Ẩn lưới' : 'Hiện lưới'}
            </button>
          </footer>
        </section>
      </main>
    </>
  )
}
