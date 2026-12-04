import type { WorldGenerationConfig } from '@langta/shared'
import { startingScenario } from './scenario.ts'
export const worldGenerationConfig: WorldGenerationConfig = {
  ...startingScenario.world,
  version: 1,
  maxAttempts: 8,
  riverWidth: [3, 5],
  pondCount: 2,
  pondRadius: 2,
  noiseScale: 7,
  spawnSize: { width: 8, height: 6 },
  resourceDistance: 14,
  maxWaterRatio: 0.28,
  minForestRatio: 0.055,
  minFarmRatio: 0.07,
  minBuildRatio: 0.45,
  objectDensity: 0.38,
  mineralSpacing: 18,
  depositAmount: 40,
  essentialResources: ['wood', 'bamboo', 'stone', 'water'],
  biome: {
    shoreInfluenceTiles: 7,
    forestQuantile: 0.72,
    fertileThreshold: 0.47,
    dryThreshold: 0.24,
    sandMoisture: 0.55,
  },
  objects: [
    {
      id: 'timber_tree',
      assetKey: 'tree',
      blocking: true,
      resourceId: 'wood',
      amount: 24,
    },
    {
      id: 'bamboo_clump',
      assetKey: 'bamboo',
      blocking: true,
      resourceId: 'bamboo',
      amount: 16,
    },
    { id: 'grass_tuft', assetKey: 'tuft', blocking: false, amount: 0 },
    {
      id: 'pebble',
      assetKey: 'pebble',
      blocking: false,
      resourceId: 'stone',
      amount: 4,
    },
    {
      id: 'boulder',
      assetKey: 'boulder',
      blocking: true,
      resourceId: 'stone',
      amount: 20,
    },
  ],
}
export const landExpansionConfig = {
  initialSize: 32,
  step: 32,
  levelsPerExpansion: 2,
} as const
