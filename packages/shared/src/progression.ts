import type { BuildingInstanceId } from './buildings.ts'
import type { ResourceAmount } from './definitions.ts'
import type { JobPriority } from './jobs.ts'
import type { VillagerId } from './villagers.ts'

// === PHASE 7.1: VILLAGE PROGRESSION ===
export type VillageTierId =
  | 'hamlet'
  | 'settlement'
  | 'village'
  | 'craft_village'
  | 'model_village'
  | 'town'

export interface VillageExperience {
  current: number
  lifetime: number
}

export interface VillageStatistics {
  totalBuildingsConstructed: number
  totalBuildingsUpgraded: number
  totalResourcesGathered: number
  totalResourcesTransported: number
  totalCropsHarvested: number
  totalAnimalsRaised: number
  totalProductionBatches: number
  totalVillagersJoined: number
  totalMealsConsumed: number
  totalTechnologiesResearched: number
  totalFestivalsHeld: number
  highestPopulation: number
  highestHappiness: number
  daysPlayed: number
}

export type AchievementCategory =
  | 'construction'
  | 'agriculture'
  | 'husbandry'
  | 'economy'
  | 'population'
  | 'culture_research'

export interface AchievementReward {
  exp?: number
  coin?: number
  title?: string
}

export interface AchievementDefinition {
  id: string
  name: string
  description: string
  category: AchievementCategory
  metric: keyof VillageStatistics | 'village_level' | 'cultural_buildings'
  target: number
  reward: AchievementReward
  implemented: boolean
}

export interface AchievementProgress {
  achievementId: string
  currentValue: number
  unlocked: boolean
  unlockedAtTick: number | null
  rewardClaimed: boolean
}

export interface BuildingUpgradeDefinition {
  id: string
  fromDefinitionId: string
  toDefinitionId: string
  name: string
  description: string
  requiredBuildingLevel: number
  requiredVillageLevel: number
  requiredTechnologyIds: string[]
  cost: ResourceAmount[]
  requiredWork: number
  newHousingCapacity?: number
  newStorageCapacity?: number
  efficiencyBonus?: number
}

export interface ActiveBuildingUpgrade {
  upgradeId: string
  buildingId: BuildingInstanceId
  fromDefinitionId: string
  toDefinitionId: string
  siteId: string
  startedAtTick: number
}

export interface ProgressionRequirementCheck {
  key: string
  label: string
  required: number | string
  actual: number | string
  met: boolean
}

export interface LevelUpEvaluation {
  currentLevel: number
  nextLevel: number | null
  canLevelUp: boolean
  atMaxLevel: boolean
  checks: ProgressionRequirementCheck[]
  missing: ProgressionRequirementCheck[]
}

export interface UnlockCheckResult {
  unlocked: boolean
  reasons: string[]
}

export interface VillageProgressionState {
  experience: VillageExperience
  tierId: VillageTierId
  completedMilestones: string[]
  awardedExpKeys: Record<string, true>
  achievements: Record<string, AchievementProgress>
  statistics: VillageStatistics
  activeUpgrades: Record<BuildingInstanceId, ActiveBuildingUpgrade>
}

// === PHASE 7.2: RESEARCH, TECHNOLOGY, EDUCATION, HEALTHCARE & ENERGY ===
export type TechnologyBranch =
  | 'agriculture'
  | 'husbandry'
  | 'construction'
  | 'crafts'
  | 'transport'
  | 'education'
  | 'health'
  | 'energy'
  | 'environment'

export type ResearchStatus =
  | 'LOCKED'
  | 'AVAILABLE'
  | 'QUEUED'
  | 'WAITING_RESOURCES'
  | 'RESEARCHING'
  | 'COMPLETED'

export type ModifierTarget =
  | 'gathering_efficiency'
  | 'construction_efficiency'
  | 'crop_growth'
  | 'crop_yield'
  | 'water_consumption'
  | 'animal_growth'
  | 'animal_production'
  | 'carrying_capacity'
  | 'movement_speed'
  | 'production_work_rate'
  | 'storage_capacity'
  | 'education_efficiency'
  | 'health_recovery'
  | 'pollution_generation'

export interface TechnologyModifier {
  id: string
  technologyId: string
  target: ModifierTarget
  kind: 'additive' | 'multiplicative'
  value: number
  description: string
}

export interface ResearchProject {
  technologyId: string
  status: ResearchStatus
  requiredWork: number
  completedWork: number
  costsConsumed: boolean
  priority: JobPriority
  assignedWorkerIds: VillagerId[]
  queuedAtTick: number
  completedAtTick: number | null
}

export interface ResearchState {
  queue: string[]
  projects: Record<string, ResearchProject>
  paused: boolean
}

export interface BuildingPowerSpec {
  buildingId: string
  generation: number
  demand: number
  fuelResourceId?: string
  fuelPerDay?: number
  poweredEfficiencyBonus: number
  unpoweredFallbackRate: number
  priority: number
}

export interface EnergyNetworkState {
  // Gameplay abstraction: village-wide power grid (no per-tile wire routing in MVP)
  totalGeneration: number
  totalDemand: number
  netPower: number
  ratio: number
  poweredBuildingIds: BuildingInstanceId[]
  unpoweredBuildingIds: BuildingInstanceId[]
  fuelShortageBuildingIds: BuildingInstanceId[]
}

export interface ProgressionDomainEvent {
  type:
    | 'VILLAGE_EXP_GAINED'
    | 'VILLAGE_LEVELED_UP'
    | 'ACHIEVEMENT_UNLOCKED'
    | 'ACHIEVEMENT_REWARD_CLAIMED'
    | 'BUILDING_UPGRADE_STARTED'
    | 'BUILDING_UPGRADE_COMPLETED'
    | 'BUILDING_UPGRADE_CANCELLED'
    | 'RESEARCH_QUEUED'
    | 'RESEARCH_COMPLETED'
    | 'RESEARCH_CANCELLED'
    | 'KNOWLEDGE_GENERATED'
    | 'VILLAGER_TRAINED'
    | 'VILLAGER_TREATED'
    | 'POWER_SHORTAGE'
  detail: string
  entityId?: string
  tick: number
}
