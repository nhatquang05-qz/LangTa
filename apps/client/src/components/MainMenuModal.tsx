import { useEffect, useState } from 'react'
import { regionsCatalog } from '@langta/game-data'
import {
  GAME_VERSION,
  type DifficultyPreset,
  type GraphicsQuality,
  type LocalWorldSummary,
  type RegionId,
} from '@langta/shared'
import { audioManager } from '../services/audioManager'
import { listLocalWorlds } from '../services/localSaveDb'
import { checkpoint } from '../services/autosave'
import {
  useGameView,
  defaultSeed,
  defaultSize,
  testSizes,
} from '../game/bridge'
import { GameIcon, LangTaLogo } from './GameIcon'

export function MainMenuModal() {
  const hasVillage = useGameView((s) => Boolean(s.village))
  const open = useGameView((s) => s.activeModal === 'menu')
  const devMode = useGameView((s) => s.devMode)
  const graphicsQuality = useGameView((s) => s.graphicsQuality)
  const difficulty = useGameView((s) => s.difficulty)
  const currentWorldName = useGameView((s) => s.currentWorldName)
  const closeMainMenu = useGameView((s) => s.closeMainMenu)
  const generate = useGameView((s) => s.generate)
  const loadLocalAction = useGameView((s) => s.loadLocalAction)
  const toggleCommunityPanel = useGameView((s) => s.toggleCommunityPanel)
  const setDevMode = useGameView((s) => s.setDevMode)
  const setGraphicsQuality = useGameView((s) => s.setGraphicsQuality)
  const setDifficulty = useGameView((s) => s.setDifficulty)

  const [tab, setTab] = useState<
    'play' | 'new' | 'worlds' | 'settings' | 'credits'
  >('play')
  const [villageName, setVillageName] = useState('Làng Sông Hồng')
  const [seed, setSeed] = useState(defaultSeed)
  const [size, setSize] = useState(defaultSize)
  const [regionId, setRegionId] = useState<RegionId>('bac_bo')
  const [audio, setAudio] = useState(() => audioManager.getSettings())
  const [savedWorlds, setSavedWorlds] = useState<LocalWorldSummary[]>([])
  const [loadingWorlds, setLoadingWorlds] = useState(false)

  const allowDevFlag =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('dev') === '1'

  useEffect(() => {
    if (!open || tab !== 'worlds') return
    let active = true
    listLocalWorlds()
      .then((list) => {
        if (active) {
          setSavedWorlds(list)
          setLoadingWorlds(false)
        }
      })
      .catch(() => {
        if (active) {
          setSavedWorlds([])
          setLoadingWorlds(false)
        }
      })
    return () => {
      active = false
    }
  }, [open, tab])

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
      onWheel={(e) => e.stopPropagation()}
    >
      <div className="menu-card lt-menu-card">
        <div className="section-head lt-menu-header">
          <div className="lt-brand-header">
            <LangTaLogo variant="full" height={48} />
            <p className="hint" style={{ margin: '0.25rem 0 0' }}>
              Xây dựng làng quê, làng nghề và đời sống cộng đồng Việt Nam ·{' '}
              <strong>{GAME_VERSION}</strong>
            </p>
          </div>
          <button
            type="button"
            className="primary lt-btn-icon"
            disabled={!hasVillage}
            onClick={() => {
              audioManager.playUiClick()
              closeMainMenu()
            }}
          >
            <GameIcon name="check" size={18} />
            <span>Chơi tiếp</span>
          </button>
        </div>

        <div className="switches lt-menu-tabs" style={{ margin: '0.75rem 0' }}>
          <button
            type="button"
            className="lt-btn-icon"
            aria-pressed={tab === 'play'}
            onClick={() => setTab('play')}
          >
            <GameIcon name="housing" size={16} />
            <span>Tổng quan</span>
          </button>
          <button
            type="button"
            className="lt-btn-icon"
            aria-pressed={tab === 'new'}
            onClick={() => setTab('new')}
          >
            <GameIcon name="build" size={16} />
            <span>Tạo làng mới</span>
          </button>
          <button
            type="button"
            className="lt-btn-icon"
            aria-pressed={tab === 'worlds'}
            onClick={() => setTab('worlds')}
          >
            <GameIcon name="save" size={16} />
            <span>Danh sách làng</span>
          </button>
          <button
            type="button"
            className="lt-btn-icon"
            onClick={() => {
              audioManager.playUiClick()
              closeMainMenu()
              toggleCommunityPanel()
            }}
          >
            <GameIcon name="community" size={16} />
            <span>Cộng đồng</span>
          </button>
          <button
            type="button"
            className="lt-btn-icon"
            aria-pressed={tab === 'settings'}
            onClick={() => setTab('settings')}
          >
            <GameIcon name="settings" size={16} />
            <span>Cài đặt</span>
          </button>
          <button
            type="button"
            className="lt-btn-icon"
            aria-pressed={tab === 'credits'}
            onClick={() => setTab('credits')}
          >
            <GameIcon name="help" size={16} />
            <span>Giới thiệu</span>
          </button>
        </div>

        {tab === 'play' && (
          <div className="inspector-block">
            <p>
              Ngôi làng hiện tại: <strong>{currentWorldName}</strong>. Mọi hoạt
              động sản xuất, canh tác, chăn nuôi và xây dựng đều vận hành bằng
              nhân công thực tế theo nhịp thời gian tự nhiên 1×.
            </p>
            <div className="switches">
              <button
                type="button"
                className="primary lt-btn-icon"
                onClick={() => {
                  audioManager.playUiClick()
                  closeMainMenu()
                }}
              >
                <GameIcon name="focus" size={16} />
                <span>Vào làng hiện tại</span>
              </button>
              <button
                type="button"
                className="lt-btn-icon"
                onClick={() => setTab('new')}
              >
                <GameIcon name="build" size={16} />
                <span>Khởi tạo làng mới</span>
              </button>
              <button
                type="button"
                className="lt-btn-icon"
                onClick={() => setTab('worlds')}
              >
                <GameIcon name="save" size={16} />
                <span>Mở làng đã lưu</span>
              </button>
            </div>
          </div>
        )}

        {tab === 'new' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              await checkpoint()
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
            <button type="submit" className="primary lt-btn-icon">
              <GameIcon name="check" size={16} />
              <span>Bắt đầu xây làng</span>
            </button>
          </form>
        )}

        {tab === 'worlds' && (
          <div className="inspector-block">
            <strong>Các ngôi làng đã lưu trên máy</strong>
            {loadingWorlds && (
              <p className="hint">Đang đọc danh sách làng...</p>
            )}
            {!loadingWorlds && savedWorlds.length === 0 && (
              <p className="hint">
                Chưa có bản lưu nào trong trình duyệt. Hãy bấm nút Lưu trên
                thanh công cụ để lưu ngôi làng hiện tại.
              </p>
            )}
            {!loadingWorlds && savedWorlds.length > 0 && (
              <div className="lt-world-list">
                {savedWorlds.map((w) => (
                  <div key={w.worldId} className="material-row">
                    <div>
                      <strong>{w.worldName}</strong>
                      <div className="hint">
                        Cấp {w.villageLevel} · {w.population} dân · Ngày{' '}
                        {w.gameDay} · {w.width}×{w.height}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="primary"
                      onClick={() => {
                        void loadLocalAction(w.worldId).then(() =>
                          closeMainMenu(),
                        )
                      }}
                    >
                      Tải làng
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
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
              <strong>Đồ họa</strong>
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
              {allowDevFlag && (
                <div className="switches" style={{ marginTop: '0.4rem' }}>
                  <button
                    type="button"
                    aria-pressed={devMode}
                    onClick={() => setDevMode(!devMode)}
                  >
                    {devMode
                      ? 'Chế độ Nhà phát triển: Bật'
                      : 'Chế độ Nhà phát triển: Tắt'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'credits' && (
          <div className="inspector-block">
            <p>
              <strong>Làng Ta</strong> — Phiên bản {GAME_VERSION}.
            </p>
            <p className="hint">
              Trò chơi xây dựng và quản lý làng quê Việt Nam trên nền tảng Web
              với đồ họa HD ấm áp, kiến trúc mô phỏng độc lập và hệ thống lao
              động thực tế.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
