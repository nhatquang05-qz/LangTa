import { create } from 'zustand'
import {
  catalogs,
  startingScenario,
  worldGenerationConfig,
} from '@langta/game-data'
import type {
  BuildingId,
  BuildingInstanceId,
  BuildingRotation,
  CameraViewportRect,
  InputMode,
  SelectionTarget,
  VillageState,
  WorldPosition,
} from '@langta/shared'
import {
  createVillageState,
  demolishBuilding,
  generateWorld,
  nextRotation,
  placeBuilding,
  type TilePosition,
  type WorldState,
  type WorldStatistics,
} from '@langta/simulation'
import { DEFAULT_CAMERA_CONFIG } from './cameraConfig.ts'
import { resetSelection, transitionInputMode } from './inputState.ts'
import {
  formatDemolitionError,
  formatPlacementErrors,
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
  world: WorldState | null
  village: VillageState | null
  stats: WorldStatistics | null
  durationMs: number
  error: string
  hoveredTile: TilePosition | null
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
  setHoveredTile: (tile: TilePosition | null) => void
  selectTile: (tile: TilePosition | null) => void
  selectBuilding: (instanceId: BuildingInstanceId) => void
  clearSelection: () => void
  setInputMode: (mode: InputMode) => void
  startBuild: (definitionId: BuildingId) => void
  rotatePreview: () => void
  cancelAction: () => void
  toggleDemolishMode: () => void
  requestDemolish: (instanceId: BuildingInstanceId | null) => void
  confirmDemolish: () => void
  placeActiveBuilding: (x: number, y: number) => void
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
  const village = createVillageState(result.world, catalogs, startingScenario)
  return {
    world: village.world,
    village,
    stats: result.stats,
    durationMs,
    error: '',
    hoveredTile: null,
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
  setHoveredTile: (hoveredTile) => set({ hoveredTile }),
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
        actionFeedback: 'Chọn công trình trên bản đồ để phá dỡ.',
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
    )
    if (!result.ok) {
      set({ actionFeedback: formatPlacementErrors(result.errors) })
      return
    }
    set({
      village: result.state,
      world: result.state.world,
      actionFeedback: '',
    })
  },
  setCameraState: (zoom, cameraViewport) => set({ zoom, cameraViewport }),
  setCameraSpeed: (cameraSpeed) => set({ cameraSpeed }),
  setEdgeScrollEnabled: (edgeScrollEnabled) => set({ edgeScrollEnabled }),
  registerCameraActions: (cameraActions) => set({ cameraActions }),
  generate: (seed, size) => set(generate(seed, size)),
}))
