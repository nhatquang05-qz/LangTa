import { create } from 'zustand'
import {
  catalogs,
  startingScenario,
  worldGenerationConfig,
} from '@langta/game-data'
import type {
  CameraViewportRect,
  InputMode,
  SelectionTarget,
  WorldPosition,
} from '@langta/shared'
import {
  generateWorld,
  type WorldState,
  type WorldStatistics,
  type TilePosition,
} from '@langta/simulation'
import { DEFAULT_CAMERA_CONFIG } from './cameraConfig.ts'
import { resetSelection, transitionInputMode } from './inputState.ts'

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
  world: WorldState | null
  stats: WorldStatistics | null
  durationMs: number
  error: string
  hoveredTile: TilePosition | null
  selection: SelectionTarget | null
  inputMode: InputMode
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
  setHoveredTile: (tile: TilePosition | null) => void
  selectTile: (tile: TilePosition | null) => void
  clearSelection: () => void
  setInputMode: (mode: InputMode) => void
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
  return result.ok
    ? {
        world: result.world,
        stats: result.stats,
        durationMs,
        error: '',
        hoveredTile: null,
        selection: resetSelection(),
      }
    : { durationMs, error: result.errors.join(' · ') }
}

export const useGameView = create<ViewState>((set) => ({
  world: null,
  stats: null,
  hoveredTile: null,
  selection: null,
  ...generate(defaultSeed, defaultSize),
  ready: false,
  gridVisible: false,
  spawnVisible: true,
  objectsVisible: true,
  minimapVisible: true,
  inputMode: 'default',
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
  setHoveredTile: (hoveredTile) => set({ hoveredTile }),
  selectTile: (tile) =>
    set({ selection: tile ? { kind: 'tile', tile } : null }),
  clearSelection: () => set({ selection: resetSelection() }),
  setInputMode: (next) =>
    set((s) => {
      const result = transitionInputMode(s.inputMode, next)
      return {
        inputMode: result.mode,
        selection: result.clearSelection ? resetSelection() : s.selection,
      }
    }),
  setCameraState: (zoom, cameraViewport) => set({ zoom, cameraViewport }),
  setCameraSpeed: (cameraSpeed) => set({ cameraSpeed }),
  setEdgeScrollEnabled: (edgeScrollEnabled) => set({ edgeScrollEnabled }),
  registerCameraActions: (cameraActions) => set({ cameraActions }),
  generate: (seed, size) => set(generate(seed, size)),
}))
