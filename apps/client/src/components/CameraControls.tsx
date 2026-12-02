import { DEFAULT_CAMERA_CONFIG } from '../game/cameraConfig'
import { useGameView } from '../game/bridge'

export function CameraControls() {
  const ready = useGameView((s) => s.ready)
  const zoom = useGameView((s) => s.zoom)
  const cameraSpeed = useGameView((s) => s.cameraSpeed)
  const edgeScrollEnabled = useGameView((s) => s.edgeScrollEnabled)
  const inputMode = useGameView((s) => s.inputMode)
  const gridVisible = useGameView((s) => s.gridVisible)
  const minimapVisible = useGameView((s) => s.minimapVisible)
  const hoveredTile = useGameView((s) => s.hoveredTile)
  const selection = useGameView((s) => s.selection)
  const cameraActions = useGameView((s) => s.cameraActions)
  const toggleGrid = useGameView((s) => s.toggleGrid)
  const toggleMinimap = useGameView((s) => s.toggleMinimap)
  const setCameraSpeed = useGameView((s) => s.setCameraSpeed)
  const setEdgeScrollEnabled = useGameView((s) => s.setEdgeScrollEnabled)
  const setInputMode = useGameView((s) => s.setInputMode)

  const disabled = !ready || !cameraActions
  const coord =
    hoveredTile ?? (selection?.kind === 'tile' ? selection.tile : null)

  return (
    <section aria-label="Điều khiển camera">
      <div className="section-head">
        <h2>Camera</h2>
        <span className="zoom-badge" aria-label="Mức thu phóng">
          {Math.round(zoom * 100)}%
        </span>
      </div>
      <div className="control-grid">
        <button
          type="button"
          disabled={disabled}
          onClick={() => cameraActions?.zoomIn()}
        >
          Phóng to +
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => cameraActions?.zoomOut()}
        >
          Thu nhỏ −
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => cameraActions?.resetZoom()}
        >
          Zoom 100%
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => cameraActions?.resetCamera()}
        >
          Đặt lại
        </button>
        <button
          type="button"
          className="full-span"
          disabled={disabled}
          onClick={() => cameraActions?.focusStartingArea()}
        >
          Về vùng khởi đầu
        </button>
      </div>
      <div className="switches camera-switches">
        <button type="button" aria-pressed={gridVisible} onClick={toggleGrid}>
          {gridVisible ? 'Ẩn lưới' : 'Hiện lưới'}
        </button>
        <button
          type="button"
          aria-pressed={minimapVisible}
          onClick={toggleMinimap}
        >
          {minimapVisible ? 'Ẩn minimap' : 'Hiện minimap'}
        </button>
      </div>
      <div className="camera-field">
        <label htmlFor="camera-speed">
          Tốc độ di chuyển ({cameraSpeed} px/s)
        </label>
        <input
          id="camera-speed"
          type="range"
          min={DEFAULT_CAMERA_CONFIG.minMoveSpeed}
          max={DEFAULT_CAMERA_CONFIG.maxMoveSpeed}
          step={40}
          value={cameraSpeed}
          onChange={(e) => setCameraSpeed(Number(e.target.value))}
        />
      </div>
      <div className="camera-field">
        <label htmlFor="input-mode">Chế độ tương tác</label>
        <select
          id="input-mode"
          value={inputMode === 'inspect' ? 'inspect' : 'default'}
          onChange={(e) =>
            setInputMode(e.target.value as 'default' | 'inspect')
          }
        >
          <option value="default">Mặc định</option>
          <option value="inspect">Quan sát</option>
        </select>
      </div>
      <label className="checkbox-row">
        <input
          type="checkbox"
          checked={edgeScrollEnabled}
          onChange={(e) => setEdgeScrollEnabled(e.target.checked)}
        />
        <span>Cuộn cạnh màn hình</span>
      </label>
      <dl className="camera-meta">
        <dt>Ô hiện tại</dt>
        <dd>{coord ? `(${coord.x}, ${coord.y})` : '—'}</dd>
      </dl>
    </section>
  )
}
