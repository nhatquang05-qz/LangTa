import { create } from 'zustand'
import {
  buildingAccessOffsets,
  catalogs,
  constructionConfig,
  gameConfig,
  jobDefinitions,
  jobSchedulerConfig,
  lifeStages,
  navigationConfig,
  skillProgressionConfig,
  startingScenario,
  villagerDataBundle,
  villagerTraits,
  worldGenerationConfig,
} from '@langta/game-data'
import type {
  BuildingId,
  BuildingInstanceId,
  BuildingRotation,
  CameraViewportRect,
  ConstructionPriority,
  ConstructionSiteId,
  InputMode,
  JobCategory,
  JobId,
  JobPriority,
  PathfindingStats,
  PopulationPolicy,
  ProductionMode,
  SelectionTarget,
  TerraformAction,
  VillagerId,
  VillageState,
  WorldPosition,
} from '@langta/shared'
import {
  acceptImmigrationCandidate,
  acquireAnimals,
  advanceSimulationTime,
  assignVillagerHome,
  assignVillagerToJob,
  cancelConstruction,
  cancelMovement,
  changeVillagerOccupation,
  createVillageState,
  demolishBuilding,
  gatheringToLogisticsHandler,
  generateWorld,
  getBuildingAtTile,
  nextRotation,
  PathCache,
  pauseConstruction,
  placeBuilding,
  rejectImmigrationCandidate,
  requestGatherDeposit,
  requestGatherNaturalObject,
  requestMoveToBuilding,
  requestMoveToNaturalObject,
  requestMoveToTile,
  requestTerraform,
  resumeConstruction,
  setAutomaticAssignment,
  setConstructionPriority,
  setFarmAutoReplant,
  setFarmCrop,
  setFarmPaused,
  setGamePaused,
  setGameSpeed,
  setJobPriority,
  setJobWorkerLimit,
  setPopulationPolicy,
  setProductionOrder,
  setProductionPaused,
  setStoragePriority,
  setWorkerPreference,
  stockPondFish,
  tileAt,
  unassignVillagerFromJob,
  unassignVillagerHome,
  type TilePosition,
  type WorldState,
  type WorldStatistics,
} from '@langta/simulation'
import { DEFAULT_CAMERA_CONFIG } from './cameraConfig.ts'
import { resetSelection, transitionInputMode } from './inputState.ts'
import {
  formatConstructionError,
  formatDemolitionError,
  formatJobError,
  formatPlacementErrors,
  formatVillagerError,
} from './placementMessages.ts'

export const testSizes = [32, 48, 64]
export const defaultSize = startingScenario.world.width
export const defaultSeed = 'song-hong'

const pathCache = new PathCache(navigationConfig.maxPathCacheEntries)

export interface CameraActions {
  zoomIn: () => void
  zoomOut: () => void
  resetZoom: () => void
  resetCamera: () => void
  focusStartingArea: () => void
  focusWorldPoint: (point: WorldPosition) => void
}

interface ViewState {
  ready: boolean
  gridVisible: boolean
  spawnVisible: boolean
  objectsVisible: boolean
  minimapVisible: boolean
  buildMenuOpen: boolean
  villagerPanelOpen: boolean
  jobPanelOpen: boolean
  inventoryPanelOpen: boolean
  economyPanelOpen: boolean
  populationPanelOpen: boolean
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
  updateStoragePriority: (
    buildingId: BuildingInstanceId,
    priority: number,
  ) => void
  gatherNaturalObject: (objectId: string) => void
  gatherDeposit: (depositId: string) => void
  setFarmCropAction: (farmId: string, cropId: string) => void
  setFarmAutoReplantAction: (farmId: string, enabled: boolean) => void
  setFarmPausedAction: (farmId: string, paused: boolean) => void
  setProductionOrderAction: (
    prodId: string,
    recipeId: string,
    mode: ProductionMode,
    targetQuantity: number,
  ) => void
  setProductionPausedAction: (prodId: string, paused: boolean) => void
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
  generate: (seed: string, size: number) => void
}

function generate(seed: string, size: number) {
  pathCache.clear()
  const start = performance.now()
  const result = generateWorld(seed, {
    catalogs,
    scenario: startingScenario,
    config: { ...worldGenerationConfig, width: size, height: size },
  })
  const durationMs = performance.now() - start
  if (!result.ok) {
    return { durationMs, error: result.errors.join(' · ') }
  }
  const village = createVillageState(
    result.world,
    catalogs,
    startingScenario,
    villagerDataBundle,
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
  spawnVisible: true,
  objectsVisible: true,
  minimapVisible: true,
  buildMenuOpen: false,
  villagerPanelOpen: false,
  jobPanelOpen: false,
  inventoryPanelOpen: false,
  economyPanelOpen: false,
  populationPanelOpen: false,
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
    set((s) => {
      const nextOpen = !s.buildMenuOpen
      if (!nextOpen && s.inputMode === 'build') {
        return {
          buildMenuOpen: false,
          inputMode: 'default',
          activeBuildId: null,
          actionFeedback: '',
        }
      }
      return { buildMenuOpen: nextOpen }
    }),
  toggleVillagerPanel: () =>
    set((s) => ({ villagerPanelOpen: !s.villagerPanelOpen })),
  toggleJobPanel: () => set((s) => ({ jobPanelOpen: !s.jobPanelOpen })),
  toggleInventoryPanel: () =>
    set((s) => ({ inventoryPanelOpen: !s.inventoryPanelOpen })),
  toggleEconomyPanel: () =>
    set((s) => ({ economyPanelOpen: !s.economyPanelOpen })),
  togglePopulationPanel: () =>
    set((s) => ({ populationPanelOpen: !s.populationPanelOpen })),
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
      actionFeedback: `Đã tạo lệnh cải tạo đất tại (${tile.x}, ${tile.y}).`,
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
      buildMenuOpen: true,
    }),
  rotatePreview: () =>
    set((s) => ({ previewRotation: nextRotation(s.previewRotation) })),
  cancelAction: () =>
    set((s) => {
      if (
        s.inputMode === 'build' ||
        s.inputMode === 'demolish' ||
        s.inputMode === 'move_target'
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
  setSpeed: (speed) => {
    const { village } = get()
    if (!village) return
    set({ village: setGameSpeed(village, speed, constructionConfig) })
  },
  togglePause: () => {
    const { village } = get()
    if (!village) return
    set({ village: setGamePaused(village, !village.paused) })
  },
  stepSimulation: (deltaMs, accumulatorMs) => {
    const { village } = get()
    if (!village) return 0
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
      },
    )
    if (result.ticksExecuted > 0) {
      set({ village: result.state, world: result.state.world })
    }
    return result.accumulatorMs
  },
  setCameraState: (zoom, cameraViewport) => set({ zoom, cameraViewport }),
  setCameraSpeed: (cameraSpeed) => set({ cameraSpeed }),
  setEdgeScrollEnabled: (edgeScrollEnabled) => set({ edgeScrollEnabled }),
  registerCameraActions: (cameraActions) => set({ cameraActions }),
  generate: (seed, size) => set(generate(seed, size)),
}))
