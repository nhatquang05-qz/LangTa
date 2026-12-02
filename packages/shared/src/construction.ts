import type {
  BuildingId,
  BuildingInstanceId,
  VillageState,
} from './buildings.ts'
import type { ResourceAmount } from './definitions.ts'

export type ConstructionSiteId = string

export type ConstructionStatus =
  | 'PLANNED'
  | 'WAITING_MATERIALS'
  | 'WAITING_WORKERS'
  | 'UNDER_CONSTRUCTION'
  | 'PAUSED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'DEMOLISHED'

export type ConstructionPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'

export interface ConstructionMaterial {
  resourceId: string
  required: number
  reserved: number
  delivered: number
  consumed: number
}

export interface ConstructionRequirements {
  materials: ResourceAmount[]
  requiredWork: number
  maxWorkers: number
}

export interface ConstructionProgress {
  completedWork: number
  requiredWork: number
  ratio: number
  percent: number
}

export interface ConstructionSite {
  id: ConstructionSiteId
  buildingId: BuildingInstanceId
  definitionId: BuildingId
  status: ConstructionStatus
  priority: ConstructionPriority
  materials: ConstructionMaterial[]
  requiredWork: number
  completedWork: number
  workerCapacity: number
  assignedWorkers: number
  paused: boolean
  createdAtTick: number
  startedAtTick: number | null
  completedAtTick: number | null
  cancellationReason: string | null
}

export interface ConstructionTask {
  siteId: ConstructionSiteId
  buildingId: BuildingInstanceId
  priority: ConstructionPriority
  remainingWork: number
  maxWorkers: number
  assignedWorkers: number
}

export interface ConstructionSummary {
  totalSites: number
  activeSites: number
  underConstruction: number
  waiting: number
  paused: number
  completed: number
  totalWorkforcePool: number
  assignedWorkforce: number
  availableWorkforce: number
}

export interface ConstructionConfig {
  readonly workPerConstructionMinute: number
  readonly workRatePerWorkerPerTick: number
  readonly defaultWorkerCapacity: number
  readonly maxConstructionWorkersPerSite: number
  readonly instantMaterialDelivery: boolean
  readonly refundRounding: 'floor' | 'round' | 'ceil'
  readonly maxCatchUpTicksPerFrame: number
  readonly supportedSpeeds: readonly number[]
}

export type ConstructionErrorCode =
  | 'SITE_NOT_FOUND'
  | 'INVALID_TRANSITION'
  | 'SITE_NOT_ACTIVE'
  | 'INVALID_WORKER_COUNT'
  | 'EXCEEDS_WORKER_CAPACITY'
  | 'INSUFFICIENT_WORKFORCE_POOL'
  | 'ALREADY_COMPLETED'
  | 'ALREADY_CANCELLED'
  | 'INVALID_SPEED'

export interface ConstructionError {
  code: ConstructionErrorCode
  detail?: string
}

export type ConstructionCommand =
  | { type: 'ASSIGN_WORKERS'; siteId: ConstructionSiteId; workers: number }
  | {
      type: 'SET_PRIORITY'
      siteId: ConstructionSiteId
      priority: ConstructionPriority
    }
  | { type: 'PAUSE_SITE'; siteId: ConstructionSiteId }
  | { type: 'RESUME_SITE'; siteId: ConstructionSiteId }
  | { type: 'CANCEL_SITE'; siteId: ConstructionSiteId; reason?: string }

export interface ConstructionPlannedEvent {
  type: 'CONSTRUCTION_PLANNED'
  siteId: ConstructionSiteId
  buildingId: BuildingInstanceId
  definitionId: BuildingId
}

export interface ConstructionMaterialsReservedEvent {
  type: 'CONSTRUCTION_MATERIALS_RESERVED'
  siteId: ConstructionSiteId
  materials: ResourceAmount[]
}

export interface ConstructionMaterialsDeliveredEvent {
  type: 'CONSTRUCTION_MATERIALS_DELIVERED'
  siteId: ConstructionSiteId
  materials: ResourceAmount[]
}

export interface ConstructionStartedEvent {
  type: 'CONSTRUCTION_STARTED'
  siteId: ConstructionSiteId
  buildingId: BuildingInstanceId
  tick: number
}

export interface ConstructionProgressChangedEvent {
  type: 'CONSTRUCTION_PROGRESS_CHANGED'
  siteId: ConstructionSiteId
  buildingId: BuildingInstanceId
  completedWork: number
  requiredWork: number
  progress: number
}

export interface ConstructionPausedEvent {
  type: 'CONSTRUCTION_PAUSED'
  siteId: ConstructionSiteId
}

export interface ConstructionResumedEvent {
  type: 'CONSTRUCTION_RESUMED'
  siteId: ConstructionSiteId
}

export interface ConstructionPriorityChangedEvent {
  type: 'CONSTRUCTION_PRIORITY_CHANGED'
  siteId: ConstructionSiteId
  previous: ConstructionPriority
  current: ConstructionPriority
}

export interface ConstructionCancelledEvent {
  type: 'CONSTRUCTION_CANCELLED'
  siteId: ConstructionSiteId
  buildingId: BuildingInstanceId
  refunded: Record<string, number>
  reason: string | null
}

export interface ConstructionCompletedEvent {
  type: 'CONSTRUCTION_COMPLETED'
  siteId: ConstructionSiteId
  buildingId: BuildingInstanceId
  definitionId: BuildingId
  tick: number
}

export interface BuildingCompletedEvent {
  type: 'BUILDING_COMPLETED'
  buildingId: BuildingInstanceId
  definitionId: BuildingId
  tick: number
}

export interface ConstructionWorkforceChangedEvent {
  type: 'CONSTRUCTION_WORKFORCE_CHANGED'
  siteId: ConstructionSiteId
  previous: number
  current: number
}

export type ConstructionDomainEvent =
  | ConstructionPlannedEvent
  | ConstructionMaterialsReservedEvent
  | ConstructionMaterialsDeliveredEvent
  | ConstructionStartedEvent
  | ConstructionProgressChangedEvent
  | ConstructionPausedEvent
  | ConstructionResumedEvent
  | ConstructionPriorityChangedEvent
  | ConstructionCancelledEvent
  | ConstructionCompletedEvent
  | BuildingCompletedEvent
  | ConstructionWorkforceChangedEvent

export type ConstructionResult =
  | {
      ok: true
      state: VillageState
      site: ConstructionSite
      events: ConstructionDomainEvent[]
    }
  | {
      ok: false
      error: ConstructionError
    }
