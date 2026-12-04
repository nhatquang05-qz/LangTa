import type {
  ConstructionSite,
  JobDefinition,
  GameEvent,
  JobInstance,
  JobStatus,
  TaskInstance,
  VillageState,
} from '@langta/shared'
import type { BuildingCatalogs } from '../buildings/validation.ts'
import { areMaterialsDelivered } from '../construction/adapters.ts'
import { getJobByConstructionSiteId } from './registry.ts'
import { canTransitionJobStatus } from './stateMachine.ts'
import { releaseJobWorkers } from './commands.ts'
import { updateNavigationRegion } from '../navigation/grid.ts'
import { getOccupiedTiles } from '../buildings/footprint.ts'

function deriveJobStatusFromSite(
  site: ConstructionSite,
  tasks: readonly TaskInstance[],
): { status: JobStatus; blockedReason: string | null } {
  if (site.status === 'COMPLETED') {
    return { status: 'COMPLETED', blockedReason: null }
  }
  if (site.status === 'CANCELLED' || site.status === 'DEMOLISHED') {
    return { status: 'CANCELLED', blockedReason: site.cancellationReason }
  }
  if (site.status === 'PAUSED' || site.paused) {
    return { status: 'PAUSED', blockedReason: null }
  }
  if (site.status === 'WAITING_MATERIALS' || !areMaterialsDelivered(site)) {
    return {
      status: 'BLOCKED',
      blockedReason: 'Đang chờ nguyên liệu thi công.',
    }
  }
  const hasWorkingOrTravelling = tasks.some(
    (t) =>
      t.status === 'IN_PROGRESS' ||
      t.status === 'TRAVELLING' ||
      t.status === 'ASSIGNED',
  )
  return {
    status: hasWorkingOrTravelling ? 'ACTIVE' : 'PENDING',
    blockedReason: null,
  }
}

export function syncConstructionJobs(
  state: VillageState,
  catalogs: Pick<BuildingCatalogs, 'buildings'> &
    Partial<Pick<BuildingCatalogs, 'terrain'>>,
  jobDefs: readonly JobDefinition[] = [],
): { state: VillageState; events: GameEvent[] } {
  const events: GameEvent[] = []
  // A restored or externally completed site must not retain workers forever.
  for (const job of Object.values(state.jobs)) {
    if (
      job.target.kind !== 'construction_site' ||
      state.constructionSites[job.target.siteId] ||
      job.status === 'COMPLETED' ||
      job.status === 'CANCELLED'
    )
      continue
    const released = releaseJobWorkers(
      state,
      job.id,
      'Construction site no longer exists.',
      'CANCELLED',
    )
    state = {
      ...released.state,
      jobs: {
        ...released.state.jobs,
        [job.id]: {
          ...job,
          status: 'CANCELLED',
          updatedAtTick: state.clock.tick,
        },
      },
    }
    events.push(...released.events, {
      type: 'JOB_CANCELLED',
      jobId: job.id,
      reason: 'Construction site no longer exists.',
    })
    const building = state.buildings[job.target.buildingId]
    const definition =
      building && catalogs.buildings.find((b) => b.id === building.definitionId)
    if (building && definition && catalogs.terrain) {
      state = {
        ...state,
        navigation: updateNavigationRegion(
          state.navigation,
          getOccupiedTiles(building, definition.footprint, building.rotation),
          state.world,
          state.buildings,
          state.constructionSites,
          state.occupancy,
          catalogs.terrain,
        ),
      }
    }
  }
  const constructionDef = jobDefs.find(
    (d) => d.type === 'construction' && d.implemented,
  )
  const defId = constructionDef?.id ?? 'construction'

  let nextJobs = state.jobs
  let nextTasks = state.tasks
  let nextJobSeq = state.nextJobSeq
  let nextTaskSeq = state.nextTaskSeq
  let changed = false

  const ensureMutable = () => {
    if (!changed) {
      nextJobs = { ...state.jobs }
      nextTasks = { ...state.tasks }
      changed = true
    }
  }

  for (const site of Object.values(state.constructionSites)) {
    const building = state.buildings[site.buildingId]
    const existingJob = getJobByConstructionSiteId({ jobs: nextJobs }, site.id)

    const isUpgradeSite =
      Boolean(building) &&
      state.progression?.activeUpgrades?.[building.id]?.siteId === site.id

    const isInactive =
      site.status === 'COMPLETED' ||
      site.status === 'CANCELLED' ||
      site.status === 'DEMOLISHED' ||
      !building ||
      (building.status === 'completed' && !isUpgradeSite) ||
      building.status === 'demolished'

    if (isInactive) {
      if (
        existingJob &&
        existingJob.status !== 'COMPLETED' &&
        existingJob.status !== 'CANCELLED'
      ) {
        ensureMutable()
        const targetStatus: JobStatus =
          site.status === 'COMPLETED' ? 'COMPLETED' : 'CANCELLED'
        if (canTransitionJobStatus(existingJob.status, targetStatus)) {
          nextJobs[existingJob.id] = {
            ...existingJob,
            status: targetStatus,
            completedWork: site.completedWork,
            updatedAtTick: state.clock.tick,
            completedAtTick:
              targetStatus === 'COMPLETED' ? state.clock.tick : null,
          }
          if (targetStatus === 'COMPLETED') {
            events.push({
              type: 'JOB_COMPLETED',
              jobId: existingJob.id,
              tick: state.clock.tick,
            })
          } else {
            events.push({
              type: 'JOB_CANCELLED',
              jobId: existingJob.id,
              reason: site.cancellationReason ?? 'Construction site cancelled.',
            })
          }
        }
      }
      continue
    }

    // Active construction site -> ensure exactly 1 Construction Job exists.
    if (!existingJob) {
      ensureMutable()
      const jobId = 'job_' + nextJobSeq++
      const bDef = catalogs.buildings.find((b) => b.id === site.definitionId)
      const desiredWorkers = Math.max(1, site.workerCapacity)
      const taskIds: string[] = []
      const createdTasks: TaskInstance[] = []

      for (let i = 0; i < desiredWorkers; i++) {
        const taskId = 'task_' + nextTaskSeq++
        const task: TaskInstance = {
          id: taskId,
          jobId,
          type: 'build_structure',
          status: site.paused ? 'SUSPENDED' : 'PENDING',
          priority: site.priority,
          assignedVillagerId: null,
          assignmentId: null,
          movementCommandId: null,
          targetAccessTile: null,
          workContributed: 0,
          retryCount: 0,
          nextRetryTick: 0,
          createdAtTick: state.clock.tick,
          startedAtTick: null,
          completedAtTick: null,
          failureReason: null,
        }
        nextTasks[taskId] = task
        taskIds.push(taskId)
        createdTasks.push(task)
      }

      const derived = deriveJobStatusFromSite(site, createdTasks)
      const job: JobInstance = {
        id: jobId,
        definitionId: defId,
        type: 'construction',
        category: 'construction',
        title: `Xây dựng ${bDef?.name ?? site.definitionId}`,
        target: {
          kind: 'construction_site',
          siteId: site.id,
          buildingId: site.buildingId,
          definitionId: site.definitionId,
        },
        status: derived.status,
        priority: site.priority,
        maxWorkers: site.workerCapacity,
        desiredWorkers,
        requiredWork: site.requiredWork,
        completedWork: site.completedWork,
        createdAtTick: state.clock.tick,
        updatedAtTick: state.clock.tick,
        completedAtTick: null,
        blockedReason: derived.blockedReason,
        taskIds,
      }
      nextJobs[jobId] = job
      events.push({
        type: 'JOB_CREATED',
        jobId,
        jobType: 'construction',
        target: job.target,
      })
      for (const taskId of taskIds) {
        events.push({ type: 'TASK_CREATED', taskId, jobId })
      }
      continue
    }

    // Existing job -> synchronize status, priority, completedWork, and open task slots.
    const currentTasks = existingJob.taskIds
      .map((id) => nextTasks[id])
      .filter((t): t is TaskInstance => Boolean(t))

    const derived = deriveJobStatusFromSite(site, currentTasks)
    const activeSlotTasks = currentTasks.filter(
      (t) =>
        t.status === 'PENDING' ||
        t.status === 'RESERVED' ||
        t.status === 'ASSIGNED' ||
        t.status === 'TRAVELLING' ||
        t.status === 'IN_PROGRESS' ||
        t.status === 'SUSPENDED',
    )

    const needsSlotCreation =
      !site.paused && activeSlotTasks.length < existingJob.desiredWorkers
    const needsResumeTasks =
      !site.paused && currentTasks.some((t) => t.status === 'SUSPENDED')
    const needsSync =
      existingJob.status !== derived.status ||
      existingJob.priority !== site.priority ||
      existingJob.completedWork !== site.completedWork ||
      existingJob.blockedReason !== derived.blockedReason ||
      needsSlotCreation ||
      needsResumeTasks

    if (needsSync) {
      ensureMutable()
      const updatedTaskIds = existingJob.taskIds.slice()
      if (needsResumeTasks) {
        for (const t of currentTasks) {
          if (t.status === 'SUSPENDED') {
            nextTasks[t.id] = {
              ...t,
              status: 'PENDING',
              priority: site.priority,
            }
          }
        }
      }
      if (needsSlotCreation) {
        const toCreate = existingJob.desiredWorkers - activeSlotTasks.length
        for (let i = 0; i < toCreate; i++) {
          const taskId = 'task_' + nextTaskSeq++
          nextTasks[taskId] = {
            id: taskId,
            jobId: existingJob.id,
            type: 'build_structure',
            status: 'PENDING',
            priority: site.priority,
            assignedVillagerId: null,
            assignmentId: null,
            movementCommandId: null,
            targetAccessTile: null,
            workContributed: 0,
            retryCount: 0,
            nextRetryTick: 0,
            createdAtTick: state.clock.tick,
            startedAtTick: null,
            completedAtTick: null,
            failureReason: null,
          }
          updatedTaskIds.push(taskId)
          events.push({ type: 'TASK_CREATED', taskId, jobId: existingJob.id })
        }
      }
      // Keep task priorities synced with job priority.
      for (const id of updatedTaskIds) {
        const t = nextTasks[id]
        if (t && t.priority !== site.priority) {
          nextTasks[id] = { ...t, priority: site.priority }
        }
      }

      const prevStatus = existingJob.status
      nextJobs[existingJob.id] = {
        ...existingJob,
        status: derived.status,
        priority: site.priority,
        completedWork: site.completedWork,
        blockedReason: derived.blockedReason,
        updatedAtTick: state.clock.tick,
        taskIds: updatedTaskIds,
      }
      if (prevStatus !== derived.status) {
        events.push({
          type: 'JOB_UPDATED',
          jobId: existingJob.id,
          status: derived.status,
        })
      }
    }
  }

  if (!changed) return { state, events }
  return {
    state: {
      ...state,
      jobs: nextJobs,
      tasks: nextTasks,
      nextJobSeq,
      nextTaskSeq,
    },
    events,
  }
}
