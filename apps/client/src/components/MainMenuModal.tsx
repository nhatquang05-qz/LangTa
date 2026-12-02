import { useState } from 'react'
import { regionsCatalog } from '@langta/game-data'
import {
  GAME_VERSION,
  type DifficultyPreset,
  type GraphicsQuality,
  type RegionId,
} from '@langta/shared'
import { audioManager } from '../services/audioManager'
import {
  useGameView,
  defaultSeed,
  defaultSize,
  testSizes,
} from '../game/bridge'

export function MainMenuModal() {
  const open = useGameView((s) => s.mainMenuOpen)
  const devMode = useGameView((s) => s.devMode)
  const graphicsQuality = useGameView((s) => s.graphicsQuality)
  const difficulty = useGameView((s) => s.difficulty)
  const closeMainMenu = useGameView((s) => s.closeMainMenu)
  const generate = useGameView((s) => s.generate)
  const setDevMode = useGameView((s) => s.setDevMode)
  const setGraphicsQuality = useGameView((s) => s.setGraphicsQuality)
  const setDifficulty = useGameView((s) => s.setDifficulty)

  const [tab, setTab] = useState<'play' | 'new' | 'settings' | 'credits'>(
    'play',
  )
  const [villageName, setVillageName] = useState('Làng Sông Hồng')
  const [seed, setSeed] = useState(defaultSeed)
  const [size, setSize] = useState(defaultSize)
  const [regionId, setRegionId] = useState<RegionId>('bac_bo')
  const [audio, setAudio] = useState(() => audioManager.getSettings())

  if (!open) return null

  const region =
    regionsCatalog.find((r) => r.id === regionId) ?? regionsCatalog[0]

  const updateAudio = (patch: Partial<typeof audio>) => {
    setAudio(audioManager.updateSettings(patch))
  }

  return (
    <div
      className="menu-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Menu chính Làng Ta"
      data-testid="main-menu-modal"
    >
      <div className="menu-card">
        <div className="section-head">
          <div>
            <h2 style={{ marginBottom: '0.2rem' }}>
              ❖ Làng Ta · {GAME_VERSION}
            </h2>
            <p className="hint" style={{ margin: 0 }}>
              Xây dựng làng quê, làng nghề và đời sống cộng đồng Việt Nam
            </p>
          </div>
          <button
            type="button"
            className="primary"
            onClick={() => {
              audioManager.playUiClick()
              closeMainMenu()
            }}
          >
            Chơi tiếp
          </button>
        </div>

        <div className="switches" style={{ margin: '0.75rem 0' }}>
          <button
            type="button"
            aria-pressed={tab === 'play'}
            onClick={() => setTab('play')}
          >
            Tổng quan
          </button>
          <button
            type="button"
            aria-pressed={tab === 'new'}
            onClick={() => setTab('new')}
          >
            Tạo làng mới
          </button>
          <button
            type="button"
            aria-pressed={tab === 'settings'}
            onClick={() => setTab('settings')}
          >
            Cài đặt
          </button>
          <button
            type="button"
            aria-pressed={tab === 'credits'}
            onClick={() => setTab('credits')}
          >
            Giới thiệu
          </button>
        </div>

        {tab === 'play' && (
          <div className="inspector-block">
            <p>
              Chào mừng đến với <strong>Làng Ta ({GAME_VERSION})</strong>. Bạn
              có thể chơi single-player hoàn toàn ngoại tuyến (lưu IndexedDB)
              hoặc kết nối tài khoản để trải nghiệm Chợ Online, Bạn bè và Hợp
              tác xã.
            </p>
            <div className="switches">
              <button
                type="button"
                className="primary"
                onClick={() => {
                  audioManager.playUiClick()
                  closeMainMenu()
                }}
              >
                Vào làng hiện tại
              </button>
              <button type="button" onClick={() => setTab('new')}>
                Khởi tạo làng mới
              </button>
            </div>
          </div>
        )}

        {tab === 'new' && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              audioManager.playBuildConfirm()
              generate(seed, size, regionId, villageName)
              closeMainMenu()
            }}
          >
            <label htmlFor="new-village-name">Tên ngôi làng</label>
            <input
              id="new-village-name"
              value={villageName}
              onChange={(e) => setVillageName(e.target.value)}
              required
            />
            <label htmlFor="new-region">Vùng miền Việt Nam</label>
            <select
              id="new-region"
              value={regionId}
              onChange={(e) => setRegionId(e.target.value as RegionId)}
            >
              {regionsCatalog.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <p className="hint">{region.description}</p>
            <label htmlFor="new-difficulty">Độ khó</label>
            <select
              id="new-difficulty"
              value={difficulty}
              onChange={(e) =>
                setDifficulty(e.target.value as DifficultyPreset)
              }
            >
              <option value="relaxed">Thư giãn (Thiên tai tắt)</option>
              <option value="normal">Bình thường</option>
              <option value="challenging">
                Thử thách (Thiên tai khắc nghiệt)
              </option>
            </select>
            <label htmlFor="new-size">Kích thước bản đồ</label>
            <select
              id="new-size"
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
            >
              {testSizes.map((n) => (
                <option key={n} value={n}>
                  {n} × {n}
                </option>
              ))}
            </select>
            <label htmlFor="new-seed">Seed bản đồ</label>
            <input
              id="new-seed"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              required
            />
            <button type="submit" className="primary">
              Bắt đầu xây làng
            </button>
          </form>
        )}

        {tab === 'settings' && (
          <div>
            <div className="inspector-block">
              <strong>Âm thanh (Web Audio)</strong>
              <div className="switches" style={{ marginTop: '0.35rem' }}>
                <button
                  type="button"
                  aria-pressed={audio.muted}
                  onClick={() => updateAudio({ muted: !audio.muted })}
                >
                  {audio.muted ? 'Đang tắt tiếng' : 'Đang bật tiếng'}
                </button>
                <button
                  type="button"
                  onClick={() => audioManager.playLevelUp()}
                >
                  Thử âm thanh
                </button>
              </div>
              <label htmlFor="vol-master">
                Âm lượng tổng: {Math.round(audio.master * 100)}%
              </label>
              <input
                id="vol-master"
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={audio.master}
                onChange={(e) =>
                  updateAudio({ master: Number(e.target.value) })
                }
              />
            </div>

            <div className="inspector-block">
              <strong>Đồ họa & Chế độ Nhà phát triển</strong>
              <label htmlFor="gfx-quality">Cấu hình đồ họa</label>
              <select
                id="gfx-quality"
                value={graphicsQuality}
                onChange={(e) =>
                  setGraphicsQuality(e.target.value as GraphicsQuality)
                }
              >
                <option value="low">Thấp (Giảm hiệu ứng thời tiết)</option>
                <option value="medium">Trung bình</option>
                <option value="high">Cao</option>
              </select>
              <div className="switches" style={{ marginTop: '0.4rem' }}>
                <button
                  type="button"
                  aria-pressed={devMode}
                  onClick={() => setDevMode(!devMode)}
                >
                  {devMode
                    ? 'Developer Mode: Đang bật'
                    : 'Developer Mode: Đang tắt'}
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'credits' && (
          <div className="inspector-block">
            <p>
              <strong>LangTa — Làng Ta ({GAME_VERSION})</strong>
            </p>
            <p className="hint">
              Xây dựng với TypeScript, React, Vite, Phaser 3, Zustand, Node.js,
              Express & MySQL. Đồ họa hiện tại sử dụng Procedural Pixel Art
              nguyên bản và âm thanh tổng hợp Web Audio.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
