import { create } from 'zustand'
import {
  achievementsCatalog,
  buildingAccessOffsets,
  buildingPowerCatalog,
  buildingUpgradeCatalog,
  catalogs,
  constructionConfig,
  festivalsCatalog,
  gameConfig,
  jobDefinitions,
  jobSchedulerConfig,
  lifeStages,
  navigationConfig,
  regionsCatalog,
  skillProgressionConfig,
  startingScenario,
  technologyModifiersCatalog,
  villagerDataBundle,
  villagerTraits,
  worldGenerationConfig,
  landExpansionConfig,
} from '@langta/game-data'
import type {
  AuthUser,
  BuildingId,
  BuildingInstanceId,
  BuildingRotation,
  CameraViewportRect,
  ConstructionPriority,
  ConstructionSiteId,
  DifficultyPreset,
  DisasterDifficulty,
  GraphicsQuality,
  InputMode,
  JobCategory,
  JobId,
  JobPriority,
  PathfindingStats,
  PopulationPolicy,
  ProductionMode,
  RegionId,
  SelectionTarget,
  TerraformAction,
  VillagerId,
  VillageState,
  WorldPosition,
  SaveType,
} from '@langta/shared'
import {
  acceptImmigrationCandidate,
  acquireAnimals,
  advanceSimulationTime,
  assignVillagerHome,
  assignVillagerToJob,
  buyFromLocalMerchant,
  cancelConstruction,
  cancelFestival,
  cancelMovement,
  cancelResearch,
  changeVillagerOccupation,
  claimAchievementReward,
  claimLocalQuestReward,
  createSaveSnapshot,
  createVillageState,
  demolishBuilding,
  fertilizeFarm,
  gatheringToLogisticsHandler,
  generateRegionalWorld,
  generateWorld,
  getBuildingAtTile,
  getJobsByWorkplace,
  nextRotation,
  PathCache,
  pauseConstruction,
  performVillageLevelUp,
  placeBuilding,
  queueResearch,
  recoverEnvironmentAction,
  rejectImmigrationCandidate,
  requestBuildingUpgrade,
  requestGatherDeposit,
  requestGatherNaturalObject,
  requestMoveToBuilding,
  requestMoveToNaturalObject,
  requestMoveToTile,
  requestTerraform,
  restoreVillageFromSnapshot,
  resumeConstruction,
  sellToLocalMerchant,
  setAutomaticAssignment,
  setConstructionPriority,
  setDisasterDifficulty,
  setFarmAutoReplant,
  setFarmCrop,
  setFarmDesiredWorkers,
  setFarmPaused,
  setFarmPriority,
  setGamePaused,
  setGameSpeed,
  setJobPriority,
  setJobWorkerLimit,
  setPopulationPolicy,
  setProductionDesiredWorkers,
  setProductionOrder,
  setProductionPaused,
  setProductionPriority,
  setReducedWeatherEffects,
  setStoragePriority,
  setWorkerPreference,
  startFestival,
  stockPondFish,
  tileAt,
  unassignVillagerFromJob,
  unassignVillagerHome,
  type TilePosition,
  type WorldState,
  type WorldStatistics,
  initializeLandExpansion,
  expandLand,
  convertTerrainArea,
} from '@langta/simulation'
import {
  loadLocalSnapshot,
  saveLocalSnapshot,
} from '../services/localSaveDb.ts'
import { DEFAULT_CAMERA_CONFIG } from './cameraConfig.ts'
import { resetSelection, transitionInputMode } from './inputState.ts'
import {
  formatConstructionError,
  formatDemolitionError,
  formatJobError,
  formatPlacementErrors,
  formatVillagerError,
} from './placementMessages.ts'

export const testSizes = [128, 256, 512]
export const defaultSize = 256
export const defaultSeed = 'song-hong'

const pathCache = new PathCache(navigationConfig.maxPathCacheEntries)
let localSaveQueue: Promise<void> = Promise.resolve()

export interface CameraActions {
  zoomIn: () => void
  zoomOut: () => void
  resetZoom: () => void
  resetCamera: () => void
  focusStartingArea: () => void
  focusWorldPoint: (point: WorldPosition) => void
}

type ManagementPanel =
  | 'buildMenu'
  | 'villagerPanel'
  | 'jobPanel'
  | 'inventoryPanel'
  | 'economyPanel'
  | 'populationPanel'
  | 'progressionPanel'
  | 'cultureWeatherPanel'
  | 'saveAccountPanel'
  | 'communityPanel'
  | 'guidePanel'
interface ViewState {
  terrainTool: 'build_dirt_road' | 'level_ground'
  startTerrainTool: (tool: 'build_dirt_road' | 'level_ground') => void
  terraformArea: (from: TilePosition, to: TilePosition) => void
  notifications: { id: number; message: string }[]
  clearNotifications: () => void
  activePanel: ManagementPanel | null
  activeModal: 'menu' | 'showcase' | 'visual_test' | null
  setActiveModal: (modal: ViewState['activeModal']) => void
  persistenceReady: boolean
  expandLandAction: () => void
  ready: boolean
  gridVisible: boolean
  spawnVisible: boolean
  objectsVisible: boolean
  minimapVisible: boolean
  devMode: boolean
  graphicsQuality: GraphicsQuality
  difficulty: DifficultyPreset
  destinationMarker: { tile: TilePosition; expiresAt: number } | null
  closeAllPanels: () => void
  directMoveSelectedVillager: (tile: TilePosition) => void
  contextCommandSelectedVillager: (tile: TilePosition) => void
  currentWorldId: string
  currentWorldName: string
  saveRevision: number
  saveStatus: string
  authUser: AuthUser | null
  world: WorldState | null
  village: VillageState | null
  stats: WorldStatistics | null
  durationMs: number
  error: string
  hoveredTile: TilePosition | null
  hoveredVillagerId: VillagerId | null
  selection: SelectionTarget | null
  inputMode: InputMode
  activeBuildId: BuildingId | null
  previewRotation: BuildingRotation
  demolishConfirmId: BuildingInstanceId | null
  moveTargetVillagerId: VillagerId | null
  debugNavGrid: boolean
  debugPaths: boolean
  debugAccessPoints: boolean
  lastPathStats: PathfindingStats | null
  actionFeedback: string
  zoom: number
  cameraSpeed: number
  edgeScrollEnabled: boolean
  cameraViewport: CameraViewportRect | null
  cameraActions: CameraActions | null
  setReady: (value: boolean) => void
  toggleGrid: () => void
  toggleSpawn: () => void
  toggleObjects: () => void
  toggleMinimap: () => void
  toggleBuildMenu: () => void
  toggleVillagerPanel: () => void
  toggleJobPanel: () => void
  toggleInventoryPanel: () => void
  toggleEconomyPanel: () => void
  togglePopulationPanel: () => void
  toggleProgressionPanel: () => void
  toggleCultureWeatherPanel: () => void
  toggleSaveAccountPanel: () => void
  toggleCommunityPanel: () => void
  toggleGuidePanel: () => void
  openMainMenu: () => void
  closeMainMenu: () => void
  setDevMode: (enabled: boolean) => void
  setGraphicsQuality: (quality: GraphicsQuality) => void
  setDifficulty: (diff: DifficultyPreset) => void
  buyMerchantAction: (resourceId: string, quantity: number) => void
  sellMerchantAction: (resourceId: string, quantity: number) => void
  claimLocalQuestAction: (questId: string) => void
  levelUpAction: () => void
  claimAchievementAction: (achievementId: string) => void
  upgradeBuildingAction: (
    buildingId: BuildingInstanceId,
    upgradeId: string,
  ) => void
  queueResearchAction: (technologyId: string) => void
  cancelResearchAction: (technologyId: string) => void
  startFestivalAction: (festivalId: string) => void
  cancelFestivalAction: () => void
  recoverEnvAction: (
    action: 'clean_waste' | 'irrigate_all' | 'plant_trees',
  ) => void
  setDisasterDiffAction: (diff: DisasterDifficulty) => void
  toggleReducedWeatherAction: () => void
  setAuthUser: (user: AuthUser | null) => void
  saveLocalAction: (worldName?: string, saveType?: SaveType) => Promise<void>
  loadLocalAction: (worldId: string) => Promise<void>
  exportSaveJson: () => string | null
  importSaveJson: (jsonText: string) => void
  updateStoragePriority: (
    buildingId: BuildingInstanceId,
    priority: number,
  ) => void
  gatherNaturalObject: (objectId: string) => void
  gatherDeposit: (depositId: string) => void
  setFarmCropAction: (farmId: string, cropId: string) => void
  setFarmAutoReplantAction: (farmId: string, enabled: boolean) => void
  setFarmPausedAction: (farmId: string, paused: boolean) => void
  setFarmDesiredWorkersAction: (farmId: string, desired: number) => void
  setFarmPriorityAction: (farmId: string, priority: JobPriority) => void
  fertilizeFarmAction: (farmId: string) => void
  setProductionOrderAction: (
    prodId: string,
    recipeId: string,
    mode: ProductionMode,
    targetQuantity: number,
  ) => void
  setProductionPausedAction: (prodId: string, paused: boolean) => void
  setProductionDesiredWorkersAction: (prodId: string, desired: number) => void
  setProductionPriorityAction: (prodId: string, priority: JobPriority) => void
  terraformTileAction: (action: TerraformAction, tile: TilePosition) => void
  stockPondAction: (pondId: string, count: number) => void
  acquireAnimalAction: (enclosureId: string, count: number) => void
  acceptImmigrationAction: (candidateId: string) => void
  rejectImmigrationAction: (candidateId: string) => void
  setPopulationPolicyAction: (patch: Partial<PopulationPolicy>) => void
  setHoveredTile: (tile: TilePosition | null) => void
  setHoveredVillager: (villagerId: VillagerId | null) => void
  selectTile: (tile: TilePosition | null) => void
  selectBuilding: (instanceId: BuildingInstanceId) => void
  selectVillager: (villagerId: VillagerId) => void
  startMoveTarget: (villagerId: VillagerId) => void
  issueMoveTargetAtTile: (tile: TilePosition) => void
  cancelVillagerMovement: (villagerId: VillagerId) => void
  toggleDebugNavGrid: () => void
  toggleDebugPaths: () => void
  toggleDebugAccessPoints: () => void
  changeOccupation: (villagerId: VillagerId, occupationId: string) => void
  assignHome: (
    villagerId: VillagerId,
    buildingId: BuildingInstanceId | null,
  ) => void
  clearSelection: () => void
  setInputMode: (mode: InputMode) => void
  startBuild: (definitionId: BuildingId) => void
  rotatePreview: () => void
  cancelAction: () => void
  toggleDemolishMode: () => void
  requestDemolish: (instanceId: BuildingInstanceId | null) => void
  confirmDemolish: () => void
  placeActiveBuilding: (x: number, y: number) => void
  assignVillagerManual: (villagerId: VillagerId, jobId: JobId) => void
  unassignVillagerManual: (villagerId: VillagerId) => void
  setVillagerAutoAssign: (villagerId: VillagerId, enabled: boolean) => void
  setVillagerCategoryPriority: (
    villagerId: VillagerId,
    category: JobCategory,
    priority: JobPriority,
  ) => void
  changeJobPriority: (jobId: JobId, priority: JobPriority) => void
  changeJobWorkerLimit: (jobId: JobId, limit: number) => void
  setSitePriority: (
    siteId: ConstructionSiteId,
    priority: ConstructionPriority,
  ) => void
  pauseSite: (siteId: ConstructionSiteId) => void
  resumeSite: (siteId: ConstructionSiteId) => void
  cancelSite: (siteId: ConstructionSiteId) => void
  setSpeed: (speed: number) => void
  togglePause: () => void
  stepSimulation: (deltaMs: number, accumulatorMs: number) => number
  setCameraState: (zoom: number, viewport: CameraViewportRect) => void
  setCameraSpeed: (speed: number) => void
  setEdgeScrollEnabled: (enabled: boolean) => void
  registerCameraActions: (actions: CameraActions | null) => void
  generate: (
    seed: string,
    size: number,
    regionId?: RegionId,
    villageName?: string,
  ) => void
}

function generate(seed: string, size: number, regionId: RegionId = 'bac_bo') {
  pathCache.clear()
  const start = performance.now()
  const regionDef =
    regionsCatalog.find((r) => r.id === regionId) ?? regionsCatalog[0]
  const worldInput = {
    catalogs,
    scenario: startingScenario,
    config: { ...worldGenerationConfig, width: size, height: size },
  }
  const result =
    regionId === 'bac_bo'
      ? generateWorld(seed, worldInput)
      : generateRegionalWorld(seed, worldInput, regionDef)
  const durationMs = performance.now() - start
  if (!result.ok) {
    return { durationMs, error: result.errors.join(' · ') }
  }
  const village = createVillageState(
    initializeLandExpansion(result.world, landExpansionConfig.initialSize),
    catalogs,
    startingScenario,
    villagerDataBundle,
    regionId,
    regionDef,
  )
  return {
    world: village.world,
    village,
    stats: result.stats,
    durationMs,
    error: '',
    hoveredTile: null,
    hoveredVillagerId: null,
    selection: resetSelection(),
    inputMode: 'default' as InputMode,
    activeBuildId: null,
    previewRotation: 0 as BuildingRotation,
    demolishConfirmId: null,
    moveTargetVillagerId: null,
    lastPathStats: null,
    actionFeedback: '',
  }
}

export const useGameView = create<ViewState>((set, get) => ({
  terrainTool: 'build_dirt_road',
  startTerrainTool: (terrainTool) =>
    set({
      terrainTool,
      inputMode: 'terraform',
      activePanel: null,
      selection: null,
      actionFeedback:
        'Nhấp hoặc kéo chọn vùng để đổi đất miễn phí. Chuột giữa kéo camera · Esc để thoát.',
    }),
  terraformArea: (from, to) => {
    let current = get().village
    if (!current) return
    const minX = Math.max(0, Math.min(from.x, to.x)),
      minY = Math.max(0, Math.min(from.y, to.y))
    const maxX = Math.min(current.world.width - 1, Math.max(from.x, to.x)),
      maxY = Math.min(current.world.height - 1, Math.max(from.y, to.y))
    if ((maxX - minX + 1) * (maxY - minY + 1) > 1024) {
      set({ actionFeedback: 'Chọn tối đa 32×32 ô mỗi lần.' })
      return
    }
    const previous = current
    current = convertTerrainArea(current, get().terrainTool, from, to)
    const changed = current.navigation.revision - previous.navigation.revision
    set({
      village: current,
      world: current.world,
      actionFeedback: `Đã cải tạo ${changed} ô miễn phí; bỏ qua ô có vật cản hoặc chưa mở.`,
    })
  },
  notifications: [],
  clearNotifications: () => set({ notifications: [] }),
  persistenceReady: false,
  expandLandAction: () => {
    const { village } = get()
    if (!village) return
    const required =
      1 +
      ((village.world.landExpansions ?? 0) + 1) *
        landExpansionConfig.levelsPerExpansion
    const next = expandLand(
      village,
      catalogs.terrain,
      landExpansionConfig.step,
      required,
    )
    set({
      village: next,
      world: next.world,
      actionFeedback:
        next === village
          ? `Cần làng cấp ${required} để mở rộng đất.`
          : 'Đã mở rộng đất.',
    })
  },
  world: null,
  village: null,
  stats: null,
  hoveredTile: null,
  hoveredVillagerId: null,
  selection: null,
  inputMode: 'default',
  activeBuildId: null,
  previewRotation: 0,
  demolishConfirmId: null,
  moveTargetVillagerId: null,
  debugNavGrid: false,
  debugPaths: false,
  debugAccessPoints: false,
  lastPathStats: null,
  actionFeedback: '',
  ...generate(defaultSeed, defaultSize),
  ready: false,
  gridVisible: false,
  spawnVisible: false,
  objectsVisible: true,
  minimapVisible: true,
  activePanel: null,
  activeModal: null,
  setActiveModal: (activeModal) => set({ activeModal }),
  devMode: false,
  graphicsQuality: 'high',
  difficulty: 'normal',
  destinationMarker: null,
  closeAllPanels: () => set({ activePanel: null }),
  directMoveSelectedVillager: (tile) => {
    const { village, selection } = get()
    if (!village || selection?.kind !== 'villager') return
    const villager = village.villagers[selection.villagerId]
    if (!villager) return
    // Protect active cargo transport from unsafe interruption
    if (villager.state === 'TRANSPORTING') {
      set({
        actionFeedback: `${villager.fullName} đang vận chuyển hàng, không thể gián đoạn giữa đường.`,
      })
      return
    }
    let workingState = village
    if (villager.currentJobId) {
      const unassigned = unassignVillagerFromJob(
        workingState,
        villager.id,
        'Manual direct movement command',
      )
      if (unassigned.ok) workingState = unassigned.state
    }
    const moveRes = requestMoveToTile(
      workingState,
      villager.id,
      tile,
      catalogs,
      'HIGH',
      navigationConfig,
      villagerTraits,
      pathCache,
    )
    if (!moveRes.result.ok) {
      set({
        actionFeedback: `Không thể đi tới ô (${tile.x}, ${tile.y}): vị trí bị chặn hoặc không tiếp cận được.`,
      })
      return
    }
    set({
      village: moveRes.state,
      destinationMarker: { tile, expiresAt: performance.now() + 1800 },
      actionFeedback: `${villager.fullName} đang di chuyển tới (${tile.x}, ${tile.y}).`,
    })
  },
  currentWorldId: crypto.randomUUID(),
  currentWorldName: 'Làng Sông Hồng',
  saveRevision: 0,
  saveStatus: 'Chưa lưu',
  authUser: null,
  zoom: DEFAULT_CAMERA_CONFIG.defaultZoom,
  cameraSpeed: DEFAULT_CAMERA_CONFIG.moveSpeed,
  edgeScrollEnabled: DEFAULT_CAMERA_CONFIG.edgeScrollEnabled,
  cameraViewport: null,
  cameraActions: null,
  setReady: (ready) => set({ ready }),
  toggleGrid: () => set((s) => ({ gridVisible: !s.gridVisible })),
  toggleSpawn: () => set((s) => ({ spawnVisible: !s.spawnVisible })),
  toggleObjects: () => set((s) => ({ objectsVisible: !s.objectsVisible })),
  toggleMinimap: () => set((s) => ({ minimapVisible: !s.minimapVisible })),
  toggleBuildMenu: () =>
    set((s) => ({
      activePanel: s.activePanel === 'buildMenu' ? null : 'buildMenu',
      inputMode: 'default',
      activeBuildId: null,
    })),
  toggleVillagerPanel: () =>
    set((s) => ({
      activePanel: s.activePanel === 'villagerPanel' ? null : 'villagerPanel',
      inputMode: 'default',
      activeBuildId: null,
    })),
  toggleJobPanel: () =>
    set((s) => ({
      activePanel: s.activePanel === 'jobPanel' ? null : 'jobPanel',
      inputMode: 'default',
      activeBuildId: null,
    })),
  toggleInventoryPanel: () =>
    set((s) => ({
      activePanel: s.activePanel === 'inventoryPanel' ? null : 'inventoryPanel',
      inputMode: 'default',
      activeBuildId: null,
    })),
  toggleEconomyPanel: () =>
    set((s) => ({
      activePanel: s.activePanel === 'economyPanel' ? null : 'economyPanel',
      inputMode: 'default',
      activeBuildId: null,
    })),
  togglePopulationPanel: () =>
    set((s) => ({
      activePanel:
        s.activePanel === 'populationPanel' ? null : 'populationPanel',
      inputMode: 'default',
      activeBuildId: null,
    })),
  toggleProgressionPanel: () =>
    set((s) => ({
      activePanel:
        s.activePanel === 'progressionPanel' ? null : 'progressionPanel',
      inputMode: 'default',
      activeBuildId: null,
    })),
  toggleCultureWeatherPanel: () =>
    set((s) => ({
      activePanel:
        s.activePanel === 'cultureWeatherPanel' ? null : 'cultureWeatherPanel',
      inputMode: 'default',
      activeBuildId: null,
    })),
  toggleSaveAccountPanel: () =>
    set((s) => ({
      activePanel:
        s.activePanel === 'saveAccountPanel' ? null : 'saveAccountPanel',
      inputMode: 'default',
      activeBuildId: null,
    })),
  toggleCommunityPanel: () =>
    set((s) => ({
      activePanel: s.activePanel === 'communityPanel' ? null : 'communityPanel',
      inputMode: 'default',
      activeBuildId: null,
    })),
  toggleGuidePanel: () =>
    set((s) => ({
      activePanel: s.activePanel === 'guidePanel' ? null : 'guidePanel',
      inputMode: 'default',
      activeBuildId: null,
    })),
  openMainMenu: () => set({ activeModal: 'menu' }),
  closeMainMenu: () => set({ activeModal: null }),
  setDevMode: (devMode) => set({ devMode }),
  setGraphicsQuality: (graphicsQuality) => {
    const { village } = get()
    const reduced = graphicsQuality === 'low'
    set({
      graphicsQuality,
      village: village ? setReducedWeatherEffects(village, reduced) : village,
    })
  },
  setDifficulty: (difficulty) => {
    const { village } = get()
    const mapped: DisasterDifficulty =
      difficulty === 'relaxed'
        ? 'off'
        : difficulty === 'challenging'
          ? 'harsh'
          : 'normal'
    set({
      difficulty,
      village: village ? setDisasterDifficulty(village, mapped) : village,
    })
  },
  buyMerchantAction: (resourceId, quantity) => {
    const { village } = get()
    if (!village) return
    const res = buyFromLocalMerchant(village, resourceId, quantity, catalogs)
    if (!res.ok) {
      set({ actionFeedback: res.error ?? 'Không thể mua hàng.' })
      return
    }
    set({
      village: res.state,
      actionFeedback: 'Đã mua hàng từ thương nhân NPC.',
    })
  },
  sellMerchantAction: (resourceId, quantity) => {
    const { village } = get()
    if (!village) return
    const res = sellToLocalMerchant(village, resourceId, quantity, catalogs)
    if (!res.ok) {
      set({ actionFeedback: res.error ?? 'Không thể bán hàng.' })
      return
    }
    set({
      village: res.state,
      actionFeedback: 'Đã bán hàng cho thương nhân NPC.',
    })
  },
  claimLocalQuestAction: (questId) => {
    const { village } = get()
    if (!village) return
    const res = claimLocalQuestReward(village, questId)
    if (!res.ok) {
      set({ actionFeedback: res.error ?? 'Không thể nhận thưởng nhiệm vụ.' })
      return
    }
    set({ village: res.state, actionFeedback: 'Đã nhận thưởng nhiệm vụ!' })
  },
  levelUpAction: () => {
    const { village } = get()
    if (!village) return
    const res = performVillageLevelUp(village, catalogs.villageLevels, catalogs)
    if (!res.ok) {
      set({ actionFeedback: res.error ?? 'Chưa đủ điều kiện lên cấp.' })
      return
    }
    set({
      village: res.state,
      actionFeedback: `Chúc mừng! Làng đã lên Cấp ${res.state.villageLevel}.`,
    })
  },
  claimAchievementAction: (achievementId) => {
    const { village } = get()
    if (!village) return
    const res = claimAchievementReward(
      village,
      achievementId,
      achievementsCatalog,
    )
    if (!res.ok) {
      set({ actionFeedback: res.error ?? 'Không thể nhận thưởng.' })
      return
    }
    set({ village: res.state, actionFeedback: 'Đã nhận thưởng thành tựu!' })
  },
  upgradeBuildingAction: (buildingId, upgradeId) => {
    const { village } = get()
    if (!village) return
    const res = requestBuildingUpgrade(
      village,
      buildingId,
      upgradeId,
      buildingUpgradeCatalog,
      catalogs,
    )
    if (!res.ok) {
      set({ actionFeedback: res.error ?? 'Không thể nâng cấp công trình.' })
      return
    }
    set({
      village: res.state,
      actionFeedback: 'Đã khởi công nâng cấp công trình.',
    })
  },
  queueResearchAction: (technologyId) => {
    const { village } = get()
    if (!village) return
    const res = queueResearch(village, technologyId, catalogs)
    if (!res.ok) {
      set({ actionFeedback: res.error ?? 'Không thể nghiên cứu công nghệ.' })
      return
    }
    set({
      village: res.state,
      actionFeedback: 'Đã thêm công nghệ vào hàng đợi nghiên cứu.',
    })
  },
  cancelResearchAction: (technologyId) => {
    const { village } = get()
    if (!village) return
    const res = cancelResearch(village, technologyId)
    set({ village: res.state, actionFeedback: 'Đã hủy dự án nghiên cứu.' })
  },
  startFestivalAction: (festivalId) => {
    const { village } = get()
    if (!village) return
    const res = startFestival(village, festivalId, festivalsCatalog, catalogs)
    if (!res.ok) {
      set({ actionFeedback: res.error ?? 'Không thể tổ chức lễ hội.' })
      return
    }
    set({ village: res.state, actionFeedback: 'Đã bắt đầu chuẩn bị lễ hội!' })
  },
  cancelFestivalAction: () => {
    const { village } = get()
    if (!village) return
    const res = cancelFestival(village)
    set({ village: res.state, actionFeedback: 'Đã hủy lễ hội.' })
  },
  recoverEnvAction: (action) => {
    const { village } = get()
    if (!village) return
    const res = recoverEnvironmentAction(village, action, catalogs)
    if (!res.ok) {
      set({ actionFeedback: res.error ?? 'Không thể thực hiện.' })
      return
    }
    const firstEvt = res.events[0]
    set({
      village: res.state,
      actionFeedback:
        firstEvt && 'detail' in firstEvt
          ? firstEvt.detail
          : 'Đã cải thiện môi trường.',
    })
  },
  setDisasterDiffAction: (diff) => {
    const { village } = get()
    if (!village) return
    set({ village: setDisasterDifficulty(village, diff) })
  },
  toggleReducedWeatherAction: () => {
    const { village } = get()
    if (!village) return
    set({
      village: setReducedWeatherEffects(
        village,
        !village.weather.reducedEffects,
      ),
    })
  },
  setAuthUser: (authUser) => set({ authUser }),
  saveLocalAction: async (worldName, saveType = 'manual') => {
    const { village, currentWorldId, currentWorldName, saveRevision } = get()
    if (!village) return
    const name = worldName?.trim() || currentWorldName
    set({ saveStatus: 'Đang lưu...' })
    try {
      const nextRev = saveRevision + 1
      const snap = createSaveSnapshot(village, {
        worldId: currentWorldId,
        worldName: name,
        saveRevision: nextRev,
        saveType,
      })
      set({ saveRevision: nextRev })
      const write = localSaveQueue
        .catch(() => {})
        .then(() => saveLocalSnapshot(snap))
      localSaveQueue = write
      await write
      if (get().currentWorldId !== currentWorldId) return
      set({
        currentWorldName: name,
        saveStatus: `Đã lưu cục bộ (rev ${nextRev})`,
        ...(saveType === 'manual'
          ? { actionFeedback: `Đã lưu "${name}" thành công.` }
          : {}),
      })
    } catch {
      set({ saveStatus: 'Lưu thất bại (lỗi bộ nhớ trình duyệt)' })
    }
  },
  loadLocalAction: async (worldId) => {
    try {
      if (get().persistenceReady && get().currentWorldId !== worldId)
        await get().saveLocalAction(undefined, 'autosave')
      const snap = await loadLocalSnapshot(worldId)
      if (!snap) {
        set({ actionFeedback: 'Không tìm thấy bản lưu.' })
        return
      }
      const restored = restoreVillageFromSnapshot(snap, catalogs)
      if (!restored.ok) {
        set({
          actionFeedback: `Bản lưu không hợp lệ: ${restored.errors[0]?.message ?? ''}`,
        })
        return
      }
      pathCache.clear()
      set({
        village: restored.state,
        world: restored.state.world,
        currentWorldId: restored.snapshot.metadata.worldId,
        currentWorldName: restored.snapshot.metadata.worldName,
        saveRevision: restored.snapshot.metadata.saveRevision,
        saveStatus: `Đã tải rev ${restored.snapshot.metadata.saveRevision}`,
        actionFeedback: `Đã tải làng "${restored.snapshot.metadata.worldName}".`,
      })
    } catch {
      set({ actionFeedback: 'Lỗi khi tải bản lưu từ IndexedDB.' })
    }
  },
  exportSaveJson: () => {
    const { village, currentWorldId, currentWorldName, saveRevision } = get()
    if (!village) return null
    const snap = createSaveSnapshot(village, {
      worldId: currentWorldId,
      worldName: currentWorldName,
      saveRevision: saveRevision + 1,
      saveType: 'manual',
    })
    return JSON.stringify(snap)
  },
  importSaveJson: (jsonText) => {
    try {
      const parsed: unknown = JSON.parse(jsonText)
      const restored = restoreVillageFromSnapshot(parsed, catalogs)
      if (!restored.ok) {
        set({
          actionFeedback: `Import thất bại: ${restored.errors[0]?.message ?? ''}`,
        })
        return
      }
      pathCache.clear()
      set({
        village: restored.state,
        world: restored.state.world,
        currentWorldId: restored.snapshot.metadata.worldId,
        currentWorldName: restored.snapshot.metadata.worldName,
        saveRevision: restored.snapshot.metadata.saveRevision,
        saveStatus: 'Đã nhập bản lưu JSON',
        actionFeedback: `Đã nhập làng "${restored.snapshot.metadata.worldName}".`,
      })
    } catch {
      set({ actionFeedback: 'JSON bản lưu không hợp lệ.' })
    }
  },
  setFarmCropAction: (farmId, cropId) => {
    const { village } = get()
    if (!village) return
    set({ village: setFarmCrop(village, farmId, cropId) })
  },
  setFarmAutoReplantAction: (farmId, enabled) => {
    const { village } = get()
    if (!village) return
    set({ village: setFarmAutoReplant(village, farmId, enabled) })
  },
  setFarmPausedAction: (farmId, paused) => {
    const { village } = get()
    if (!village) return
    set({ village: setFarmPaused(village, farmId, paused) })
  },
  setFarmDesiredWorkersAction: (farmId, desired) => {
    const { village } = get()
    if (!village) return
    const next = setFarmDesiredWorkers(village, farmId, desired)
    set({
      village: next,
      actionFeedback: `Đã đặt chỉ tiêu nhân công ruộng: ${desired}.`,
    })
  },
  setFarmPriorityAction: (farmId, priority) => {
    const { village } = get()
    if (!village) return
    set({ village: setFarmPriority(village, farmId, priority) })
  },
  fertilizeFarmAction: (farmId) => {
    const { village } = get()
    if (!village) return
    const res = fertilizeFarm(village, farmId, catalogs.resources)
    set({
      village: res.state,
      actionFeedback: res.ok
        ? 'Đã yêu cầu nông dân bón phân cho ruộng.'
        : 'Không thể yêu cầu bón phân.',
    })
  },
  setProductionOrderAction: (buildingId, recipeId, mode, targetQuantity) => {
    const { village } = get()
    if (!village) return
    const res = setProductionOrder(
      village,
      buildingId,
      recipeId,
      mode,
      targetQuantity,
      catalogs.recipes,
    )
    if (!res.ok) {
      set({ actionFeedback: res.error ?? 'Không thể đặt lệnh sản xuất.' })
      return
    }
    set({ village: res.state, actionFeedback: 'Đã cập nhật lệnh sản xuất.' })
  },
  setProductionPausedAction: (prodId, paused) => {
    const { village } = get()
    if (!village) return
    set({ village: setProductionPaused(village, prodId, paused) })
  },
  setProductionDesiredWorkersAction: (prodId, desired) => {
    const { village } = get()
    if (!village) return
    set({
      village: setProductionDesiredWorkers(village, prodId, desired),
      actionFeedback: `Đã đặt chỉ tiêu thợ xưởng: ${desired}.`,
    })
  },
  setProductionPriorityAction: (prodId, priority) => {
    const { village } = get()
    if (!village) return
    set({ village: setProductionPriority(village, prodId, priority) })
  },
  contextCommandSelectedVillager: (tile) => {
    const { village, selection, directMoveSelectedVillager } = get()
    if (!village || selection?.kind !== 'villager') return
    const villagerId = selection.villagerId
    const villager = village.villagers[villagerId]
    if (!villager) return

    // 1. Building target -> assign villager to its active construction/farm/animal/pond/production job!
    const building = getBuildingAtTile(village, tile.x, tile.y)
    if (building) {
      const jobs = getJobsByWorkplace(village, building.id).filter(
        (j) => j.status === 'PENDING' || j.status === 'ACTIVE',
      )
      if (jobs.length > 0) {
        const res = assignVillagerToJob(
          village,
          villagerId,
          jobs[0].id,
          catalogs,
          jobDefinitions,
          true,
          lifeStages,
          navigationConfig,
          villagerTraits,
          jobSchedulerConfig,
          buildingAccessOffsets,
          pathCache,
        )
        if (res.ok) {
          set({
            village: res.state,
            actionFeedback: `Đã giao ${villager.fullName} làm việc: ${jobs[0].title}.`,
          })
        } else {
          set({
            actionFeedback: formatJobError(res.error.code),
          })
        }
        return
      }
      // No active job on this building -> inform player clearly!
      const bName =
        catalogs.buildings.find((b) => b.id === building.definitionId)?.name ??
        building.definitionId
      set({
        actionFeedback: `${bName} hiện không có việc đang chờ nhân công.`,
      })
      return
    }

    // 2. Natural object / deposit target -> create gather job & assign villager!
    const worldTile = tileAt(village.world, tile.x, tile.y)
    if (worldTile?.naturalObjectId) {
      const gRes = requestGatherNaturalObject(
        village,
        worldTile.naturalObjectId,
        catalogs.resources,
      )
      if (gRes.ok) {
        const aRes = assignVillagerToJob(
          gRes.state,
          villagerId,
          gRes.job.id,
          catalogs,
          jobDefinitions,
          true,
          lifeStages,
          navigationConfig,
          villagerTraits,
          jobSchedulerConfig,
          buildingAccessOffsets,
          pathCache,
        )
        if (aRes.ok) {
          set({
            village: aRes.state,
            actionFeedback: `Đã giao ${villager.fullName}: ${gRes.job.title}.`,
          })
          return
        }
      }
    }
    if (worldTile?.depositId) {
      const dRes = requestGatherDeposit(
        village,
        worldTile.depositId,
        catalogs.resources,
      )
      if (dRes.ok) {
        const aRes = assignVillagerToJob(
          dRes.state,
          villagerId,
          dRes.job.id,
          catalogs,
          jobDefinitions,
          true,
          lifeStages,
          navigationConfig,
          villagerTraits,
          jobSchedulerConfig,
          buildingAccessOffsets,
          pathCache,
        )
        if (aRes.ok) {
          set({
            village: aRes.state,
            actionFeedback: `Đã giao ${villager.fullName}: ${dRes.job.title}.`,
          })
          return
        }
      }
    }

    // 3. Walkable terrain -> move selected villager directly!
    directMoveSelectedVillager(tile)
  },
  terraformTileAction: (action, tile) => {
    const { village } = get()
    if (!village) return
    const res = requestTerraform(village, action, tile)
    if (!res.ok) {
      set({ actionFeedback: res.error })
      return
    }
    set({
      village: res.state,
      world: res.state.world,
      actionFeedback:
        res.order.status === 'COMPLETED'
          ? 'Đã đổi đất miễn phí.'
          : `Đã tạo lệnh cải tạo đất tại (${tile.x}, ${tile.y}).`,
    })
  },
  stockPondAction: (pondId, count) => {
    const { village } = get()
    if (!village) return
    const res = stockPondFish(village, pondId, count, 2, catalogs.resources)
    if (!res.ok) {
      set({ actionFeedback: res.error ?? 'Không thể thả cá.' })
      return
    }
    set({ village: res.state, actionFeedback: `Đã thả ${count} cá giống.` })
  },
  acquireAnimalAction: (enclosureId, count) => {
    const { village } = get()
    if (!village) return
    const res = acquireAnimals(
      village,
      enclosureId,
      count,
      5,
      catalogs.resources,
    )
    if (!res.ok) {
      set({ actionFeedback: res.error ?? 'Không thể mua vật nuôi.' })
      return
    }
    set({
      village: res.state,
      actionFeedback: `Đã mua thêm ${count} vật nuôi.`,
    })
  },
  acceptImmigrationAction: (candidateId) => {
    const { village } = get()
    if (!village) return
    const res = acceptImmigrationCandidate(
      village,
      candidateId,
      catalogs,
      villagerDataBundle,
    )
    if (!res.ok) {
      set({ actionFeedback: res.error })
      return
    }
    set({
      village: res.state,
      actionFeedback: `Đã đón dân nhập cư mới vào làng!`,
    })
  },
  rejectImmigrationAction: (candidateId) => {
    const { village } = get()
    if (!village) return
    const res = rejectImmigrationCandidate(village, candidateId)
    set({ village: res.state, actionFeedback: 'Đã từ chối đơn nhập cư.' })
  },
  setPopulationPolicyAction: (patch) => {
    const { village } = get()
    if (!village) return
    set({ village: setPopulationPolicy(village, patch) })
  },
  updateStoragePriority: (buildingId, priority) => {
    const { village } = get()
    if (!village) return
    set({ village: setStoragePriority(village, buildingId, priority) })
  },
  gatherNaturalObject: (objectId) => {
    const { village } = get()
    if (!village) return
    const res = requestGatherNaturalObject(
      village,
      objectId,
      catalogs.resources,
    )
    if (!res.ok) {
      set({ actionFeedback: res.error })
      return
    }
    set({
      village: res.state,
      actionFeedback: `Đã tạo lệnh khai thác: ${res.job.title}.`,
    })
  },
  gatherDeposit: (depositId) => {
    const { village } = get()
    if (!village) return
    const res = requestGatherDeposit(village, depositId, catalogs.resources)
    if (!res.ok) {
      set({ actionFeedback: res.error })
      return
    }
    set({
      village: res.state,
      actionFeedback: `Đã tạo lệnh khai thác: ${res.job.title}.`,
    })
  },
  setHoveredTile: (hoveredTile) => set({ hoveredTile }),
  setHoveredVillager: (hoveredVillagerId) => set({ hoveredVillagerId }),
  selectTile: (tile) =>
    set({
      selection: tile ? { kind: 'tile', tile } : null,
      demolishConfirmId: null,
      actionFeedback: '',
    }),
  selectBuilding: (instanceId) =>
    set({
      selection: { kind: 'building', instanceId },
      demolishConfirmId: null,
      actionFeedback: '',
    }),
  selectVillager: (villagerId) =>
    set({
      selection: { kind: 'villager', villagerId },
      demolishConfirmId: null,
      actionFeedback: '',
    }),
  startMoveTarget: (villagerId) =>
    set({
      inputMode: 'move_target',
      moveTargetVillagerId: villagerId,
      selection: { kind: 'villager', villagerId },
      activeBuildId: null,
      demolishConfirmId: null,
      actionFeedback:
        'Chế độ di chuyển (Dev): nhấp chuột trái vào ô, công trình hoặc vật thể đích. Nhấn Esc hoặc chuột phải để hủy.',
    }),
  issueMoveTargetAtTile: (tile) => {
    const { village, moveTargetVillagerId } = get()
    if (!village || !moveTargetVillagerId) return
    const villager = village.villagers[moveTargetVillagerId]
    if (!villager) {
      set({ inputMode: 'default', moveTargetVillagerId: null })
      return
    }
    // Cleanly unassign active job before dev Move To so assignment state is never corrupted.
    let baseVillage = village
    if (villager.currentAssignmentId) {
      const un = unassignVillagerFromJob(
        baseVillage,
        moveTargetVillagerId,
        'Interrupted by Dev Move To',
      )
      if (un.ok) baseVillage = un.state
    }
    const startMs = performance.now()
    const building = getBuildingAtTile(baseVillage, tile.x, tile.y)
    const worldTile = tileAt(baseVillage.world, tile.x, tile.y)
    const natObj = worldTile?.naturalObjectId
      ? baseVillage.world.objects[worldTile.naturalObjectId]
      : undefined

    const action = building
      ? requestMoveToBuilding(
          baseVillage,
          moveTargetVillagerId,
          building.id,
          catalogs,
          'NORMAL',
          navigationConfig,
          villagerTraits,
          buildingAccessOffsets,
          pathCache,
        )
      : natObj && natObj.blocking
        ? requestMoveToNaturalObject(
            baseVillage,
            moveTargetVillagerId,
            natObj.id,
            catalogs,
            'NORMAL',
            navigationConfig,
            villagerTraits,
            pathCache,
          )
        : requestMoveToTile(
            baseVillage,
            moveTargetVillagerId,
            tile,
            catalogs,
            'NORMAL',
            navigationConfig,
            villagerTraits,
            pathCache,
          )
    const durationMs = performance.now() - startMs

    const pr = action.result.pathResult
    const nextStats: PathfindingStats | null = pr
      ? {
          pathLength: pr.pathLength,
          totalCost: pr.totalCost,
          visitedNodes: pr.visitedNodes,
          durationMs,
          navigationRevision: pr.navigationRevision,
          repathCount:
            action.state.villagers[moveTargetVillagerId]?.movement
              .repathAttempts ?? 0,
          queuedRequests: action.state.pathQueue.length,
        }
      : get().lastPathStats

    if (!action.result.ok) {
      set({
        village: action.state,
        lastPathStats: nextStats,
        actionFeedback: `Không tìm được đường: ${action.result.failureReason ?? pr?.status ?? 'Lỗi không xác định'}`,
      })
      return
    }

    set({
      village: action.state,
      inputMode: 'default',
      moveTargetVillagerId: null,
      lastPathStats: nextStats,
      actionFeedback:
        action.result.status === 'ARRIVED'
          ? `${villager.fullName} đã ở vị trí đích.`
          : `Đã lệnh ${villager.fullName} di chuyển (${pr?.pathLength ?? 0} ô).`,
    })
  },
  cancelVillagerMovement: (villagerId) => {
    const { village } = get()
    if (!village) return
    const action = cancelMovement(village, villagerId, 'Cancelled via Dev UI')
    set({
      village: action.state,
      inputMode:
        get().moveTargetVillagerId === villagerId ? 'default' : get().inputMode,
      moveTargetVillagerId:
        get().moveTargetVillagerId === villagerId
          ? null
          : get().moveTargetVillagerId,
      actionFeedback: 'Đã hủy lệnh di chuyển.',
    })
  },
  toggleDebugNavGrid: () => set((s) => ({ debugNavGrid: !s.debugNavGrid })),
  toggleDebugPaths: () => set((s) => ({ debugPaths: !s.debugPaths })),
  toggleDebugAccessPoints: () =>
    set((s) => ({ debugAccessPoints: !s.debugAccessPoints })),
  changeOccupation: (villagerId, occupationId) => {
    const { village } = get()
    if (!village) return
    const result = changeVillagerOccupation(
      village,
      villagerId,
      occupationId,
      catalogs,
      lifeStages,
    )
    if (!result.ok) {
      set({ actionFeedback: formatVillagerError(result.error) })
      return
    }
    set({ village: result.state, actionFeedback: '' })
  },
  assignHome: (villagerId, buildingId) => {
    const { village } = get()
    if (!village) return
    const result =
      buildingId === null
        ? unassignVillagerHome(village, villagerId)
        : assignVillagerHome(village, villagerId, buildingId, catalogs)
    if (!result.ok) {
      set({ actionFeedback: formatVillagerError(result.error) })
      return
    }
    set({ village: result.state, actionFeedback: '' })
  },
  clearSelection: () =>
    set({
      selection: resetSelection(),
      demolishConfirmId: null,
      actionFeedback: '',
    }),
  setInputMode: (next) =>
    set((s) => {
      const result = transitionInputMode(s.inputMode, next)
      return {
        inputMode: result.mode,
        activeBuildId: result.mode === 'build' ? s.activeBuildId : null,
        demolishConfirmId:
          result.mode === 'demolish' ? s.demolishConfirmId : null,
        selection: result.clearSelection ? resetSelection() : s.selection,
        actionFeedback: '',
      }
    }),
  startBuild: (definitionId) =>
    set({
      inputMode: 'build',
      activeBuildId: definitionId,
      previewRotation: 0,
      selection: resetSelection(),
      demolishConfirmId: null,
      actionFeedback: '',
      activePanel: null,
    }),
  rotatePreview: () =>
    set((s) => ({ previewRotation: nextRotation(s.previewRotation) })),
  cancelAction: () =>
    set((s) => {
      if (
        s.inputMode === 'build' ||
        s.inputMode === 'demolish' ||
        s.inputMode === 'move_target' ||
        s.inputMode === 'terraform'
      ) {
        return {
          inputMode: 'default',
          activeBuildId: null,
          demolishConfirmId: null,
          moveTargetVillagerId: null,
          actionFeedback: '',
        }
      }
      return {
        selection: resetSelection(),
        demolishConfirmId: null,
        moveTargetVillagerId: null,
        actionFeedback: '',
      }
    }),
  toggleDemolishMode: () =>
    set((s) => {
      if (s.inputMode === 'demolish') {
        return {
          inputMode: 'default',
          demolishConfirmId: null,
          actionFeedback: '',
        }
      }
      return {
        inputMode: 'demolish',
        activeBuildId: null,
        selection: resetSelection(),
        demolishConfirmId: null,
        actionFeedback: 'Chọn công trình hoàn chỉnh trên bản đồ để phá dỡ.',
      }
    }),
  requestDemolish: (instanceId) =>
    set({
      demolishConfirmId: instanceId,
      actionFeedback: '',
    }),
  confirmDemolish: () => {
    const { village, demolishConfirmId, selection } = get()
    if (!village || !demolishConfirmId) return
    const result = demolishBuilding(
      village,
      { instanceId: demolishConfirmId },
      catalogs,
    )
    if (!result.ok) {
      set({ actionFeedback: formatDemolitionError(result.error) })
      return
    }
    const clearedSelection =
      selection?.kind === 'building' &&
      selection.instanceId === demolishConfirmId
        ? null
        : selection
    set({
      village: result.state,
      world: result.state.world,
      selection: clearedSelection,
      demolishConfirmId: null,
      actionFeedback: 'Đã phá dỡ công trình.',
    })
  },
  placeActiveBuilding: (x, y) => {
    const { village, activeBuildId, previewRotation } = get()
    if (!village || !activeBuildId) return
    const result = placeBuilding(
      village,
      { definitionId: activeBuildId, x, y, rotation: previewRotation },
      catalogs,
      constructionConfig,
    )
    if (!result.ok) {
      set({ actionFeedback: formatPlacementErrors(result.errors) })
      return
    }
    set({
      village: result.state,
      world: result.state.world,
      actionFeedback:
        'Đã tạo công trường. Dân làng sẽ tự động nhận việc và đến thi công.',
    })
  },
  assignVillagerManual: (villagerId, jobId) => {
    const { village } = get()
    if (!village) return
    const result = assignVillagerToJob(
      village,
      villagerId,
      jobId,
      catalogs,
      jobDefinitions,
      true,
      lifeStages,
      navigationConfig,
      villagerTraits,
      jobSchedulerConfig,
      buildingAccessOffsets,
      pathCache,
    )
    if (!result.ok) {
      set({ actionFeedback: formatJobError(result.error.code) })
      return
    }
    set({ village: result.state, actionFeedback: 'Đã phân công dân làng.' })
  },
  unassignVillagerManual: (villagerId) => {
    const { village } = get()
    if (!village) return
    const result = unassignVillagerFromJob(
      village,
      villagerId,
      'Unassigned manually',
    )
    if (!result.ok) {
      set({ actionFeedback: formatJobError(result.error.code) })
      return
    }
    set({ village: result.state, actionFeedback: 'Đã gỡ phân công dân làng.' })
  },
  setVillagerAutoAssign: (villagerId, enabled) => {
    const { village } = get()
    if (!village) return
    const result = setAutomaticAssignment(village, villagerId, enabled)
    if (!result.ok) {
      set({ actionFeedback: formatJobError(result.error.code) })
      return
    }
    set({ village: result.state, actionFeedback: '' })
  },
  setVillagerCategoryPriority: (villagerId, category, priority) => {
    const { village } = get()
    if (!village) return
    const result = setWorkerPreference(village, villagerId, {
      categoryPriorities: { [category]: priority },
    })
    if (!result.ok) {
      set({ actionFeedback: formatJobError(result.error.code) })
      return
    }
    set({ village: result.state, actionFeedback: '' })
  },
  changeJobPriority: (jobId, priority) => {
    const { village } = get()
    if (!village) return
    const result = setJobPriority(village, jobId, priority)
    if (!result.ok) {
      set({ actionFeedback: formatJobError(result.error.code) })
      return
    }
    set({ village: result.state, actionFeedback: '' })
  },
  changeJobWorkerLimit: (jobId, limit) => {
    const { village } = get()
    if (!village) return
    const result = setJobWorkerLimit(village, jobId, limit)
    if (!result.ok) {
      set({ actionFeedback: formatJobError(result.error.code) })
      return
    }
    set({ village: result.state, actionFeedback: '' })
  },
  setSitePriority: (siteId, priority) => {
    const { village } = get()
    if (!village) return
    const result = setConstructionPriority(village, siteId, priority)
    if (!result.ok) {
      set({ actionFeedback: formatConstructionError(result.error.code) })
      return
    }
    set({ village: result.state, actionFeedback: '' })
  },
  pauseSite: (siteId) => {
    const { village } = get()
    if (!village) return
    const result = pauseConstruction(village, siteId)
    if (!result.ok) {
      set({ actionFeedback: formatConstructionError(result.error.code) })
      return
    }
    set({ village: result.state, actionFeedback: '' })
  },
  resumeSite: (siteId) => {
    const { village } = get()
    if (!village) return
    const result = resumeConstruction(village, siteId)
    if (!result.ok) {
      set({ actionFeedback: formatConstructionError(result.error.code) })
      return
    }
    set({ village: result.state, actionFeedback: '' })
  },
  cancelSite: (siteId) => {
    const { village, selection } = get()
    if (!village) return
    const site = village.constructionSites[siteId]
    const result = cancelConstruction(village, siteId, constructionConfig)
    if (!result.ok) {
      set({ actionFeedback: formatConstructionError(result.error.code) })
      return
    }
    const clearedSelection =
      site &&
      selection?.kind === 'building' &&
      selection.instanceId === site.buildingId
        ? null
        : selection
    set({
      village: result.state,
      world: result.state.world,
      selection: clearedSelection,
      actionFeedback:
        'Đã hủy công trường và hoàn trả nguyên liệu chưa sử dụng.',
    })
  },
  setSpeed: () => {
    // Fixed Game Time policy: simulation speed is locked to 1x in gameplay
    const { village } = get()
    if (!village) return
    if (village.gameSpeed !== 1) {
      set({ village: setGameSpeed(village, 1, constructionConfig) })
    }
  },
  togglePause: () => {
    const { village } = get()
    if (!village) return
    set({ village: setGamePaused(village, !village.paused) })
  },
  stepSimulation: (deltaMs, accumulatorMs) => {
    const { village } = get()
    if (!village || !get().persistenceReady) return 0
    const result = advanceSimulationTime(
      village,
      deltaMs,
      accumulatorMs,
      gameConfig,
      catalogs,
      constructionConfig,
      navigationConfig,
      villagerTraits,
      buildingAccessOffsets,
      pathCache,
      {
        jobDefs: jobDefinitions,
        schedulerConfig: jobSchedulerConfig,
        lifeStages,
        skillConfig: skillProgressionConfig,
        gatheringOutputHandler: gatheringToLogisticsHandler,
        enablePhysicalLogistics: true,
        enableVillageLife: true,
        crops: catalogs.crops,
        animals: catalogs.animals,
        recipes: catalogs.recipes,
        villagerData: villagerDataBundle,
        technologies: catalogs.technologies,
        technologyModifiers: technologyModifiersCatalog,
        buildingUpgrades: buildingUpgradeCatalog,
        achievements: achievementsCatalog,
        powerSpecs: buildingPowerCatalog,
        festivals: festivalsCatalog,
        regions: regionsCatalog,
      },
    )
    if (result.ticksExecuted > 0) {
      let nextState = result.state
      if (!nextState.paused) {
        const spawnCenterX =
          nextState.world.spawn.x + Math.floor(nextState.world.spawn.width / 2)
        const spawnCenterY =
          nextState.world.spawn.y + Math.floor(nextState.world.spawn.height / 2)
        for (const v of Object.values(nextState.villagers)) {
          if (
            v.state !== 'IDLE' ||
            v.currentJobId ||
            v.currentTaskId ||
            (v.movement.status !== 'IDLE' && v.movement.status !== 'ARRIVED')
          ) {
            continue
          }
          let idHash = 0
          for (let i = 0; i < v.id.length; i++) {
            idHash = (idHash * 31 + v.id.charCodeAt(i)) >>> 0
          }
          const period = 12 + (idHash % 14)
          if ((nextState.clock.tick + idHash) % period !== 0) continue

          // Keep idle strolls naturally around the village center (2-4 tiles per stroll)
          const seedVal =
            (nextState.clock.tick * 1103515245 + idHash * 12345) >>> 0
          const distFromSpawn = Math.hypot(
            v.position.x - spawnCenterX,
            v.position.y - spawnCenterY,
          )
          const anchorX = distFromSpawn > 10 ? spawnCenterX : v.position.x
          const anchorY = distFromSpawn > 10 ? spawnCenterY : v.position.y

          for (let attempt = 0; attempt < 6; attempt++) {
            const h = (seedVal + attempt * 2654435761) >>> 0
            const dx = (h % 9) - 4
            const dy = ((h >>> 4) % 9) - 4
            if (Math.abs(dx) + Math.abs(dy) < 2) continue
            const tx = anchorX + dx
            const ty = anchorY + dy
            const tile = tileAt(nextState.world, tx, ty)
            if (
              !tile ||
              tile.waterBody ||
              tile.buildingId ||
              tile.naturalObjectId
            ) {
              continue
            }
            const moved = requestMoveToTile(
              nextState,
              v.id,
              { x: tx, y: ty },
              catalogs,
              'LOW',
              navigationConfig,
              villagerTraits,
              pathCache,
            )
            if (moved.result.ok) {
              nextState = moved.state
              break
            }
          }
        }
      }
      const rewards = [
        'wood',
        'stone',
        'bamboo',
        'vegetables',
        'fish',
        'rice',
        'cooked_meal',
      ].flatMap((id) => {
        const amount =
          (nextState.resources[id] ?? 0) - (village.resources[id] ?? 0)
        return amount > 0
          ? [
              {
                id:
                  nextState.clock.tick * 100 +
                  catalogs.resources.findIndex((r) => r.id === id),
                message: `+${amount} ${catalogs.resources.find((r) => r.id === id)?.name ?? id} · Đã nhập kho`,
              },
            ]
          : []
      })
      const exp =
        nextState.progression.experience.lifetime -
        village.progression.experience.lifetime
      if (exp > 0)
        rewards.push({
          id: nextState.clock.tick * 100 + 99,
          message: `+${exp} EXP`,
        })
      set({
        village: nextState,
        world: nextState.world,
        ...(rewards.length
          ? { notifications: [...get().notifications, ...rewards].slice(-3) }
          : {}),
      })
    }
    return result.accumulatorMs
  },
  setCameraState: (zoom, cameraViewport) => set({ zoom, cameraViewport }),
  setCameraSpeed: (cameraSpeed) => set({ cameraSpeed }),
  setEdgeScrollEnabled: (edgeScrollEnabled) => set({ edgeScrollEnabled }),
  registerCameraActions: (cameraActions) => set({ cameraActions }),
  generate: (seed, size, regionId, villageName) => {
    const generated = generate(seed, size, regionId)
    if (!generated.village) {
      set(generated)
      return
    }
    set(
      villageName?.trim()
        ? {
            ...generated,
            currentWorldId: crypto.randomUUID(),
            saveRevision: 0,
            currentWorldName: villageName.trim(),
          }
        : {
            ...generated,
            currentWorldId: crypto.randomUUID(),
            saveRevision: 0,
          },
    )
  },
}))
