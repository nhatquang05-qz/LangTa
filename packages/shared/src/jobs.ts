import type { BuildingId, BuildingInstanceId } from './buildings.ts'
import type { ConstructionSiteId } from './construction.ts'
import type { VillagerId, VillagerSkillId } from './villagers.ts'
import type { WorkplaceSubTaskKind } from './workplace.ts'
import type { TilePosition } from './world.ts'

export type JobId = string
export type TaskId = string
export type AssignmentId = string

export type JobType =
  | 'construction'
  | 'demolition'
  | 'wood_gathering'
  | 'stone_gathering'
  | 'clay_gathering'
  | 'resource_hauling'
  | 'farming'
  | 'planting'
  | 'watering'
  | 'harvesting'
  | 'fishing'
  | 'animal_care'
  | 'cooking'
  | 'manufacturing'
  | 'research'
  | 'maintenance'
  | 'healthcare'

export type JobCategory =
  | 'construction'
  | 'gathering'
  | 'farming'
  | 'production'
  | 'logistics'
  | 'services'
  | 'research'

export type JobStatus =
  | 'PENDING'
  | 'ACTIVE'
  | 'PAUSED'
  | 'BLOCKED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'FAILED'

export type JobPriority = 'DISABLED' | 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'

export type TaskType =
  | 'build_structure'
  | 'deliver_materials'
  | 'gather_resource'
  | 'farm_plot'
  | 'animal_care'
  | 'aquaculture_care'
  | 'craft_recipe'

export type TaskStatus =
  | 'PENDING'
  | 'RESERVED'
  | 'ASSIGNED'
  | 'TRAVELLING'
  | 'IN_PROGRESS'
  | 'SUSPENDED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'FAILED'

export type JobTarget =
  | {
      kind: 'construction_site'
      siteId: ConstructionSiteId
      buildingId: BuildingInstanceId
      definitionId: BuildingId
    }
  | {
      kind: 'building'
      buildingId: BuildingInstanceId
      definitionId: BuildingId
    }
  | {
      kind: 'natural_object'
      objectId: string
      tile: TilePosition
    }
  | {
      kind: 'deposit'
      depositId: string
      resourceId: string
      tile: TilePosition
    }

export interface JobRequirement {
  readonly preferredOccupations: readonly string[]
  readonly requiredOccupations?: readonly string[]
  readonly skillId: VillagerSkillId
  readonly minSkillLevel: number
  readonly allowFallbackOccupations: boolean
}

export interface JobDefinition {
  readonly id: string
  readonly type: JobType
  readonly name: string
  readonly description: string
  readonly category: JobCategory
  readonly requirement: JobRequirement
  readonly basePriority: JobPriority
  readonly maxWorkers: number
  readonly baseWorkRate: number
  readonly targetKind: JobTarget['kind']
  readonly interruptible: boolean
  readonly repeatable: boolean
  readonly unlockVillageLevel: number
  readonly requiredCapability: JobCategory
  readonly implemented: boolean
}

export interface TaskDefinition {
  readonly id: string
  readonly type: TaskType
  readonly jobType: JobType
  readonly name: string
  readonly interruptible: boolean
}

export interface JobInstance {
  id: JobId
  definitionId: string
  type: JobType
  category: JobCategory
  title: string
  target: JobTarget
  status: JobStatus
  priority: JobPriority
  maxWorkers: number
  desiredWorkers: number
  requiredWork: number
  completedWork: number
  createdAtTick: number
  updatedAtTick: number
  completedAtTick: number | null
  blockedReason: string | null
  taskIds: TaskId[]
}

export interface TaskInstance {
  id: TaskId
  jobId: JobId
  type: TaskType
  subTaskKind?: WorkplaceSubTaskKind
  status: TaskStatus
  priority: JobPriority
  assignedVillagerId: VillagerId | null
  assignmentId: AssignmentId | null
  movementCommandId: string | null
  targetAccessTile: TilePosition | null
  workPointTile?: TilePosition | null
  workContributed: number
  retryCount: number
  nextRetryTick: number
  createdAtTick: number
  startedAtTick: number | null
  completedAtTick: number | null
  failureReason: string | null
}

export interface TaskAssignment {
  assignmentId: AssignmentId
  taskId: TaskId
  jobId: JobId
  villagerId: VillagerId
}

export interface WorkerAssignment {
  id: AssignmentId
  villagerId: VillagerId
  jobId: JobId
  taskId: TaskId
  workplaceBuildingId: BuildingInstanceId | null
  assignedAtTick: number
  isManual: boolean
  movementCommandId: string | null
}

export interface WorkReservation {
  id: string
  jobId: JobId
  taskId: TaskId
  villagerId: VillagerId
  accessTile: TilePosition | null
  workPointId?: string
  reservedAtTick: number
  expiresAtTick: number
}

export interface WorkContribution {
  villagerId: VillagerId
  jobId: JobId
  taskId: TaskId
  siteId: ConstructionSiteId | null
  amount: number
  efficiency: number
  expGranted: number
  tick: number
}

export type WorkPolicy =
  'AUTOMATIC' | 'OCCUPATION_PREFERRED' | 'MANUAL_ONLY' | 'DISABLED'

export interface WorkerPreference {
  policy: WorkPolicy
  automaticAssignment: boolean
  categoryPriorities: Record<JobCategory, JobPriority>
}

export interface JobSchedulerConfig {
  readonly scheduleIntervalTicks: number
  readonly maxAssignmentsPerTick: number
  readonly maxPathChecksPerTick: number
  readonly retryCooldownTicks: number
  readonly maxTaskRetries: number
  readonly reservationTimeoutTicks: number
  readonly occupationMatchMultiplier: number
  readonly fallbackOccupationMultiplier: number
  readonly expPerWorkUnit: number
  readonly completionBonusExp: number
  readonly priorityWeight: number
  readonly preferenceWeight: number
  readonly occupationWeight: number
  readonly skillWeight: number
  readonly distancePenalty: number
  readonly allowUrgentPreemption: boolean
}

export interface TaskExecutionResult {
  taskId: TaskId
  jobId: JobId
  villagerId: VillagerId
  contributed: number
  expGranted: number
  status: TaskStatus
}

export type JobErrorCode =
  | 'VILLAGER_NOT_FOUND'
  | 'VILLAGER_INELIGIBLE'
  | 'VILLAGER_BUSY_NON_INTERRUPTIBLE'
  | 'JOB_NOT_FOUND'
  | 'JOB_NOT_ACTIVE'
  | 'JOB_UNIMPLEMENTED'
  | 'JOB_FULL'
  | 'TARGET_UNREACHABLE'
  | 'INVALID_PRIORITY'
  | 'INVALID_WORKER_LIMIT'
  | 'NOT_ASSIGNED'

export interface JobError {
  code: JobErrorCode
  detail?: string
}

export interface JobSummary {
  totalJobs: number
  pendingJobs: number
  activeJobs: number
  pausedJobs: number
  blockedJobs: number
  completedJobs: number
  totalWorkingAge: number
  idleWorkers: number
  travellingWorkers: number
  workingWorkers: number
}

export interface JobCreatedEvent {
  type: 'JOB_CREATED'
  jobId: JobId
  jobType: JobType
  target: JobTarget
}

export interface JobUpdatedEvent {
  type: 'JOB_UPDATED'
  jobId: JobId
  status: JobStatus
}

export interface JobPriorityChangedEvent {
  type: 'JOB_PRIORITY_CHANGED'
  jobId: JobId
  previous: JobPriority
  current: JobPriority
}

export interface JobPausedEvent {
  type: 'JOB_PAUSED'
  jobId: JobId
}

export interface JobResumedEvent {
  type: 'JOB_RESUMED'
  jobId: JobId
}

export interface JobCompletedEvent {
  type: 'JOB_COMPLETED'
  jobId: JobId
  tick: number
}

export interface JobCancelledEvent {
  type: 'JOB_CANCELLED'
  jobId: JobId
  reason: string
}

export interface TaskCreatedEvent {
  type: 'TASK_CREATED'
  taskId: TaskId
  jobId: JobId
}

export interface TaskReservedEvent {
  type: 'TASK_RESERVED'
  taskId: TaskId
  jobId: JobId
  villagerId: VillagerId
}

export interface TaskAssignedEvent {
  type: 'TASK_ASSIGNED'
  taskId: TaskId
  jobId: JobId
  assignmentId: AssignmentId
  villagerId: VillagerId
}

export interface TaskStartedEvent {
  type: 'TASK_STARTED'
  taskId: TaskId
  jobId: JobId
  assignmentId: AssignmentId
  villagerId: VillagerId
}

export interface TaskCompletedEvent {
  type: 'TASK_COMPLETED'
  taskId: TaskId
  jobId: JobId
  villagerId: VillagerId | null
}

export interface TaskCancelledEvent {
  type: 'TASK_CANCELLED'
  taskId: TaskId
  jobId: JobId
  reason: string
}

export interface TaskFailedEvent {
  type: 'TASK_FAILED'
  taskId: TaskId
  jobId: JobId
  villagerId: VillagerId | null
  reason: string
}

export interface TaskBlockedEvent {
  type: 'TASK_BLOCKED'
  taskId: TaskId
  jobId: JobId
  reason: string
}

export interface WorkerAssignedEvent {
  type: 'WORKER_ASSIGNED'
  assignmentId: AssignmentId
  villagerId: VillagerId
  jobId: JobId
  taskId: TaskId
  isManual: boolean
}

export interface WorkerReleasedEvent {
  type: 'WORKER_RELEASED'
  assignmentId: AssignmentId
  villagerId: VillagerId
  jobId: JobId
  taskId: TaskId
  reason: string
}

export interface WorkContributedEvent {
  type: 'WORK_CONTRIBUTED'
  jobId: JobId
  taskId: TaskId
  villagerId: VillagerId
  amount: number
  efficiency: number
}

export interface WorkerPreferenceChangedEvent {
  type: 'WORKER_PREFERENCE_CHANGED'
  villagerId: VillagerId
  preference: WorkerPreference
}

export interface VillagerWorkStartedEvent {
  type: 'VILLAGER_WORK_STARTED'
  villagerId: VillagerId
  jobId: JobId
  taskId: TaskId
  assignmentId: AssignmentId
}

export interface VillagerWorkStoppedEvent {
  type: 'VILLAGER_WORK_STOPPED'
  villagerId: VillagerId
  jobId: JobId
  taskId: TaskId
  reason: string
}

export type JobDomainEvent =
  | JobCreatedEvent
  | JobUpdatedEvent
  | JobPriorityChangedEvent
  | JobPausedEvent
  | JobResumedEvent
  | JobCompletedEvent
  | JobCancelledEvent
  | TaskCreatedEvent
  | TaskReservedEvent
  | TaskAssignedEvent
  | TaskStartedEvent
  | TaskCompletedEvent
  | TaskCancelledEvent
  | TaskFailedEvent
  | TaskBlockedEvent
  | WorkerAssignedEvent
  | WorkerReleasedEvent
  | WorkContributedEvent
  | WorkerPreferenceChangedEvent
  | VillagerWorkStartedEvent
  | VillagerWorkStoppedEvent
