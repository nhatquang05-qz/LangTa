import { create } from 'zustand'
import {
  catalogs,
  startingScenario,
  worldGenerationConfig,
} from '@langta/game-data'
import {
  generateWorld,
  type WorldState,
  type WorldStatistics,
  type TilePosition,
} from '@langta/simulation'
export const testSizes = [32, 48, 64]
export const defaultSize = startingScenario.world.width
export const defaultSeed = 'song-hong'
interface ViewState {
  ready: boolean
  gridVisible: boolean
  spawnVisible: boolean
  objectsVisible: boolean
  world: WorldState | null
  stats: WorldStatistics | null
  durationMs: number
  error: string
  selected: TilePosition | null
  setReady: (value: boolean) => void
  toggleGrid: () => void
  toggleSpawn: () => void
  toggleObjects: () => void
  select: (p: TilePosition | null) => void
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
        selected: null,
      }
    : { durationMs, error: result.errors.join(' · ') }
}
export const useGameView = create<ViewState>((set) => ({
  world: null,
  stats: null,
  selected: null,
  ...generate(defaultSeed, defaultSize),
  ready: false,
  gridVisible: false,
  spawnVisible: true,
  objectsVisible: true,
  setReady: (ready) => set({ ready }),
  toggleGrid: () => set((s) => ({ gridVisible: !s.gridVisible })),
  toggleSpawn: () => set((s) => ({ spawnVisible: !s.spawnVisible })),
  toggleObjects: () => set((s) => ({ objectsVisible: !s.objectsVisible })),
  select: (selected) => set({ selected }),
  generate: (seed, size) => set(generate(seed, size)),
}))
