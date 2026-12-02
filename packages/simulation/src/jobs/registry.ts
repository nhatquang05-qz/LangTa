import type {
  BuildingInstanceId,
  ConstructionSiteId,
  JobId,
  JobInstance,
  JobPriority,
  JobStatus,
  JobSummary,
  JobType,
  TaskInstance,
  VillagerId,
  VillageState,
  WorkerAssignment,
} from '@langta/shared'
import { JOB_PRIORITY_RANK } from './stateMachine.ts'

export function compareJobsByPriority(a: JobInstance, b: JobInstance): number {
  const rankDiff = JOB_PRIORITY_RANK[b.priority] - JOB_PRIORITY_RANK[a.priority]
  if (rankDiff !== 0) return rankDiff
  if (a.createdAtTick !== b.createdAtTick)
    return a.createdAtTick - b.createdAtTick
  return a.id.localeCompare(b.id)
}

export function getJobById(
  state: Pick<VillageState, 'jobs'>,
  jobId: JobId,
): JobInstance | undefined {
  return state.jobs[jobId]
}

export function getAllJobs(state: Pick<VillageState, 'jobs'>): JobInstance[] {
  return Object.values(state.jobs).sort(compareJobsByPriority)
}

export function getAvailableJobs(
  state: Pick<VillageState, 'jobs'>,
): JobInstance[] {
  return getAllJobs(state).filter(
    (j) =>
      (j.status === 'PENDING' || j.status === 'ACTIVE') &&
      j.priority !== 'DISABLED' &&
      j.desiredWorkers > 0,
  )
}

export function getActiveJobs(
  state: Pick<VillageState, 'jobs'>,
): JobInstance[] {
  return getAllJobs(state).filter(
    (j) =>
      j.status === 'PENDING' ||
      j.status === 'ACTIVE' ||
      j.status === 'PAUSED' ||
      j.status === 'BLOCKED',
  )
}

export function getJobsByType(
  state: Pick<VillageState, 'jobs'>,
  type: JobType,
): JobInstance[] {
  return getAllJobs(state).filter((j) => j.type === type)
}

export function getJobsByStatus(
  state: Pick<VillageState, 'jobs'>,
  status: JobStatus,
): JobInstance[] {
  return getAllJobs(state).filter((j) => j.status === status)
}

export function getJobsByPriority(
  state: Pick<VillageState, 'jobs'>,
  priority: JobPriority,
): JobInstance[] {
  return getAllJobs(state).filter((j) => j.priority === priority)
}

export function getJobByConstructionSiteId(
  state: Pick<VillageState, 'jobs'>,
  siteId: ConstructionSiteId,
): JobInstance | undefined {
  for (const job of Object.values(state.jobs)) {
    if (
      job.target.kind === 'construction_site' &&
      job.target.siteId === siteId
    ) {
      return job
    }
  }
  return undefined
}

export function getJobsByWorkplace(
  state: Pick<VillageState, 'jobs'>,
  buildingId: BuildingInstanceId,
): JobInstance[] {
  return getAllJobs(state).filter(
    (j) =>
      (j.target.kind === 'construction_site' || j.target.kind === 'building') &&
      j.target.buildingId === buildingId,
  )
}

export function getJobTasks(
  state: Pick<VillageState, 'jobs' | 'tasks'>,
  jobId: JobId,
): TaskInstance[] {
  const job = state.jobs[jobId]
  if (!job) return []
  const list: TaskInstance[] = []
  for (const taskId of job.taskIds) {
    const task = state.tasks[taskId]
    if (task) list.push(task)
  }
  return list
}

export function getPendingTasks(
  state: Pick<VillageState, 'jobs' | 'tasks'>,
): TaskInstance[] {
  const pending: TaskInstance[] = []
  for (const job of getAvailableJobs(state)) {
    for (const taskId of job.taskIds) {
      const task = state.tasks[taskId]
      if (
        task &&
        task.status === 'PENDING' &&
        task.assignedVillagerId === null
      ) {
        pending.push(task)
      }
    }
  }
  return pending
}

export function getJobAssignments(
  state: Pick<VillageState, 'assignments'>,
  jobId: JobId,
): WorkerAssignment[] {
  return Object.values(state.assignments)
    .filter((a) => a.jobId === jobId)
    .sort(
      (a, b) => a.assignedAtTick - b.assignedAtTick || a.id.localeCompare(b.id),
    )
}

export function getVillagerAssignment(
  state: Pick<VillageState, 'villagers' | 'assignments'>,
  villagerId: VillagerId,
): WorkerAssignment | undefined {
  const v = state.villagers[villagerId]
  if (!v?.currentAssignmentId) return undefined
  return state.assignments[v.currentAssignmentId]
}

export function getJobAssignedToVillager(
  state: Pick<VillageState, 'villagers' | 'jobs'>,
  villagerId: VillagerId,
): JobInstance | undefined {
  const v = state.villagers[villagerId]
  if (!v?.currentJobId) return undefined
  return state.jobs[v.currentJobId]
}

export function getJobWorkerCounts(
  state: Pick<VillageState, 'jobs' | 'tasks'>,
  jobId: JobId,
): {
  desired: number
  max: number
  assigned: number
  travelling: number
  working: number
} {
  const job = state.jobs[jobId]
  if (!job) {
    return { desired: 0, max: 0, assigned: 0, travelling: 0, working: 0 }
  }
  let assigned = 0
  let travelling = 0
  let working = 0
  for (const taskId of job.taskIds) {
    const t = state.tasks[taskId]
    if (!t || !t.assignedVillagerId) continue
    if (
      t.status === 'ASSIGNED' ||
      t.status === 'TRAVELLING' ||
      t.status === 'IN_PROGRESS'
    ) {
      assigned++
      if (t.status === 'TRAVELLING') travelling++
      if (t.status === 'IN_PROGRESS') working++
    }
  }
  return {
    desired: job.desiredWorkers,
    max: job.maxWorkers,
    assigned,
    travelling,
    working,
  }
}

export function getJobSummary(
  state: Pick<VillageState, 'jobs' | 'tasks' | 'villagers' | 'assignments'>,
): JobSummary {
  let pendingJobs = 0
  let activeJobs = 0
  let pausedJobs = 0
  let blockedJobs = 0
  let completedJobs = 0

  for (const job of Object.values(state.jobs)) {
    if (job.status === 'PENDING') pendingJobs++
    else if (job.status === 'ACTIVE') activeJobs++
    else if (job.status === 'PAUSED') pausedJobs++
    else if (job.status === 'BLOCKED') blockedJobs++
    else if (job.status === 'COMPLETED') completedJobs++
  }

  let totalWorkingAge = 0
  let idleWorkers = 0
  let travellingWorkers = 0
  let workingWorkers = 0
  for (const v of Object.values(state.villagers)) {
    if (v.lifeStage !== 'adult') continue
    totalWorkingAge++
    if (!v.currentTaskId) {
      idleWorkers++
      continue
    }
    const task = state.tasks[v.currentTaskId]
    if (task?.status === 'IN_PROGRESS') workingWorkers++
    else if (task?.status === 'TRAVELLING' || task?.status === 'ASSIGNED') {
      travellingWorkers++
    } else {
      idleWorkers++
    }
  }

  return {
    totalJobs: Object.keys(state.jobs).length,
    pendingJobs,
    activeJobs,
    pausedJobs,
    blockedJobs,
    completedJobs,
    totalWorkingAge,
    idleWorkers,
    travellingWorkers,
    workingWorkers,
  }
}
