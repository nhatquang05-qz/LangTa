import { useState } from 'react'
import { catalogs, regionsCatalog, registry } from '@langta/game-data'
import { GAME_VERSION, type RegionId } from '@langta/shared'
import { validateBuildingPlacement } from '@langta/simulation'
import { PhaserGame } from './game/PhaserGame'
import { useGameView, testSizes, defaultSeed, defaultSize } from './game/bridge'
import { formatPlacementErrors } from './game/placementMessages'
import { ResourceHud } from './components/ResourceHud'
import { TimeControls } from './components/TimeControls'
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
import { ConstructionPanel } from './components/ConstructionPanel'
import { CameraControls } from './components/CameraControls'
import { Minimap } from './components/Minimap'
import { TileInspector } from './components/TileInspector'
import './App.css'

export default function App() {
  const ready = useGameView((s) => s.ready)
  const world = useGameView((s) => s.world)
  const village = useGameView((s) => s.village)
  const stats = useGameView((s) => s.stats)
  const durationMs = useGameView((s) => s.durationMs)
  const error = useGameView((s) => s.error)
  const gridVisible = useGameView((s) => s.gridVisible)
  const spawnVisible = useGameView((s) => s.spawnVisible)
  const objectsVisible = useGameView((s) => s.objectsVisible)
  const minimapVisible = useGameView((s) => s.minimapVisible)
  const buildMenuOpen = useGameView((s) => s.buildMenuOpen)
  const villagerPanelOpen = useGameView((s) => s.villagerPanelOpen)
  const jobPanelOpen = useGameView((s) => s.jobPanelOpen)
  const inventoryPanelOpen = useGameView((s) => s.inventoryPanelOpen)
  const economyPanelOpen = useGameView((s) => s.economyPanelOpen)
  const populationPanelOpen = useGameView((s) => s.populationPanelOpen)
  const progressionPanelOpen = useGameView((s) => s.progressionPanelOpen)
  const cultureWeatherPanelOpen = useGameView((s) => s.cultureWeatherPanelOpen)
  const saveAccountPanelOpen = useGameView((s) => s.saveAccountPanelOpen)
  const communityPanelOpen = useGameView((s) => s.communityPanelOpen)
  const guidePanelOpen = useGameView((s) => s.guidePanelOpen)
  const currentWorldName = useGameView((s) => s.currentWorldName)
  const inputMode = useGameView((s) => s.inputMode)
  const activeBuildId = useGameView((s) => s.activeBuildId)
  const previewRotation = useGameView((s) => s.previewRotation)
  const hoveredTile = useGameView((s) => s.hoveredTile)
  const selection = useGameView((s) => s.selection)
  const demolishConfirmId = useGameView((s) => s.demolishConfirmId)
  const moveTargetVillagerId = useGameView((s) => s.moveTargetVillagerId)
  const debugNavGrid = useGameView((s) => s.debugNavGrid)
  const debugPaths = useGameView((s) => s.debugPaths)
  const debugAccessPoints = useGameView((s) => s.debugAccessPoints)
  const lastPathStats = useGameView((s) => s.lastPathStats)
  const actionFeedback = useGameView((s) => s.actionFeedback)

  const toggleGrid = useGameView((s) => s.toggleGrid)
  const toggleSpawn = useGameView((s) => s.toggleSpawn)
  const toggleObjects = useGameView((s) => s.toggleObjects)
  const toggleDebugNavGrid = useGameView((s) => s.toggleDebugNavGrid)
  const toggleDebugPaths = useGameView((s) => s.toggleDebugPaths)
  const toggleDebugAccessPoints = useGameView((s) => s.toggleDebugAccessPoints)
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
  const openMainMenu = useGameView((s) => s.openMainMenu)
  const toggleDemolishMode = useGameView((s) => s.toggleDemolishMode)
  const rotatePreview = useGameView((s) => s.rotatePreview)
  const cancelAction = useGameView((s) => s.cancelAction)
  const requestDemolish = useGameView((s) => s.requestDemolish)
  const confirmDemolish = useGameView((s) => s.confirmDemolish)
  const generate = useGameView((s) => s.generate)

  const [seed, setSeed] = useState(defaultSeed)
  const [size, setSize] = useState(defaultSize)
  const [regionId, setRegionId] = useState<RegionId>('bac_bo')

  const percentage = (n: number) =>
    ((n / (stats?.tiles || 1)) * 100).toFixed(1) + '%'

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

  return (
    <>
      <header>
        <div className="brand">
          <span aria-hidden="true">❖</span> Làng Ta · {currentWorldName}
        </div>
        <div className="switches">
          <button type="button" className="header-btn" onClick={openMainMenu}>
            Menu chính
          </button>
          <small>{GAME_VERSION}</small>
        </div>
      </header>
      <MainMenuModal />
      <ResourceHud />
      <main>
        <div className="title-row">
          <h1>Bản đồ làng</h1>
          <TimeControls />
          <span role="status" className="status">
            <i className={ready ? 'ready' : ''} />
            {ready ? 'Đã vào làng' : 'Đang tải làng'}
          </span>
        </div>
        <div className="workspace">
          <section className="map">
            <PhaserGame />
            {(inputMode === 'build' ||
              inputMode === 'demolish' ||
              inputMode === 'move_target' ||
              actionFeedback ||
              demolishTarget) && (
              <div className="mode-banner" role="status">
                {inputMode === 'move_target' && moveTargetVillagerId && (
                  <div className="mode-row">
                    <span>
                      <strong>Chế độ di chuyển (Dev):</strong> Chọn ô/công trình
                      đích cho{' '}
                      {village?.villagers[moveTargetVillagerId]?.fullName ??
                        moveTargetVillagerId}
                    </span>
                    <button type="button" onClick={cancelAction}>
                      Hủy (Esc)
                    </button>
                  </div>
                )}
                {inputMode === 'build' && activeBuildId && (
                  <div className="mode-row">
                    <span>
                      <strong>Chế độ xây:</strong>{' '}
                      {registry.buildings.get(activeBuildId)?.name} (xoay{' '}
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
                      <strong>Chế độ phá dỡ:</strong> Chọn công trình cần phá
                      trên bản đồ.
                    </span>
                    <button type="button" onClick={cancelAction}>
                      Thoát (Esc)
                    </button>
                  </div>
                )}
                {demolishTarget && demolishDef && (
                  <div className="mode-row confirm-inline">
                    <span>
                      Phá dỡ <strong>{demolishDef.name}</strong> tại (
                      {demolishTarget.x}, {demolishTarget.y})? (Không hoàn tài
                      nguyên)
                    </span>
                    <div className="switches">
                      <button
                        type="button"
                        className="danger-btn"
                        onClick={confirmDemolish}
                      >
                        Xác nhận phá
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDemolish(null)}
                      >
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
            <footer>
              <div className="switches">
                <button
                  type="button"
                  aria-pressed={buildMenuOpen}
                  onClick={toggleBuildMenu}
                >
                  Xây dựng (B)
                </button>
                <button
                  type="button"
                  aria-pressed={villagerPanelOpen}
                  onClick={toggleVillagerPanel}
                >
                  Dân làng (
                  {village ? Object.keys(village.villagers).length : 0})
                </button>
                <button
                  type="button"
                  aria-pressed={jobPanelOpen}
                  onClick={toggleJobPanel}
                >
                  Công việc (
                  {village
                    ? Object.values(village.jobs).filter(
                        (j) =>
                          j.status === 'PENDING' ||
                          j.status === 'ACTIVE' ||
                          j.status === 'PAUSED' ||
                          j.status === 'BLOCKED',
                      ).length
                    : 0}
                  )
                </button>
                <button
                  type="button"
                  aria-pressed={inventoryPanelOpen}
                  onClick={toggleInventoryPanel}
                >
                  Kho chứa
                </button>
                <button
                  type="button"
                  aria-pressed={economyPanelOpen}
                  onClick={toggleEconomyPanel}
                >
                  Kinh tế & Vận chuyển
                </button>
                <button
                  type="button"
                  aria-pressed={populationPanelOpen}
                  onClick={togglePopulationPanel}
                >
                  Đời sống & Dân số
                </button>
                <button
                  type="button"
                  aria-pressed={progressionPanelOpen}
                  onClick={toggleProgressionPanel}
                >
                  Phát triển & CN (Cấp {village?.villageLevel ?? 1})
                </button>
                <button
                  type="button"
                  aria-pressed={cultureWeatherPanelOpen}
                  onClick={toggleCultureWeatherPanel}
                >
                  Văn hóa & Thời tiết
                </button>
                <button
                  type="button"
                  aria-pressed={saveAccountPanelOpen}
                  onClick={toggleSaveAccountPanel}
                >
                  Lưu & Tài khoản
                </button>
                <button
                  type="button"
                  aria-pressed={communityPanelOpen}
                  onClick={toggleCommunityPanel}
                >
                  Giao thương & Cộng đồng
                </button>
                <button
                  type="button"
                  aria-pressed={guidePanelOpen}
                  onClick={toggleGuidePanel}
                >
                  Hướng dẫn & Sổ tay
                </button>
                <button
                  type="button"
                  className={inputMode === 'demolish' ? 'danger-active' : ''}
                  aria-pressed={inputMode === 'demolish'}
                  onClick={toggleDemolishMode}
                >
                  Phá dỡ (X)
                </button>
              </div>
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
                <button
                  type="button"
                  aria-pressed={debugNavGrid}
                  onClick={toggleDebugNavGrid}
                >
                  Lưới tìm đường
                </button>
                <button
                  type="button"
                  aria-pressed={debugPaths}
                  onClick={toggleDebugPaths}
                >
                  Đường đi
                </button>
                <button
                  type="button"
                  aria-pressed={debugAccessPoints}
                  onClick={toggleDebugAccessPoints}
                >
                  Điểm tiếp cận
                </button>
              </div>
            </footer>
            {(debugNavGrid || debugPaths || debugAccessPoints) && village && (
              <div className="mode-banner" aria-label="Thống kê tìm đường">
                <div className="mode-row">
                  <span>
                    <strong>Nav Rev:</strong> {village.navigation.revision} ·{' '}
                    <strong>Hàng đợi:</strong> {village.pathQueue.length}
                    {lastPathStats && (
                      <>
                        {' '}
                        · <strong>Độ dài:</strong> {lastPathStats.pathLength} ·{' '}
                        <strong>Chi phí:</strong>{' '}
                        {lastPathStats.totalCost.toFixed(1)} ·{' '}
                        <strong>Nút duyệt:</strong> {lastPathStats.visitedNodes}{' '}
                        · <strong>Thời gian:</strong>{' '}
                        {lastPathStats.durationMs.toFixed(2)} ms ·{' '}
                        <strong>Repath:</strong> {lastPathStats.repathCount}
                      </>
                    )}
                  </span>
                </div>
              </div>
            )}
          </section>
          <aside>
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
            {selection?.kind === 'villager' ? (
              <VillagerInspector />
            ) : selection?.kind === 'building' ? (
              <BuildingInspector />
            ) : (
              <TileInspector />
            )}
            <ConstructionPanel />
            <CameraControls />
            {minimapVisible && <Minimap />}
            <section>
              <h2>Tạo thế giới</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  generate(seed, size, regionId)
                }}
              >
                <label htmlFor="region">Vùng miền</label>
                <select
                  id="region"
                  value={regionId}
                  onChange={(e) => setRegionId(e.target.value as RegionId)}
                >
                  {regionsCatalog.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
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
                  <dt>Công trình đang có</dt>
                  <dd>{village ? Object.keys(village.buildings).length : 0}</dd>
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
