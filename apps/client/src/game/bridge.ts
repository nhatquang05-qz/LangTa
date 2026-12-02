import { create } from 'zustand'
import {
  catalogs,
  constructionConfig,
  gameConfig,
  lifeStages,
  startingScenario,
  villagerDataBundle,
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
  SelectionTarget,
  VillagerId,
  VillageState,
  WorldPosition,
} from '@langta/shared'
import {
  advanceSimulationTime,
  assignConstructionWorkers,
  assignVillagerHome,
  autoAssignConstructionWorkforce,
  cancelConstruction,
  changeVillagerOccupation,
  createVillageState,
  demolishBuilding,
  generateWorld,
  nextRotation,
  pauseConstruction,
  placeBuilding,
  resumeConstruction,
  setConstructionPriority,
  setGamePaused,
  setGameSpeed,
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
  formatPlacementErrors,
  formatVillagerError,
} from './placementMessages.ts'

export const testSizes = [32, 48, 64]
export const defaultSize = startingScenario.world.width
export const defaultSeed = 'song-hong'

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
  setHoveredTile: (tile: TilePosition | null) => void
  setHoveredVillager: (villagerId: VillagerId | null) => void
  selectTile: (tile: TilePosition | null) => void
  selectBuilding: (instanceId: BuildingInstanceId) => void
  selectVillager: (villagerId: VillagerId) => void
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
  assignSiteWorkers: (siteId: ConstructionSiteId, workers: number) => void
  autoAssignSiteWorkers: () => void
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
  actionFeedback: '',
  ...generate(defaultSeed, defaultSize),
  ready: false,
  gridVisible: false,
  spawnVisible: true,
  objectsVisible: true,
  minimapVisible: true,
  buildMenuOpen: false,
  villagerPanelOpen: false,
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
      if (s.inputMode === 'build' || s.inputMode === 'demolish') {
        return {
          inputMode: 'default',
          activeBuildId: null,
          demolishConfirmId: null,
          actionFeedback: '',
        }
      }
      return {
        selection: resetSelection(),
        demolishConfirmId: null,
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
        'Đã tạo công trường. Phân bổ nhân công để bắt đầu xây dựng.',
    })
  },
  assignSiteWorkers: (siteId, workers) => {
    const { village } = get()
    if (!village) return
    const result = assignConstructionWorkers(village, siteId, workers)
    if (!result.ok) {
      set({ actionFeedback: formatConstructionError(result.error.code) })
      return
    }
    set({ village: result.state, actionFeedback: '' })
  },
  autoAssignSiteWorkers: () => {
    const { village } = get()
    if (!village) return
    const result = autoAssignConstructionWorkforce(village)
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
