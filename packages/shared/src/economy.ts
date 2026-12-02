import type { BuildingInstanceId } from './buildings.ts'
import type { InventoryId } from './inventory.ts'
import type { JobPriority } from './jobs.ts'
import type { VillagerId } from './villagers.ts'
import type { TerrainType, TilePosition } from './world.ts'

// === PHASE 5.1: FARMING ===
export type CropGrowthState =
  | 'EMPTY'
  | 'PREPARING_SOIL'
  | 'READY_TO_PLANT'
  | 'PLANTED'
  | 'GERMINATING'
  | 'GROWING'
  | 'MATURE'
  | 'READY_TO_HARVEST'
  | 'HARVESTED'
  | 'WAITING_SEEDS'
  | 'WAITING_WATER'
  | 'WITHERED'

export interface FarmInstance {
  id: string
  buildingId: BuildingInstanceId
  cropId: string
  state: CropGrowthState
  growthProgress: number // 0..1
  growthStageIndex: number
  soilFertility: number // 0..100
  soilMoisture: number // 0..100
  cropHealth: number // 0..100
  autoReplant: boolean
  paused: boolean
  priority: JobPriority
  plantedAtTick: number | null
  lastWateredTick: number
  outputInventoryId: InventoryId
  totalHarvests: number
  desiredWorkers?: number
  workProgress?: number
  requiredTaskWork?: number
  pendingFertilize?: boolean
  blockedReason?: string | null
}

// === PHASE 5.2: TERRAFORMING, AQUACULTURE & ANIMALS ===
export type TerraformAction =
  'clear_object' | 'level_ground' | 'dig_pond' | 'fill_pond' | 'build_dirt_road'

export interface TerraformOrder {
  id: string
  action: TerraformAction
  tile: TilePosition
  targetTerrain: TerrainType
  requiredWork: number
  completedWork: number
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
  createdAtTick: number
}

export interface PondInstance {
  id: string
  buildingId: BuildingInstanceId
  fishSpeciesId: string
  stockCount: number
  maxStock: number
  waterLevel: number // 0..100
  waterQuality: number // 0..100
  feedStock: number
  growthProgress: number // 0..1
  stage: 'EMPTY' | 'JUVENILE' | 'GROWING' | 'MATURE' | 'READY_TO_HARVEST'
  outputInventoryId: InventoryId
  paused: boolean
  desiredWorkers?: number
  workProgress?: number
  blockedReason?: string | null
}

export interface AnimalEnclosureInstance {
  id: string
  buildingId: BuildingInstanceId
  speciesId: string
  count: number
  maxCapacity: number
  feedStock: number
  waterStock: number
  cleanliness: number // 0..100
  health: number // 0..100
  growthProgress: number // 0..1
  productionProgress: number // 0..1
  breedingCooldownTicks: number
  outputInventoryId: InventoryId
  paused: boolean
  desiredWorkers?: number
  workProgress?: number
  blockedReason?: string | null
}

// === PHASE 5.3: PRODUCTION CHAINS ===
export type ProductionMode =
  'ONCE' | 'FIXED_QUANTITY' | 'REPEAT' | 'MAINTAIN_STOCK'

export type ProductionStatus =
  | 'WAITING_ORDER'
  | 'WAITING_MATERIALS'
  | 'WAITING_WORKERS'
  | 'IN_PRODUCTION'
  | 'OUTPUT_READY'
  | 'OUTPUT_FULL'
  | 'PAUSED'
  | 'BLOCKED'
  | 'COMPLETED'

export interface ProductionOrder {
  id: string
  recipeId: string
  mode: ProductionMode
  targetQuantity: number
  completedQuantity: number
  active: boolean
}

export interface ProductionBuildingState {
  id: string
  buildingId: BuildingInstanceId
  selectedRecipeId: string | null
  order: ProductionOrder | null
  status: ProductionStatus
  batchProgress: number // 0..1
  requiredWork: number
  completedWork: number
  inputsConsumedForBatch: boolean
  inputInventoryId: InventoryId
  outputInventoryId: InventoryId
  priority: JobPriority
  paused: boolean
  blockedReason: string | null
  totalBatchesCompleted: number
  desiredWorkers?: number
}

// === PHASE 6.1: CALENDAR, DAILY SCHEDULE & NEEDS ===
export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night'

export type ScheduleActivity =
  'wake_eat' | 'work' | 'lunch_rest' | 'evening_social' | 'sleep'

export interface GameCalendar {
  day: number
  month: number
  year: number
  hour: number
  minute: number
  minuteOfDay: number
  dayPhase: DayPhase
  scheduleActivity: ScheduleActivity
}

export type MealQuality = 'basic' | 'regular' | 'nutritious' | 'special'

export interface VillageNeedsForecast {
  dailyFoodConsumption: number
  dailyWaterConsumption: number
  edibleFoodReserve: number
  waterReserve: number
  estimatedFoodDays: number
  estimatedWaterDays: number
  hungryCount: number
  thirstyCount: number
  exhaustedCount: number
  criticalCount: number
  averageHappiness: number
  averageHealth: number
}

// === PHASE 6.2: HOUSING, HOUSEHOLDS & POPULATION ===
export type HouseholdId = string

export interface Household {
  id: HouseholdId
  name: string
  memberIds: VillagerId[]
  homeBuildingId: BuildingInstanceId | null
  createdAtTick: number
}

export interface ImmigrationCandidate {
  id: string
  fullName: string
  gender: 'male' | 'female'
  age: number
  occupationId: string
  traits: string[]
  createdAtTick: number
  expiresAtTick: number
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED'
}

export interface VillageAttractiveness {
  score: number // 0..100
  availableHousing: number
  foodSecurityDays: number
  waterSecurityDays: number
  averageHappiness: number
  averageHealth: number
  culturalValue: number
  eligibleForImmigration: boolean
}

export interface PopulationPolicy {
  autoHousingAssignment: boolean
  autoAcceptImmigration: boolean
  minFoodDaysForImmigration: number
  minWaterDaysForImmigration: number
  minHappinessForImmigration: number
  immigrationCooldownTicks: number
  maxPopulationCap: number
}

export interface EconomyDomainEvent {
  type:
    | 'CROP_PLANTED'
    | 'CROP_HARVESTED'
    | 'TERRAFORM_COMPLETED'
    | 'POND_HARVESTED'
    | 'ANIMAL_PRODUCT_COLLECTED'
    | 'PRODUCTION_BATCH_COMPLETED'
    | 'VILLAGER_ATE'
    | 'VILLAGER_DRANK'
    | 'VILLAGER_SLEPT'
    | 'IMMIGRATION_CANDIDATE_CREATED'
    | 'IMMIGRATION_ACCEPTED'
    | 'IMMIGRATION_REJECTED'
    | 'VILLAGER_JOINED'
    | 'HOUSEHOLD_CREATED'
  detail: string
  entityId?: string
  tick: number
}
