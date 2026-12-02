import type { GameConfig } from '@langta/shared'

export const gameConfig: GameConfig = Object.freeze({ tickDurationMs: 1000 })
// Content catalogs will be populated when their gameplay systems are introduced.
export const catalogs = {
  resources: [],
  buildings: [],
  professions: [],
  recipes: [],
} as const
