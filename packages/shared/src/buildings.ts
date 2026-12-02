import type {
  ConstructionDomainEvent,
  ConstructionSite,
  ConstructionSiteId,
} from './construction.ts'
import type { CultureState, EnvironmentState, WeatherState } from './culture.ts'
import type {
  AnimalEnclosureInstance,
  FarmInstance,
  GameCalendar,
  Household,
  HouseholdId,
  ImmigrationCandidate,
  PondInstance,
  PopulationPolicy,
  ProductionBuildingState,
  TerraformOrder,
} from './economy.ts'
import type {
  EnergyNetworkState,
  ResearchState,
  VillageProgressionState,
} from './progression.ts'
import type { Entity, GameClock } from './index.ts'
import type {
  Inventory,
  InventoryId,
  ResourceDrop,
  ResourceLedger,
} from './inventory.ts'
import type { TransportRequest, TransportRequestId } from './logistics.ts'
import type {
  AssignmentId,
  JobId,
  JobInstance,
  TaskId,
  TaskInstance,
  WorkerAssignment,
  WorkReservation,
} from './jobs.ts'
import type {
  NavigationGrid,
  PathReservation,
  QueuedPathRequest,
} from './navigation.ts'
import type { VillagerId, VillagerInstance } from './villagers.ts'
import type { TilePosition, WorldState } from './world.ts'

export type BuildingId = string
export type BuildingInstanceId = string
export type BuildingPosition = TilePosition
export type BuildingRotation = 0 | 90 | 180 | 270

export interface BuildingFootprint {
  width: number
  height: number
}

export type BuildingCategory =
  | 'housing'
  | 'services'
  | 'agriculture'
  | 'extraction'
  | 'production'
  | 'logistics'
  | 'culture'
  | 'technology'

export type BuildingStatus =
  'planned' | 'under_construction' | 'completed' | 'disabled' | 'demolished'

export interface BuildingInstance extends Entity {
  kind: 'building'
  id: BuildingInstanceId
  definitionId: BuildingId
  x: number
  y: number
  rotation: BuildingRotation
  level: number
  occupiedTiles: TilePosition[]
  status: BuildingStatus
  constructionProgress: number
  createdAtTick: number
  isStarting?: boolean
}

export type BuildingOccupancy = Record<string, BuildingInstanceId>
export type ResourceBalances = Record<string, number>

export interface VillageState {
  clock: GameClock
  villageLevel: number
  unlockedTechnologies: string[]
  population: number
  world: WorldState
  buildings: Record<BuildingInstanceId, BuildingInstance>
  occupancy: BuildingOccupancy
  resources: ResourceBalances
  inventories: Record<InventoryId, Inventory>
  ledger: ResourceLedger
  resourceDrops: Record<string, ResourceDrop>
  nextInventoryReservationSeq: number
  nextResourceDropSeq: number
  transportRequests: Record<TransportRequestId, TransportRequest>
  nextTransportSeq: number
  farms: Record<string, FarmInstance>
  ponds: Record<string, PondInstance>
  enclosures: Record<string, AnimalEnclosureInstance>
  productions: Record<string, ProductionBuildingState>
  terraformOrders: Record<string, TerraformOrder>
  calendar: GameCalendar
  households: Record<HouseholdId, Household>
  immigrationCandidates: Record<string, ImmigrationCandidate>
  populationPolicy: PopulationPolicy
  lastImmigrationTick: number
  nextEconomySeq: number
  progression: VillageProgressionState
  research: ResearchState
  energy: EnergyNetworkState
  culture: CultureState
  weather: WeatherState
  environment: EnvironmentState
  nextBuildingSeq: number
  housingCapacity: number
  storageCapacity: number
  constructionSites: Record<ConstructionSiteId, ConstructionSite>
  nextSiteSeq: number
  villagers: Record<VillagerId, VillagerInstance>
  nextVillagerSeq: number
  navigation: NavigationGrid
  nextMovementCommandSeq: number
  pathQueue: QueuedPathRequest[]
  pathReservations: Record<string, PathReservation>
  jobs: Record<JobId, JobInstance>
  tasks: Record<TaskId, TaskInstance>
  assignments: Record<AssignmentId, WorkerAssignment>
  workReservations: Record<string, WorkReservation>
  nextJobSeq: number
  nextTaskSeq: number
  nextAssignmentSeq: number
  lastScheduleTick: number
  workforcePool: number
  gameSpeed: number
  paused: boolean
}

export type PlacementErrorCode =
  | 'UNKNOWN_BUILDING'
  | 'UNSUPPORTED_BUILDING'
  | 'OUT_OF_BOUNDS'
  | 'OCCUPIED_TILE'
  | 'BLOCKED_BY_VILLAGER'
  | 'INVALID_TERRAIN'
  | 'BLOCKED_BY_NATURAL_OBJECT'
  | 'PROTECTED_RESOURCE'
  | 'INSUFFICIENT_RESOURCES'
  | 'BUILDING_LOCKED'
  | 'TECHNOLOGY_REQUIRED'

export interface PlacementError {
  code: PlacementErrorCode
  tile?: TilePosition
  resourceId?: string
  required?: number
  available?: number
  detail?: string
}

export interface PlacementRequest {
  definitionId: BuildingId
  x: number
  y: number
  rotation?: BuildingRotation
}

export interface BuildingPlacedEvent {
  type: 'BUILDING_PLACED'
  buildingId: BuildingInstanceId
  definitionId: BuildingId
  x: number
  y: number
  rotation: BuildingRotation
}

export interface BuildingPlacementFailedEvent {
  type: 'BUILDING_PLACEMENT_FAILED'
  definitionId: BuildingId
  x: number
  y: number
  errors: PlacementError[]
}

export interface BuildingDemolishedEvent {
  type: 'BUILDING_DEMOLISHED'
  buildingId: BuildingInstanceId
  definitionId: BuildingId
  x: number
  y: number
}

export interface ResourceBalanceChangedEvent {
  type: 'RESOURCE_BALANCE_CHANGED'
  changes: Record<string, number>
}

export interface HousingCapacityChangedEvent {
  type: 'HOUSING_CAPACITY_CHANGED'
  previous: number
  current: number
}

export interface StorageCapacityChangedEvent {
  type: 'STORAGE_CAPACITY_CHANGED'
  previous: number
  current: number
}

export type BuildingDomainEvent =
  | BuildingPlacedEvent
  | BuildingPlacementFailedEvent
  | BuildingDemolishedEvent
  | ResourceBalanceChangedEvent
  | HousingCapacityChangedEvent
  | StorageCapacityChangedEvent

export type PlacementResult =
  | {
      ok: true
      state: VillageState
      building: BuildingInstance
      site: ConstructionSite
      events: (BuildingDomainEvent | ConstructionDomainEvent)[]
    }
  | {
      ok: false
      errors: PlacementError[]
      events: (BuildingDomainEvent | ConstructionDomainEvent)[]
    }

export type DemolitionErrorCode =
  | 'BUILDING_NOT_FOUND'
  | 'ALREADY_DEMOLISHED'
  | 'PROTECTED_STARTING_HOUSING'
  | 'PROTECTED_STARTING_STORAGE'
  | 'STORAGE_NOT_EMPTY'

export interface DemolitionRequest {
  instanceId: BuildingInstanceId
}

export type DemolitionResult =
  | {
      ok: true
      state: VillageState
      demolished: BuildingInstance
      events: BuildingDomainEvent[]
    }
  | {
      ok: false
      error: DemolitionErrorCode
    }
