export type ContentTier = 'mvp' | 'future'
export interface Definition {
  id: string
  name: string
  description: string
  tier: ContentTier
  category: string
}
export interface ResourceAmount {
  resourceId: string
  amount: number
}
export interface UnlockCondition {
  villageLevel: number
  technologyIds: string[]
}
export interface Unlockable extends Definition {
  unlock: UnlockCondition
}
export interface ResourceDefinition extends Definition {
  // Additional sources outside farming, terrain deposits and recipe outputs.
  supply?: { kind: 'village_activity' } | { kind: 'trade'; buildingId: string }
  unit: string
  storage: 'warehouse' | 'ledger'
  tradable: boolean
  shelfLifeDays: number | null
}
export interface BuildingDefinition extends Unlockable {
  footprint: { width: number; height: number }
  constructionCost: ResourceAmount[]
  constructionMinutes: number
  workerCapacity: number
  housingCapacity: number
  storageCapacity: number
  allowedTerrain: string[]
  recipeIds: string[]
  upgrades: string[]
  dailyMaintenance: ResourceAmount[]
  pollution: number
  culturalValue: number
  assetKey: string
}
export type Season = 'spring' | 'summer' | 'autumn' | 'winter'
export interface CropDefinition extends Unlockable {
  growthTicks?: number
  buildingId: string
  growthStages: string[]
  growthDays: number
  waterPerDay: number
  suitableTerrain: string[]
  seasons: Season[]
  harvest: ResourceAmount[]
  seedCost: ResourceAmount[]
  regrowthDays: number | null
}
export interface AnimalDefinition extends Unlockable {
  harvestOutputs: ResourceAmount[]
  housingIds: string[]
  growthDays: number
  dailyFeed: ResourceAmount[]
  waterPerDay: number
  outputs: ResourceAmount[]
  productionIntervalDays: number
  reproduction: {
    minimumAgeDays: number
    intervalDays: number
    offspring: number
  }
  health: number
}
export type Skill =
  | 'farming'
  | 'fishing'
  | 'construction'
  | 'crafting'
  | 'cooking'
  | 'animal_care'
  | 'gathering'
  | 'logistics'
  | 'trading'
  | 'research'
export interface OccupationDefinition extends Unlockable {
  jobs: string[]
  skills: Skill[]
  baseProductivity: number
}
export interface RecipeDefinition extends Unlockable {
  inputs: ResourceAmount[]
  outputs: ResourceAmount[]
  productionMinutes: number
  buildingId: string
  occupationId: string
  workers: number
}
export interface TerrainDefinition extends Definition {
  walkable: boolean
  buildable: boolean
  farmable: boolean
  diggable: boolean
  movementCost: number
  deposits: string[]
  assetKey: string
}
export type UnlockTarget =
  'buildings' | 'crops' | 'animals' | 'occupations' | 'recipes'
export interface TechnologyDefinition extends Unlockable {
  researchCost: ResourceAmount[]
  effects: { catalog: UnlockTarget; id: string }[]
}
export interface VillageLevelDefinition extends Definition {
  level: number
  requirements: {
    population: number
    experience: number
    happiness: number
    foodReserve: number
    wealth: number
    buildings: string[]
    knowledge: number
    culturalValue: number
  }
  expansionTilesPerSide: number
}
export interface VillagerNeeds {
  hunger: number
  thirst: number
  energy: number
  health: number
  happiness: number
  hygiene: number
  social: number
}
export interface VillagerDefinition extends Definition {
  names: string[]
  traits: string[]
  ageRangeYears: [number, number]
  defaultAgeYears: number
  needs: VillagerNeeds
  skills: Record<Skill, number>
  schedule: { startMinute: number; activity: string }[]
}
export interface WorldConfig {
  width: number
  height: number
  tileSizePx: number
}
export interface GameBalanceConfig {
  realMinutesPerGameDay: number
  speeds: number[]
  offlineProgression: boolean
  edibleResourceIds: string[]
}
export interface StartingScenario extends Definition {
  villageLevel: number
  world: WorldConfig
  population: number
  villagerId: string
  buildings: { buildingId: string; count: number }[]
  resources: ResourceAmount[]
  startDay: number
  startMinute: number
}
export interface GameCatalogs {
  resources: ResourceDefinition[]
  buildings: BuildingDefinition[]
  crops: CropDefinition[]
  animals: AnimalDefinition[]
  occupations: OccupationDefinition[]
  recipes: RecipeDefinition[]
  terrain: TerrainDefinition[]
  technologies: TechnologyDefinition[]
  villageLevels: VillageLevelDefinition[]
  villagers: VillagerDefinition[]
}
