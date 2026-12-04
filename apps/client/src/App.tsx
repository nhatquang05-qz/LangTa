import { useEffect, useState } from 'react'
import { catalogs, regionsCatalog, registry } from '@langta/game-data'
import type { RegionId } from '@langta/shared'
import {
  getAverageHappiness,
  getVillageNeedsForecast,
  getResourceBalance,
  validateBuildingPlacement,
} from '@langta/simulation'
import { PhaserGame } from './game/PhaserGame'
import { useGameView, testSizes, defaultSeed, defaultSize } from './game/bridge'
import { formatPlacementErrors } from './game/placementMessages'
import { BuildMenu } from './components/BuildMenu'
import { BuildingInspector } from './components/BuildingInspector'
import { VillagerInspector } from './components/VillagerInspector'
import { VillagerPanel } from './components/VillagerPanel'
import { JobManagementPanel } from './components/JobManagementPanel'
import { InventoryPanel } from './components/InventoryPanel'
import { EconomyPanel } from './components/EconomyPanel'
import { PopulationPanel } from './components/PopulationPanel'
import { ProgressionPanel } from './components/ProgressionPanel'
import { CultureWeatherPanel } from './components/CultureWeatherPanel'
import { SaveAccountPanel } from './components/SaveAccountPanel'
import { CommunityPanel } from './components/CommunityPanel'
import { GuidePanel } from './components/GuidePanel'
import { MainMenuModal } from './components/MainMenuModal'
import { AssetShowcaseModal } from './components/AssetShowcaseModal'
import { Minimap } from './components/Minimap'
import { TileInspector } from './components/TileInspector'
import { GameIcon, LangTaLogo, type GameIconName } from './components/GameIcon'
import './App.css'
import { startAutosave } from './services/autosave'
import { RewardNotifications } from './components/RewardNotifications'

const SEASON_LABELS: Record<string, string> = {
  spring: 'Xuân',
  summer: 'Hạ',
  autumn: 'Thu',
  winter: 'Đông',
}

const WEATHER_LABELS: Record<string, string> = {
  sunny: 'Nắng ấm',
  cloudy: 'Nhiều mây',
  light_rain: 'Mưa nhỏ',
  heavy_rain: 'Mưa lớn',
  thunderstorm: 'Dông sét',
  fog: 'Sương mù',
  heatwave: 'Nắng nóng',
  cold_spell: 'Rét đậm',
  drought: 'Hạn hán',
  storm: 'Bão lớn',
}

export default function App() {
  useEffect(startAutosave, [])
  const ready = useGameView((s) => s.ready)
  const world = useGameView((s) => s.world)
  const village = useGameView((s) => s.village)
  const currentWorldName = useGameView((s) => s.currentWorldName)
  const saveStatus = useGameView((s) => s.saveStatus)
  const authUser = useGameView((s) => s.authUser)
  const devMode = useGameView((s) => s.devMode)
  const gridVisible = useGameView((s) => s.gridVisible)
  const spawnVisible = useGameView((s) => s.spawnVisible)
  const minimapVisible = useGameView((s) => s.minimapVisible)
  const buildMenuOpen = useGameView((s) => s.activePanel === 'buildMenu')
  const villagerPanelOpen = useGameView(
    (s) => s.activePanel === 'villagerPanel',
  )
  const jobPanelOpen = useGameView((s) => s.activePanel === 'jobPanel')
  const inventoryPanelOpen = useGameView(
    (s) => s.activePanel === 'inventoryPanel',
  )
  const economyPanelOpen = useGameView((s) => s.activePanel === 'economyPanel')
  const populationPanelOpen = useGameView(
    (s) => s.activePanel === 'populationPanel',
  )
  const progressionPanelOpen = useGameView(
    (s) => s.activePanel === 'progressionPanel',
  )
  const cultureWeatherPanelOpen = useGameView(
    (s) => s.activePanel === 'cultureWeatherPanel',
  )
  const saveAccountPanelOpen = useGameView(
    (s) => s.activePanel === 'saveAccountPanel',
  )
  const communityPanelOpen = useGameView(
    (s) => s.activePanel === 'communityPanel',
  )
  const guidePanelOpen = useGameView((s) => s.activePanel === 'guidePanel')
  const inputMode = useGameView((s) => s.inputMode)
  const activeBuildId = useGameView((s) => s.activeBuildId)
  const previewRotation = useGameView((s) => s.previewRotation)
  const hoveredTile = useGameView((s) => s.hoveredTile)
  const selection = useGameView((s) => s.selection)
  const demolishConfirmId = useGameView((s) => s.demolishConfirmId)
  const debugNavGrid = useGameView((s) => s.debugNavGrid)
  const debugPaths = useGameView((s) => s.debugPaths)
  const actionFeedback = useGameView((s) => s.actionFeedback)
  const zoom = useGameView((s) => s.zoom)
  const cameraActions = useGameView((s) => s.cameraActions)

  const toggleGrid = useGameView((s) => s.toggleGrid)
  const toggleSpawn = useGameView((s) => s.toggleSpawn)
  const toggleMinimap = useGameView((s) => s.toggleMinimap)
  const toggleDebugNavGrid = useGameView((s) => s.toggleDebugNavGrid)
  const toggleDebugPaths = useGameView((s) => s.toggleDebugPaths)
  const toggleBuildMenu = useGameView((s) => s.toggleBuildMenu)
  const toggleVillagerPanel = useGameView((s) => s.toggleVillagerPanel)
  const toggleJobPanel = useGameView((s) => s.toggleJobPanel)
  const toggleInventoryPanel = useGameView((s) => s.toggleInventoryPanel)
  const toggleEconomyPanel = useGameView((s) => s.toggleEconomyPanel)
  const togglePopulationPanel = useGameView((s) => s.togglePopulationPanel)
  const toggleProgressionPanel = useGameView((s) => s.toggleProgressionPanel)
  const toggleCultureWeatherPanel = useGameView(
    (s) => s.toggleCultureWeatherPanel,
  )
  const toggleSaveAccountPanel = useGameView((s) => s.toggleSaveAccountPanel)
  const toggleCommunityPanel = useGameView((s) => s.toggleCommunityPanel)
  const toggleGuidePanel = useGameView((s) => s.toggleGuidePanel)
  const toggleDemolishMode = useGameView((s) => s.toggleDemolishMode)
  const openMainMenu = useGameView((s) => s.openMainMenu)
  const closeAllPanels = useGameView((s) => s.closeAllPanels)
  const rotatePreview = useGameView((s) => s.rotatePreview)
  const cancelAction = useGameView((s) => s.cancelAction)
  const requestDemolish = useGameView((s) => s.requestDemolish)
  const confirmDemolish = useGameView((s) => s.confirmDemolish)
  const generate = useGameView((s) => s.generate)

  const [isFullscreen, setIsFullscreen] = useState(false)
  const [inspectorCollapsed, setInspectorCollapsed] = useState(false)
  const activeModal = useGameView((s) => s.activeModal)
  const showcaseMode =
    activeModal === 'showcase' || activeModal === 'visual_test'
      ? activeModal
      : 'closed'
  const setShowcaseMode = (mode: 'closed' | 'showcase' | 'visual_test') =>
    useGameView.getState().setActiveModal(mode === 'closed' ? null : mode)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('visual-test') === '1')
      useGameView.getState().setActiveModal('visual_test')
    else if (params.get('showcase') === '1')
      useGameView.getState().setActiveModal('showcase')
  }, [])
  const [seed, setSeed] = useState(defaultSeed)
  const [size, setSize] = useState(defaultSize)
  const [regionId, setRegionId] = useState<RegionId>('bac_bo')

  useEffect(() => {
    const onFsChange = () =>
      setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopImmediatePropagation()
      const st = useGameView.getState()
      if (st.activeModal) st.setActiveModal(null)
      else if (st.demolishConfirmId) st.requestDemolish(null)
      else if (st.inputMode !== 'default') st.cancelAction()
      else if (st.activePanel) st.closeAllPanels()
      else st.clearSelection()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [])

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      // Browser may block fullscreen if not triggered by direct gesture
    }
  }

  const anyPanelOpen =
    buildMenuOpen ||
    villagerPanelOpen ||
    jobPanelOpen ||
    inventoryPanelOpen ||
    economyPanelOpen ||
    populationPanelOpen ||
    progressionPanelOpen ||
    cultureWeatherPanelOpen ||
    saveAccountPanelOpen ||
    communityPanelOpen ||
    guidePanelOpen

  const livePreviewError =
    inputMode === 'build' && activeBuildId && hoveredTile && village
      ? formatPlacementErrors(
          validateBuildingPlacement(
            village,
            {
              definitionId: activeBuildId,
              x: hoveredTile.x,
              y: hoveredTile.y,
              rotation: previewRotation,
            },
            catalogs,
          ),
        )
      : ''

  const demolishTarget =
    village && demolishConfirmId ? village.buildings[demolishConfirmId] : null
  const demolishDef = demolishTarget
    ? registry.buildings.get(demolishTarget.definitionId)
    : null

  const pop = village ? Object.keys(village.villagers).length : 0
  const avgHappiness = village ? Math.round(getAverageHappiness(village)) : 0
  const cal = village?.calendar
  const weather = village?.weather

  const essentialResources: {
    id: string
    label: string
    icon: GameIconName
    val: number
  }[] = village
    ? [
        {
          id: 'wood',
          label: 'Gỗ',
          icon: 'wood',
          val: getResourceBalance(village.resources, 'wood'),
        },
        {
          id: 'stone',
          label: 'Đá',
          icon: 'stone',
          val: getResourceBalance(village.resources, 'stone'),
        },
        {
          id: 'bamboo',
          label: 'Tre',
          icon: 'bamboo',
          val: getResourceBalance(village.resources, 'bamboo'),
        },
        {
          id: 'rice',
          label: 'Gạo',
          icon: 'rice',
          val: getResourceBalance(village.resources, 'rice'),
        },
        {
          id: 'water',
          label: 'Nước',
          icon: 'water',
          val: getResourceBalance(village.resources, 'water'),
        },
        {
          id: 'cooked_meal',
          label: 'Thức ăn',
          icon: 'food',
          val: getVillageNeedsForecast(village).edibleFoodReserve,
        },
        {
          id: 'coin',
          label: 'Xu',
          icon: 'coin',
          val: getResourceBalance(village.resources, 'coin'),
        },
      ]
    : []

  return (
    <div className="game-viewport">
      {/* Fullscreen Phaser Canvas Background */}
      <div className="canvas-backdrop">
        <PhaserGame />
      </div>

      {/* Edge-Distributed Overlay HUD */}
      <div className="hud-layer">
        <RewardNotifications />
        {/* TOP-LEFT: Village Identity, Level, EXP, Pop/Housing, Happiness */}
        <div className="hud-card hud-top-left" aria-label="Thông tin làng">
          <div className="hud-village-title">
            <LangTaLogo variant="mark" height={24} />
            <strong>{currentWorldName}</strong>
            <span className="hud-badge">Cấp {village?.villageLevel ?? 1}</span>
            <span
              role="status"
              className="hud-ready-dot"
              title={ready ? 'Đã vào làng' : 'Đang tải'}
            >
              <i className={ready ? 'ready' : ''} />
              <span className="sr-only">
                {ready ? 'Đã vào làng' : 'Đang tải làng'}
              </span>
            </span>
          </div>
          <div className="hud-metrics-row">
            <span>{authUser?.displayName ?? 'Trưởng làng'}</span>
            <span>EXP {village?.progression.experience.current ?? 0}</span>
            <span className="lt-metric-chip">
              <GameIcon name="villagers" size={14} />
              {pop}/{village?.housingCapacity ?? 0}
            </span>
            <span className="lt-metric-chip">
              <GameIcon name="happiness" size={14} />
              {avgHappiness}
            </span>
          </div>
          <progress
            aria-label="Kinh nghiệm làng"
            value={village?.progression.experience.current ?? 0}
            max={
              catalogs.villageLevels.find(
                (l) => l.level === (village?.villageLevel ?? 1) + 1,
              )?.requirements.experience ?? 1
            }
          />
        </div>

        {/* TOP-CENTER: Compact Essential Resources (click to open Inventory) */}
        <div
          className="hud-card hud-top-center"
          aria-label="Tài nguyên thiết yếu"
        >
          {essentialResources.map((r) => (
            <button
              key={r.id}
              type="button"
              className="res-pill"
              title={`Xem chi tiết ${r.label} trong Kho chứa`}
              onClick={toggleInventoryPanel}
            >
              <GameIcon name={r.icon} size={16} />
              <span className="res-label">{r.label}</span>
              <strong>{r.val}</strong>
            </button>
          ))}
        </div>

        {/* TOP-RIGHT: Fixed-Time Clock, Season, Weather, Save, Connection, Fullscreen, Menu (NO speed controls!) */}
        <div
          className="hud-card hud-top-right"
          aria-label="Thời gian và trạng thái"
        >
          {cal && weather && (
            <span className="hud-clock" data-testid="game-clock">
              <GameIcon name="clock" size={15} />
              Ngày {cal.day}/{cal.month} N{cal.year} ·{' '}
              {String(cal.hour).padStart(2, '0')}:
              {String(cal.minute).padStart(2, '0')} ·{' '}
              <GameIcon name="weather" size={15} />
              {SEASON_LABELS[weather.season] ?? weather.season} ·{' '}
              {WEATHER_LABELS[weather.currentWeather] ?? weather.currentWeather}{' '}
              {weather.temperatureC}°C
            </span>
          )}
          <span className="hud-sub-meta">
            {saveStatus} · {authUser ? authUser.username : 'Cục bộ'}
          </span>
          <div className="hud-top-actions">
            <button
              type="button"
              className="icon-chip lt-btn-icon"
              title="Lưu làng"
              aria-label="Lưu làng"
              onClick={toggleSaveAccountPanel}
            >
              <GameIcon name="save" size={16} />
            </button>
            <button
              type="button"
              className="icon-chip lt-btn-icon"
              title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
              aria-label="Toàn màn hình"
              onClick={toggleFullscreen}
            >
              <GameIcon name="fullscreen" size={16} />
            </button>
            <button
              type="button"
              className="icon-chip lt-btn-icon"
              onClick={openMainMenu}
            >
              <GameIcon name="settings" size={16} />
              <span>Menu</span>
            </button>
          </div>
        </div>

        {/* TOP-CENTER MODE / FEEDBACK BANNER */}
        {(inputMode === 'build' ||
          inputMode === 'demolish' ||
          actionFeedback ||
          demolishTarget) && (
          <div className="hud-banner" role="status">
            {inputMode === 'build' && activeBuildId && (
              <div className="mode-row">
                <span>
                  <strong>Xây dựng:</strong>{' '}
                  {registry.buildings.get(activeBuildId)?.name} (
                  {previewRotation}°)
                </span>
                <div className="switches">
                  <button type="button" onClick={rotatePreview}>
                    Xoay (R)
                  </button>
                  <button type="button" onClick={cancelAction}>
                    Hủy (Esc)
                  </button>
                </div>
              </div>
            )}
            {inputMode === 'demolish' && (
              <div className="mode-row">
                <span>
                  <strong>Phá dỡ:</strong> Chọn công trình trên bản đồ
                </span>
                <button type="button" onClick={cancelAction}>
                  Thoát (Esc)
                </button>
              </div>
            )}
            {demolishTarget && demolishDef && (
              <div className="mode-row">
                <span>
                  Phá dỡ <strong>{demolishDef.name}</strong>?
                </span>
                <div className="switches">
                  <button
                    type="button"
                    className="danger-btn"
                    onClick={confirmDemolish}
                  >
                    Xác nhận
                  </button>
                  <button type="button" onClick={() => requestDemolish(null)}>
                    Hủy
                  </button>
                </div>
              </div>
            )}
            {livePreviewError && (
              <p className="mode-error">{livePreviewError}</p>
            )}
            {!livePreviewError && actionFeedback && (
              <p className="mode-feedback">{actionFeedback}</p>
            )}
          </div>
        )}

        {/* LEFT-SIDE ICON RAIL */}
        <nav
          className="hud-rail hud-left-rail"
          aria-label="Công cụ quản lý làng"
        >
          <button
            type="button"
            className="rail-btn"
            aria-pressed={buildMenuOpen}
            title="Xây dựng (B)"
            onClick={toggleBuildMenu}
          >
            <GameIcon name="build" size={22} />
            <span>Xây</span>
          </button>
          <button
            type="button"
            className="rail-btn"
            aria-pressed={villagerPanelOpen}
            title="Dân cư"
            onClick={toggleVillagerPanel}
          >
            <GameIcon name="villagers" size={22} />
            <span>Dân</span>
          </button>
          <button
            type="button"
            className="rail-btn"
            aria-pressed={jobPanelOpen}
            title="Công việc"
            onClick={toggleJobPanel}
          >
            <GameIcon name="jobs" size={22} />
            <span>Việc</span>
          </button>
          <button
            type="button"
            className="rail-btn"
            aria-pressed={inventoryPanelOpen}
            title="Kho chứa"
            onClick={toggleInventoryPanel}
          >
            <GameIcon name="warehouse" size={22} />
            <span>Kho</span>
          </button>
          <button
            type="button"
            className="rail-btn"
            aria-pressed={economyPanelOpen}
            title="Nông nghiệp, Chăn nuôi & Sản xuất"
            onClick={toggleEconomyPanel}
          >
            <GameIcon name="farm" size={22} />
            <span>Kinh tế</span>
          </button>
          <button
            type="button"
            className="rail-btn"
            aria-pressed={progressionPanelOpen}
            title="Phát triển, Nâng cấp & Công nghệ"
            onClick={toggleProgressionPanel}
          >
            <GameIcon name="research" size={22} />
            <span>Phát triển</span>
          </button>
          <button
            type="button"
            className={`rail-btn ${inputMode === 'demolish' ? 'danger-active' : ''}`}
            aria-pressed={inputMode === 'demolish'}
            title="Phá dỡ (X)"
            onClick={toggleDemolishMode}
          >
            <GameIcon name="demolish" size={22} />
            <span>Phá dỡ</span>
          </button>
        </nav>

        {/* RIGHT-SIDE ICON RAIL */}
        <nav
          className="hud-rail hud-right-rail"
          aria-label="Cộng đồng và tiện ích"
        >
          <button
            type="button"
            className="rail-btn"
            aria-pressed={guidePanelOpen}
            title="Hướng dẫn, Nhiệm vụ & Sổ tay"
            onClick={toggleGuidePanel}
          >
            <GameIcon name="quest" size={22} />
            <span>Sổ tay</span>
          </button>
          <button
            type="button"
            className="rail-btn"
            aria-pressed={communityPanelOpen}
            title="Thương nhân NPC & Cộng đồng Online"
            onClick={toggleCommunityPanel}
          >
            <GameIcon name="market" size={22} />
            <span>Chợ</span>
          </button>
          <button
            type="button"
            className="rail-btn"
            aria-pressed={cultureWeatherPanelOpen}
            title="Văn hóa, Lễ hội & Thời tiết"
            onClick={toggleCultureWeatherPanel}
          >
            <GameIcon name="culture" size={22} />
            <span>Văn hóa</span>
          </button>
          <button
            type="button"
            className="rail-btn"
            aria-pressed={populationPanelOpen}
            title="Đời sống, Nhu cầu & Nhập cư"
            onClick={togglePopulationPanel}
          >
            <GameIcon name="housing" size={22} />
            <span>Đời sống</span>
          </button>
          <button
            type="button"
            className="rail-btn"
            aria-pressed={saveAccountPanelOpen}
            title="Lưu game & Tài khoản"
            onClick={toggleSaveAccountPanel}
          >
            <GameIcon name="save" size={22} />
            <span>Lưu</span>
          </button>
        </nav>

        {/* FLOATING SINGLE MANAGEMENT DRAWER (Closed by default) */}
        {anyPanelOpen && (
          <aside
            className="hud-drawer"
            aria-label="Bảng quản lý"
            onWheel={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <BuildMenu />
            <VillagerPanel />
            <JobManagementPanel />
            <InventoryPanel />
            <EconomyPanel />
            <PopulationPanel />
            <ProgressionPanel />
            <CultureWeatherPanel />
            <SaveAccountPanel />
            <CommunityPanel />
            <GuidePanel />
            <div style={{ textAlign: 'right', marginTop: '0.25rem' }}>
              <button
                type="button"
                className="ghost-btn"
                onClick={closeAllPanels}
              >
                Đóng bảng (Esc)
              </button>
            </div>
          </aside>
        )}

        {/* BOTTOM-LEFT: Contextual Inspector (only when entity selected) */}
        {selection && (
          <div
            className="hud-card hud-bottom-left"
            aria-label="Thanh kiểm tra ngữ cảnh"
            onWheel={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div className="inspector-toggle-bar">
              <span className="hint">
                {selection.kind === 'villager'
                  ? 'Dân làng · Nhấp chuột phải ô đất để di chuyển, hoặc lên cây/ruộng/công trường/xưởng để giao việc'
                  : selection.kind === 'building'
                    ? 'Công trình đang chọn'
                    : 'Ô địa hình'}
              </span>
              <button
                type="button"
                className="ghost-btn"
                onClick={() => setInspectorCollapsed((v) => !v)}
              >
                {inspectorCollapsed ? 'Mở rộng' : 'Thu gọn'}
              </button>
            </div>
            {!inspectorCollapsed && (
              <div className="hud-inspector-scroll">
                {selection.kind === 'villager' ? (
                  <VillagerInspector />
                ) : selection.kind === 'building' ? (
                  <BuildingInspector />
                ) : (
                  <TileInspector />
                )}
              </div>
            )}
          </div>
        )}

        {/* BOTTOM-RIGHT: Collapsible Minimap + Compact Zoom + Dev Mode Strip */}
        <div className="hud-bottom-right">
          {world?.unlockedBounds && (
            <div className="hud-card">
              <button onClick={() => useGameView.getState().expandLandAction()}>
                Mở rộng đất · Cấp {1 + ((world.landExpansions ?? 0) + 1) * 2}
              </button>
            </div>
          )}
          {devMode && world && (
            <div
              className="hud-card dev-strip"
              aria-label="Công cụ nhà phát triển"
            >
              <div className="switches">
                <button
                  type="button"
                  aria-pressed={gridVisible}
                  onClick={toggleGrid}
                >
                  Lưới
                </button>
                <button
                  type="button"
                  aria-pressed={spawnVisible}
                  onClick={toggleSpawn}
                >
                  Vùng đầu
                </button>
                <button
                  type="button"
                  aria-pressed={debugNavGrid}
                  onClick={toggleDebugNavGrid}
                >
                  Nav
                </button>
                <button
                  type="button"
                  aria-pressed={debugPaths}
                  onClick={toggleDebugPaths}
                >
                  Paths
                </button>
                <button
                  type="button"
                  aria-pressed={showcaseMode === 'showcase'}
                  onClick={() => setShowcaseMode('showcase')}
                >
                  Showcase
                </button>
                <button
                  type="button"
                  aria-pressed={showcaseMode === 'visual_test'}
                  onClick={() => setShowcaseMode('visual_test')}
                >
                  Visual Test
                </button>
              </div>
              <form
                className="dev-regen-row"
                onSubmit={(e) => {
                  e.preventDefault()
                  generate(seed, size, regionId)
                }}
              >
                <input
                  aria-label="Dev Seed"
                  value={seed}
                  onChange={(e) => setSeed(e.target.value)}
                  style={{ width: '5.5rem' }}
                />
                <select
                  aria-label="Dev Size"
                  value={size}
                  onChange={(e) => setSize(Number(e.target.value))}
                >
                  {testSizes.map((n) => (
                    <option key={n} value={n}>
                      {n}×{n}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Dev Region"
                  value={regionId}
                  onChange={(e) => setRegionId(e.target.value as RegionId)}
                >
                  {regionsCatalog.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.id}
                    </option>
                  ))}
                </select>
                <button type="submit">Tạo</button>
              </form>
            </div>
          )}

          <div className="hud-card minimap-dock">
            <div className="minimap-dock-bar">
              <button
                type="button"
                className="icon-chip lt-btn-icon"
                title="Thu phóng nhỏ"
                aria-label="Thu phóng nhỏ"
                onClick={() => cameraActions?.zoomOut()}
              >
                <GameIcon name="zoom-out" size={16} />
              </button>
              <span
                className="zoom-readout"
                aria-label="Mức thu phóng"
                style={{
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  minWidth: '2.7rem',
                  textAlign: 'center',
                }}
              >
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                className="icon-chip lt-btn-icon"
                title="Phóng to"
                aria-label="Phóng to"
                onClick={() => cameraActions?.zoomIn()}
              >
                <GameIcon name="zoom-in" size={16} />
              </button>
              <button
                type="button"
                className="icon-chip lt-btn-icon"
                title="Về trung tâm làng"
                aria-label="Về trung tâm làng"
                onClick={() => cameraActions?.focusStartingArea()}
              >
                <GameIcon name="focus" size={16} />
              </button>
              <button
                type="button"
                className="icon-chip"
                onClick={toggleMinimap}
              >
                {minimapVisible ? 'Ẩn bản đồ' : 'Bản đồ'}
              </button>
            </div>
            {minimapVisible && <Minimap />}
          </div>
        </div>
      </div>

      <MainMenuModal />
      <AssetShowcaseModal
        key={showcaseMode}
        open={showcaseMode !== 'closed'}
        initialCategory={
          showcaseMode === 'visual_test'
            ? 'visual_test_scenario'
            : 'scale_comparison'
        }
        onClose={() => setShowcaseMode('closed')}
      />
    </div>
  )
}
