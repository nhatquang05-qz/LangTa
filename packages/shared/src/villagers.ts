import type { BuildingInstanceId, VillageState } from './buildings.ts'
import type { Skill, VillagerNeeds } from './definitions.ts'
import type { Entity } from './index.ts'
import type { AssignmentId, JobId, WorkerPreference } from './jobs.ts'
import type { MovementState } from './navigation.ts'
import type { TilePosition } from './world.ts'

export type VillagerId = string
export type VillagerGender = 'male' | 'female'
export type VillagerLifeStage = 'child' | 'teenager' | 'adult' | 'elder'
export type VillagerFacing = 'south' | 'north' | 'east' | 'west'
export type VillagerSkillId = Skill | 'woodworking' | 'healthcare'

export type VillagerState =
  | 'IDLE'
  | 'MOVING'
  | 'WAITING'
  | 'WORKING'
  | 'GATHERING'
  | 'BUILDING'
  | 'TRANSPORTING'
  | 'EATING'
  | 'DRINKING'
  | 'RESTING'
  | 'SLEEPING'
  | 'SOCIALIZING'
  | 'SICK'
  | 'UNAVAILABLE'

export type NeedKey = keyof VillagerNeeds
export type NeedWarningLevel = 'critical' | 'low' | 'normal' | 'good'

export interface VillagerIdentity {
  fullName: string
  gender: VillagerGender
}

export interface VillagerAge {
  years: number
  lifeStage: VillagerLifeStage
}

export interface LifeStageDefinition {
  id: VillagerLifeStage
  name: string
  minAge: number
  maxAge: number | null
  canWork: boolean
  canHoldOccupation: boolean
}

export interface TraitModifiers {
  workEfficiency?: number
  movementSpeed?: number
  experienceGain?: number
  foodConsumption?: number
  energyConsumption?: number
  socialGain?: number
  craftingEfficiency?: number
}

export interface VillagerTraitDefinition {
  id: string
  name: string
  description: string
  category: 'positive' | 'negative'
  modifiers: TraitModifiers
  incompatibleIds: string[]
  weight: number
}

export type VillagerTrait = string

export interface VillagerSkillDefinition {
  id: VillagerSkillId
  name: string
  description: string
  maxLevel: number
}

export interface VillagerSkill {
  skillId: VillagerSkillId
  level: number
  experience: number
}

export interface SkillProgressionConfig {
  readonly minLevel: number
  readonly maxLevel: number
  readonly baseExpPerLevel: number
  readonly expGrowthFactor: number
  readonly efficiencyPerLevel: number
}

export interface NeedThresholdConfig {
  readonly min: number
  readonly max: number
  readonly criticalMax: number
  readonly lowMax: number
  readonly normalMax: number
}

export interface VillagerOccupation {
  occupationId: string
  level: number
  experience: number
}

export interface VillagerExperience {
  level: number
  experience: number
  nextLevelExp: number
  ratio: number
}

export interface VillagerHealth {
  value: number
  warning: NeedWarningLevel
}

export type VillagerPosition = TilePosition

export interface VillagerAppearance {
  bodyStyle: string
  skinTone: string
  hairStyle: string
  hairColor: string
  clothingStyle: string
  clothingColor: string
  headwear: string
  accessory: string
  spriteKey: string
}

export interface VillagerAppearanceCatalog {
  bodyStyles: readonly string[]
  skinTones: readonly string[]
  hairStyles: readonly string[]
  hairColors: readonly string[]
  clothingStyles: readonly string[]
  clothingColors: readonly string[]
  headwear: readonly string[]
  accessories: readonly string[]
}

export interface VillagerAssignment {
  workplaceBuildingId: BuildingInstanceId | null
  currentTaskId: string | null
}

export interface VillagerHousing {
  homeBuildingId: BuildingInstanceId | null
}

export interface VillagerRelationship {
  targetId: VillagerId
  kind: 'parent' | 'child' | 'spouse' | 'sibling' | 'friend'
}

export interface VillagerInstance extends Entity {
  kind: 'resident'
  id: VillagerId
  definitionId: string
  fullName: string
  gender: VillagerGender
  age: number
  lifeStage: VillagerLifeStage
  traits: VillagerTrait[]
  occupationId: string
  occupationLevel: number
  occupationExperience: number
  skills: Record<VillagerSkillId, VillagerSkill>
  needs: VillagerNeeds
  position: VillagerPosition
  homeBuildingId: BuildingInstanceId | null
  workplaceBuildingId: BuildingInstanceId | null
  currentJobId: JobId | null
  currentTaskId: string | null
  currentAssignmentId: AssignmentId | null
  workPreference: WorkerPreference
  state: VillagerState
  facing: VillagerFacing
  movement: MovementState
  appearance: VillagerAppearance
  relationships: VillagerRelationship[]
  createdAtTick: number
}

export interface VietnameseNameCatalog {
  familyNames: readonly string[]
  maleMiddleNames: readonly string[]
  femaleMiddleNames: readonly string[]
  neutralMiddleNames: readonly string[]
  maleGivenNames: readonly string[]
  femaleGivenNames: readonly string[]
  neutralGivenNames: readonly string[]
}

export interface VillagerGenerationConfig {
  readonly minStartAge: number
  readonly maxStartAge: number
  readonly minTraits: number
  readonly maxTraits: number
  readonly startingOccupations: readonly string[]
  readonly defaultSkillLevel: number
}

export interface VillagerDataBundle {
  names: VietnameseNameCatalog
  traits: readonly VillagerTraitDefinition[]
  skills: readonly VillagerSkillDefinition[]
  skillProgression: SkillProgressionConfig
  lifeStages: readonly LifeStageDefinition[]
  needThresholds: NeedThresholdConfig
  appearance: VillagerAppearanceCatalog
  generation: VillagerGenerationConfig
}

export interface VillagerGenerationResult {
  ok: true
  villagers: Record<VillagerId, VillagerInstance>
  nextVillagerSeq: number
  events: VillagerDomainEvent[]
}

export interface VillagerPopulationSummary {
  total: number
  workingAge: number
  housed: number
  homeless: number
  housingCapacity: number
  availableHousing: number
  averageHappiness: number
  occupationDistribution: Record<string, number>
}

export interface VillagerHousingSummary {
  totalCapacity: number
  occupiedBeds: number
  availableBeds: number
  housedVillagers: number
  homelessVillagers: number
}

export type VillagerErrorCode =
  | 'VILLAGER_NOT_FOUND'
  | 'UNKNOWN_OCCUPATION'
  | 'OCCUPATION_LOCKED'
  | 'OCCUPATION_UNSUPPORTED'
  | 'INELIGIBLE_FOR_OCCUPATION'
  | 'HOME_NOT_FOUND'
  | 'HOME_NOT_COMPLETED'
  | 'HOME_NO_CAPACITY'
  | 'HOME_FULL'
  | 'INVALID_STATE_TRANSITION'
  | 'INVALID_SKILL'
  | 'INVALID_EXPERIENCE'

export interface VillagerCommandResult {
  ok: true
  state: VillageState
  villager: VillagerInstance
  events: VillagerDomainEvent[]
}

export interface VillagerCommandFailure {
  ok: false
  error: VillagerErrorCode
}

export type VillagerActionResult =
  VillagerCommandResult | VillagerCommandFailure

export interface VillagerCreatedEvent {
  type: 'VILLAGER_CREATED'
  villagerId: VillagerId
  fullName: string
  occupationId: string
  homeBuildingId: BuildingInstanceId | null
}

export interface VillagerOccupationChangedEvent {
  type: 'VILLAGER_OCCUPATION_CHANGED'
  villagerId: VillagerId
  previousOccupationId: string
  nextOccupationId: string
}

export interface VillagerSkillExperienceGainedEvent {
  type: 'VILLAGER_SKILL_EXPERIENCE_GAINED'
  villagerId: VillagerId
  skillId: VillagerSkillId
  amount: number
  totalExperience: number
}

export interface VillagerSkillLevelUpEvent {
  type: 'VILLAGER_SKILL_LEVEL_UP'
  villagerId: VillagerId
  skillId: VillagerSkillId
  previousLevel: number
  nextLevel: number
}

export interface VillagerNeedChangedEvent {
  type: 'VILLAGER_NEED_CHANGED'
  villagerId: VillagerId
  need: NeedKey
  previous: number
  current: number
}

export interface VillagerStateChangedEvent {
  type: 'VILLAGER_STATE_CHANGED'
  villagerId: VillagerId
  previous: VillagerState
  current: VillagerState
}

export interface VillagerHomeAssignedEvent {
  type: 'VILLAGER_HOME_ASSIGNED'
  villagerId: VillagerId
  homeBuildingId: BuildingInstanceId
}

export interface VillagerHomeUnassignedEvent {
  type: 'VILLAGER_HOME_UNASSIGNED'
  villagerId: VillagerId
  previousHomeBuildingId: BuildingInstanceId
}

export interface VillagerHomeChangedEvent {
  type: 'VILLAGER_HOME_CHANGED'
  villagerId: VillagerId
  previousHomeBuildingId: BuildingInstanceId | null
  nextHomeBuildingId: BuildingInstanceId | null
}

export interface PopulationChangedEvent {
  type: 'POPULATION_CHANGED'
  previous: number
  current: number
}

export type VillagerDomainEvent =
  | VillagerCreatedEvent
  | VillagerOccupationChangedEvent
  | VillagerSkillExperienceGainedEvent
  | VillagerSkillLevelUpEvent
  | VillagerNeedChangedEvent
  | VillagerStateChangedEvent
  | VillagerHomeAssignedEvent
  | VillagerHomeUnassignedEvent
  | VillagerHomeChangedEvent
  | PopulationChangedEvent
