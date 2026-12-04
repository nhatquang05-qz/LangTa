import type {
  GameCatalogs,
  StartingScenario,
  WorldConfig,
} from './definitions.ts'
export type WorldSeed = string | number
export type WorldGenerationVersion = 1
export type TerrainType =
  | 'grass'
  | 'fertile_soil'
  | 'dirt'
  | 'sand'
  | 'shallow_water'
  | 'deep_water'
  | 'forest'
  | 'clay_deposit'
  | 'stone_deposit'
  | 'ore_deposit'
export interface TilePosition {
  x: number
  y: number
}
export interface WorldBounds extends TilePosition {
  width: number
  height: number
}
export interface WorldTile extends TilePosition {
  terrainId: TerrainType
  elevation: number
  moisture: number
  fertility: number
  waterBody?: 'river' | 'pond'
  depositId?: string
  naturalObjectId?: string
  buildingId?: string
}
export interface NaturalObjectDefinition {
  id: string
  assetKey: string
  blocking: boolean
  resourceId?: string
  amount: number
}
export interface NaturalObject extends TilePosition {
  id: string
  definitionId: string
  assetKey: string
  blocking: boolean
  remaining: number
}
export interface ResourceDeposit extends TilePosition {
  id: string
  resourceId: string
  remaining: number
}
export interface SpawnArea extends WorldBounds {
  buildings: (WorldBounds & { definitionId: string })[]
  villagers: TilePosition[]
}
export interface WorldState extends WorldConfig {
  /** Absent on legacy worlds: all existing land stays accessible. */
  unlockedBounds?: WorldBounds
  landExpansions?: number
  dormantObjects?: Record<string, NaturalObject>
  dormantDeposits?: Record<string, ResourceDeposit>
  seed: string
  version: WorldGenerationVersion
  attempt: number
  tiles: WorldTile[]
  objects: Record<string, NaturalObject>
  deposits: Record<string, ResourceDeposit>
  spawn: SpawnArea
}
export interface WorldGenerationConfig extends WorldConfig {
  version: WorldGenerationVersion
  maxAttempts: number
  riverWidth: [number, number]
  pondCount: number
  pondRadius: number
  noiseScale: number
  spawnSize: { width: number; height: number }
  resourceDistance: number
  maxWaterRatio: number
  minForestRatio: number
  minFarmRatio: number
  minBuildRatio: number
  objectDensity: number
  mineralSpacing: number
  depositAmount: number
  essentialResources: string[]
  objects: NaturalObjectDefinition[]
  biome: {
    shoreInfluenceTiles: number
    forestQuantile: number
    fertileThreshold: number
    dryThreshold: number
    sandMoisture: number
  }
}
export interface WorldInputs {
  catalogs: Pick<GameCatalogs, 'terrain' | 'resources' | 'buildings'>
  scenario: StartingScenario
  config: WorldGenerationConfig
}
export interface WorldStatistics {
  tiles: number
  water: number
  forest: number
  farmable: number
  buildable: number
  objects: number
  deposits: number
}
export type WorldGenerationResult =
  | { ok: true; world: WorldState; stats: WorldStatistics }
  | { ok: false; attempts: number; errors: string[] }
