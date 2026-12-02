import type {
  JobPriority,
  JobSchedulerConfig,
  JobStatus,
  TaskStatus,
  WorkerPreference,
} from '@langta/shared'

export const JOB_PRIORITY_RANK: Readonly<Record<JobPriority, number>> =
  Object.freeze({
    URGENT: 4,
    HIGH: 3,
    NORMAL: 2,
    LOW: 1,
    DISABLED: 0,
  })

export const ALLOWED_JOB_TRANSITIONS: Readonly<
  Record<JobStatus, readonly JobStatus[]>
> = Object.freeze({
  PENDING: ['ACTIVE', 'PAUSED', 'BLOCKED', 'COMPLETED', 'CANCELLED', 'FAILED'],
  ACTIVE: ['PENDING', 'PAUSED', 'BLOCKED', 'COMPLETED', 'CANCELLED', 'FAILED'],
  PAUSED: ['PENDING', 'ACTIVE', 'BLOCKED', 'CANCELLED'],
  BLOCKED: ['PENDING', 'ACTIVE', 'PAUSED', 'CANCELLED', 'FAILED'],
  COMPLETED: [],
  CANCELLED: [],
  FAILED: ['PENDING', 'CANCELLED'],
})

export const ALLOWED_TASK_TRANSITIONS: Readonly<
  Record<TaskStatus, readonly TaskStatus[]>
> = Object.freeze({
  PENDING: [
    'RESERVED',
    'ASSIGNED',
    'TRAVELLING',
    'SUSPENDED',
    'CANCELLED',
    'FAILED',
  ],
  RESERVED: ['ASSIGNED', 'TRAVELLING', 'PENDING', 'CANCELLED', 'FAILED'],
  ASSIGNED: [
    'TRAVELLING',
    'IN_PROGRESS',
    'PENDING',
    'SUSPENDED',
    'CANCELLED',
    'FAILED',
  ],
  TRAVELLING: [
    'IN_PROGRESS',
    'PENDING',
    'SUSPENDED',
    'COMPLETED',
    'CANCELLED',
    'FAILED',
  ],
  IN_PROGRESS: ['COMPLETED', 'PENDING', 'SUSPENDED', 'CANCELLED', 'FAILED'],
  SUSPENDED: ['PENDING', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
  FAILED: ['PENDING', 'CANCELLED'],
})

export function canTransitionJobStatus(
  from: JobStatus,
  to: JobStatus,
): boolean {
  if (from === to) return true
  return ALLOWED_JOB_TRANSITIONS[from].includes(to)
}

export function canTransitionTaskStatus(
  from: TaskStatus,
  to: TaskStatus,
): boolean {
  if (from === to) return true
  return ALLOWED_TASK_TRANSITIONS[from].includes(to)
}

export const FALLBACK_JOB_SCHEDULER_CONFIG: JobSchedulerConfig = Object.freeze({
  scheduleIntervalTicks: 1,
  maxAssignmentsPerTick: 12,
  maxPathChecksPerTick: 16,
  retryCooldownTicks: 4,
  maxTaskRetries: 3,
  reservationTimeoutTicks: 180,
  occupationMatchMultiplier: 1.0,
  fallbackOccupationMultiplier: 0.7,
  expPerWorkUnit: 1.0,
  completionBonusExp: 5,
  priorityWeight: 1000,
  preferenceWeight: 120,
  occupationWeight: 80,
  skillWeight: 10,
  distancePenalty: 1.5,
  allowUrgentPreemption: true,
})

export function createDefaultWorkerPreference(): WorkerPreference {
  return {
    policy: 'OCCUPATION_PREFERRED',
    automaticAssignment: true,
    categoryPriorities: {
      construction: 'NORMAL',
      gathering: 'NORMAL',
      farming: 'NORMAL',
      production: 'NORMAL',
      logistics: 'NORMAL',
      services: 'NORMAL',
      research: 'NORMAL',
    },
  }
}
