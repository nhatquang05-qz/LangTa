import type {
  ConstructionPriority,
  GameEvent,
  JobDefinition,
  JobError,
  JobId,
  JobInstance,
  JobPriority,
  JobSchedulerConfig,
  LifeStageDefinition,
  NavigationConfig,
  TaskInstance,
  TaskStatus,
  TilePosition,
  VillagerId,
  VillagerInstance,
  VillagerTraitDefinition,
  VillageState,
  WorkerAssignment,
  WorkerPreference,
  WorkReservation,
} from '@langta/shared'
import type { BuildingCatalogs } from '../buildings/validation.ts'
import type { PathCache } from '../navigation/astar.ts'
import {
  cancelMovement,
  requestMoveToBuilding,
  requestMoveToNaturalObject,
  requestMoveToTile,
} from '../navigation/commands.ts'
import { FALLBACK_NAVIGATION_CONFIG } from '../navigation/grid.ts'
import { resolveFacingDirection } from '../navigation/speed.ts'
import { facingToVillagerFacing } from '@langta/shared'
import { findJobDefinition, isVillagerEligibleForJob } from './efficiency.ts'
import { getJobAssignments, getJobTasks } from './registry.ts'
import {
  canTransitionTaskStatus,
  FALLBACK_JOB_SCHEDULER_CONFIG,
} from './stateMachine.ts'

export type JobCommandResult =
  | { ok: true; state: VillageState; events: GameEvent[] }
  | { ok: false; error: JobError; events: GameEvent[] }

export function cleanupExpiredWorkReservations(
  reservations: Record<string, WorkReservation>,
  currentTick: number,
): Record<string, WorkReservation> {
  let changed = false
  for (const r of Object.values(reservations)) {
    if (r.expiresAtTick < currentTick) {
      changed = true
      break
    }
  }
  if (!changed) return reservations
  const next: Record<string, WorkReservation> = {}
  for (const [k, r] of Object.entries(reservations)) {
    if (r.expiresAtTick >= currentTick) next[k] = r
  }
  return next
}

function removeReservationsForTask(
  reservations: Record<string, WorkReservation>,
  taskId: string,
): Record<string, WorkReservation> {
  let changed = false
  for (const r of Object.values(reservations)) {
    if (r.taskId === taskId) {
      changed = true
      break
    }
  }
  if (!changed) return reservations
  const next: Record<string, WorkReservation> = {}
  for (const [k, r] of Object.entries(reservations)) {
    if (r.taskId !== taskId) next[k] = r
  }
  return next
}

export function unassignVillagerFromJob(
  state: VillageState,
  villagerId: VillagerId,
  reason = 'Unassigned',
  nextTaskStatus: TaskStatus = 'PENDING',
): JobCommandResult {
  const villager = state.villagers[villagerId]
  if (!villager) {
    return {
      ok: false,
      error: { code: 'VILLAGER_NOT_FOUND', detail: villagerId },
      events: [],
    }
  }
  if (!villager.currentAssignmentId || !villager.currentTaskId) {
    return {
      ok: false,
      error: { code: 'NOT_ASSIGNED', detail: villagerId },
      events: [],
    }
  }

  const assignment = state.assignments[villager.currentAssignmentId]
  const task = state.tasks[villager.currentTaskId]
  const events: GameEvent[] = []

  let workingState = state
  if (
    task?.movementCommandId &&
    villager.movement.commandId === task.movementCommandId &&
    (villager.movement.status === 'MOVING' ||
      villager.movement.status === 'BLOCKED' ||
      villager.movement.status === 'PATH_PENDING')
  ) {
    const cancelledMove = cancelMovement(workingState, villagerId, reason)
    workingState = cancelledMove.state
    events.push(...cancelledMove.events)
  }

  const nextAssignments = { ...workingState.assignments }
  if (assignment) delete nextAssignments[assignment.id]

  const nextTasks = { ...workingState.tasks }
  const wasWorking = task?.status === 'IN_PROGRESS'
  if (task) {
    const resolvedStatus: TaskStatus = canTransitionTaskStatus(
      task.status,
      nextTaskStatus,
    )
      ? nextTaskStatus
      : task.status
    nextTasks[task.id] = {
      ...task,
      status: resolvedStatus,
      assignedVillagerId: null,
      assignmentId: null,
      movementCommandId: null,
      targetAccessTile: null,
    }
  }

  const nextReservations = task
    ? removeReservationsForTask(workingState.workReservations, task.id)
    : workingState.workReservations

  const curVillager = workingState.villagers[villagerId]
  const nextVillager: VillagerInstance = {
    ...curVillager,
    currentJobId: null,
    currentTaskId: null,
    currentAssignmentId: null,
    workplaceBuildingId: null,
    state:
      curVillager.state === 'BUILDING' ||
      curVillager.state === 'WORKING' ||
      curVillager.state === 'MOVING' ||
      curVillager.state === 'WAITING'
        ? 'IDLE'
        : curVillager.state,
  }

  if (wasWorking && task) {
    events.push({
      type: 'VILLAGER_WORK_STOPPED',
      villagerId,
      jobId: task.jobId,
      taskId: task.id,
      reason,
    })
  }
  if (assignment) {
    events.push({
      type: 'WORKER_RELEASED',
      assignmentId: assignment.id,
      villagerId,
      jobId: assignment.jobId,
      taskId: assignment.taskId,
      reason,
    })
  }

  return {
    ok: true,
    state: {
      ...workingState,
      villagers: { ...workingState.villagers, [villagerId]: nextVillager },
      tasks: nextTasks,
      assignments: nextAssignments,
      workReservations: nextReservations,
    },
    events,
  }
}

export function releaseJobWorkers(
  state: VillageState,
  jobId: JobId,
  reason: string,
  nextTaskStatus: TaskStatus = 'PENDING',
): { state: VillageState; events: GameEvent[] } {
  const job = state.jobs[jobId]
  if (!job) return { state, events: [] }

  let current = state
  const events: GameEvent[] = []
  const assignments = getJobAssignments(current, jobId)
  for (const a of assignments) {
    const res = unassignVillagerFromJob(
      current,
      a.villagerId,
      reason,
      nextTaskStatus,
    )
    if (res.ok) {
      current = res.state
      events.push(...res.events)
    }
  }

  // Also update any remaining unassigned tasks of this job and remove leftover reservations.
  let nextTasks = current.tasks
  let tasksChanged = false
  for (const taskId of job.taskIds) {
    const t = current.tasks[taskId]
    if (
      t &&
      t.status !== 'COMPLETED' &&
      t.status !== 'CANCELLED' &&
      t.status !== nextTaskStatus &&
      canTransitionTaskStatus(t.status, nextTaskStatus)
    ) {
      if (!tasksChanged) {
        nextTasks = { ...current.tasks }
        tasksChanged = true
      }
      nextTasks[taskId] = {
        ...t,
        status: nextTaskStatus,
        assignedVillagerId: null,
        assignmentId: null,
        movementCommandId: null,
        targetAccessTile: null,
        completedAtTick:
          nextTaskStatus === 'COMPLETED'
            ? current.clock.tick
            : t.completedAtTick,
      }
      if (nextTaskStatus === 'CANCELLED') {
        events.push({ type: 'TASK_CANCELLED', taskId, jobId, reason })
      } else if (nextTaskStatus === 'COMPLETED') {
        events.push({
          type: 'TASK_COMPLETED',
          taskId,
          jobId,
          villagerId: t.assignedVillagerId,
        })
      }
    }
  }

  const nextReservations: Record<string, WorkReservation> = {}
  let resChanged = false
  for (const [k, r] of Object.entries(current.workReservations)) {
    if (r.jobId === jobId) {
      resChanged = true
    } else {
      nextReservations[k] = r
    }
  }

  if (!tasksChanged && !resChanged) return { state: current, events }
  return {
    state: {
      ...current,
      tasks: nextTasks,
      workReservations: resChanged
        ? nextReservations
        : current.workReservations,
    },
    events,
  }
}

export function assignVillagerToJob(
  state: VillageState,
  villagerId: VillagerId,
  jobId: JobId,
  catalogs: Pick<BuildingCatalogs, 'buildings'>,
  jobDefs: readonly JobDefinition[],
  isManual = false,
  lifeStages?: readonly LifeStageDefinition[],
  navConfig: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  schedulerConfig: JobSchedulerConfig = FALLBACK_JOB_SCHEDULER_CONFIG,
  explicitOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
  cache?: PathCache,
): JobCommandResult {
  const villager = state.villagers[villagerId]
  if (!villager) {
    return {
      ok: false,
      error: { code: 'VILLAGER_NOT_FOUND', detail: villagerId },
      events: [],
    }
  }
  const job = state.jobs[jobId]
  if (!job) {
    return {
      ok: false,
      error: { code: 'JOB_NOT_FOUND', detail: jobId },
      events: [],
    }
  }
  const def = findJobDefinition(jobDefs, job.definitionId)
  if (!def || !def.implemented) {
    return {
      ok: false,
      error: { code: 'JOB_UNIMPLEMENTED', detail: job.definitionId },
      events: [],
    }
  }

  const eligibility = isVillagerEligibleForJob(
    state,
    villager,
    job,
    jobDefs,
    lifeStages,
    isManual,
  )
  if (!eligibility.eligible) {
    return {
      ok: false,
      error: { code: 'VILLAGER_INELIGIBLE', detail: eligibility.reason },
      events: [],
    }
  }

  // Find an available PENDING task slot (respecting desiredWorkers).
  const jobTasks = getJobTasks(state, jobId)
  const activeAssigned = jobTasks.filter(
    (t) =>
      t.assignedVillagerId !== null &&
      (t.status === 'ASSIGNED' ||
        t.status === 'TRAVELLING' ||
        t.status === 'IN_PROGRESS'),
  ).length
  if (
    activeAssigned >= job.desiredWorkers ||
    activeAssigned >= job.maxWorkers
  ) {
    return {
      ok: false,
      error: { code: 'JOB_FULL', detail: jobId },
      events: [],
    }
  }

  const openTask = jobTasks.find(
    (t) =>
      t.status === 'PENDING' &&
      t.assignedVillagerId === null &&
      (isManual || t.nextRetryTick <= state.clock.tick),
  )
  if (!openTask) {
    return {
      ok: false,
      error: { code: 'JOB_FULL', detail: 'No open task slot available.' },
      events: [],
    }
  }

  // If manual assignment on a villager who already has another job, check interruptibility first.
  if (villager.currentAssignmentId && villager.currentJobId) {
    const oldJob = state.jobs[villager.currentJobId]
    const oldDef = oldJob
      ? findJobDefinition(jobDefs, oldJob.definitionId)
      : null
    if (oldDef && !oldDef.interruptible) {
      return {
        ok: false,
        error: { code: 'VILLAGER_BUSY_NON_INTERRUPTIBLE', detail: oldJob?.id },
        events: [],
      }
    }
  }

  const requestMoveForTarget = (s: VillageState) => {
    const prio = job.priority === 'DISABLED' ? 'NORMAL' : job.priority
    if (
      job.target.kind === 'construction_site' ||
      job.target.kind === 'building'
    ) {
      return requestMoveToBuilding(
        s,
        villagerId,
        job.target.buildingId,
        catalogs,
        prio,
        navConfig,
        traitCatalog,
        explicitOffsets,
        cache,
      )
    }
    if (job.target.kind === 'natural_object') {
      return requestMoveToNaturalObject(
        s,
        villagerId,
        job.target.objectId,
        catalogs,
        prio,
        navConfig,
        traitCatalog,
        cache,
      )
    }
    return requestMoveToTile(
      s,
      villagerId,
      job.target.tile,
      catalogs,
      prio,
      navConfig,
      traitCatalog,
      cache,
    )
  }

  const targetBuildingId =
    job.target.kind === 'construction_site' || job.target.kind === 'building'
      ? job.target.buildingId
      : null

  const moveAttempt = requestMoveForTarget(state)
  if (!moveAttempt.result.ok) {
    return {
      ok: false,
      error: {
        code: 'TARGET_UNREACHABLE',
        detail: moveAttempt.result.failureReason ?? 'Target unreachable.',
      },
      events: moveAttempt.events,
    }
  }

  // Now safely release previous assignment (if any) on the original state, then apply movement.
  let workingState = state
  const events: GameEvent[] = []
  if (villager.currentAssignmentId) {
    const released = unassignVillagerFromJob(
      workingState,
      villagerId,
      isManual ? 'Reassigned manually' : 'Preempted',
      'PENDING',
    )
    if (released.ok) {
      workingState = released.state
      events.push(...released.events)
    }
  }

  const moveExec = requestMoveForTarget(workingState)
  if (!moveExec.result.ok) {
    return {
      ok: false,
      error: {
        code: 'TARGET_UNREACHABLE',
        detail: moveExec.result.failureReason ?? 'Target unreachable.',
      },
      events: [...events, ...moveExec.events],
    }
  }

  workingState = moveExec.state
  events.push(...moveExec.events)

  const assignmentId = 'assign_' + workingState.nextAssignmentSeq
  const nextAssignmentSeq = workingState.nextAssignmentSeq + 1
  const accessTile = moveExec.result.pathResult?.actualTarget ?? null
  const arrivedNow = moveExec.result.status === 'ARRIVED'
  const commandId = moveExec.result.commandId

  const assignment: WorkerAssignment = {
    id: assignmentId,
    villagerId,
    jobId,
    taskId: openTask.id,
    workplaceBuildingId: targetBuildingId,
    assignedAtTick: workingState.clock.tick,
    isManual,
    movementCommandId: commandId,
  }

  const reservationId = 'wres_' + openTask.id
  const reservation: WorkReservation = {
    id: reservationId,
    jobId,
    taskId: openTask.id,
    villagerId,
    accessTile,
    reservedAtTick: workingState.clock.tick,
    expiresAtTick:
      workingState.clock.tick + schedulerConfig.reservationTimeoutTicks,
  }

  const updatedTask: TaskInstance = {
    ...workingState.tasks[openTask.id],
    status: arrivedNow ? 'IN_PROGRESS' : 'TRAVELLING',
    assignedVillagerId: villagerId,
    assignmentId,
    movementCommandId: commandId,
    targetAccessTile: accessTile,
    workPointTile: accessTile,
    startedAtTick: arrivedNow ? workingState.clock.tick : null,
    failureReason: null,
  }

  const curVillager = workingState.villagers[villagerId]
  const targetBuilding = targetBuildingId
    ? workingState.buildings[targetBuildingId]
    : null
  let facing = curVillager.movement.facing
  if (arrivedNow && targetBuilding) {
    facing = resolveFacingDirection(
      targetBuilding.x - curVillager.position.x,
      targetBuilding.y - curVillager.position.y,
      facing,
    )
  }

  const nextVillagerState = arrivedNow
    ? job.category === 'gathering'
      ? 'GATHERING'
      : job.type === 'construction'
        ? 'BUILDING'
        : 'WORKING'
    : 'MOVING'

  const updatedVillager: VillagerInstance = {
    ...curVillager,
    currentJobId: jobId,
    currentTaskId: openTask.id,
    currentAssignmentId: assignmentId,
    workplaceBuildingId: targetBuildingId,
    state: nextVillagerState,
    facing: facingToVillagerFacing(facing),
    movement: {
      ...curVillager.movement,
      facing,
    },
  }

  const updatedJob: JobInstance = {
    ...workingState.jobs[jobId],
    status: 'ACTIVE',
    blockedReason: null,
    updatedAtTick: workingState.clock.tick,
  }

  // Keep ConstructionSite status synced to UNDER_CONSTRUCTION when workers are active.
  let nextSites = workingState.constructionSites
  if (job.target.kind === 'construction_site') {
    const site = workingState.constructionSites[job.target.siteId]
    if (site && site.status === 'WAITING_WORKERS') {
      nextSites = {
        ...workingState.constructionSites,
        [site.id]: {
          ...site,
          status: 'UNDER_CONSTRUCTION',
          startedAtTick: site.startedAtTick ?? workingState.clock.tick,
        },
      }
    }
  }

  events.push(
    { type: 'TASK_RESERVED', taskId: openTask.id, jobId, villagerId },
    {
      type: 'TASK_ASSIGNED',
      taskId: openTask.id,
      jobId,
      assignmentId,
      villagerId,
    },
    {
      type: 'WORKER_ASSIGNED',
      assignmentId,
      villagerId,
      jobId,
      taskId: openTask.id,
      isManual,
    },
  )
  if (arrivedNow) {
    events.push(
      {
        type: 'TASK_STARTED',
        taskId: openTask.id,
        jobId,
        assignmentId,
        villagerId,
      },
      {
        type: 'VILLAGER_WORK_STARTED',
        villagerId,
        jobId,
        taskId: openTask.id,
        assignmentId,
      },
    )
  }

  return {
    ok: true,
    state: {
      ...workingState,
      villagers: { ...workingState.villagers, [villagerId]: updatedVillager },
      jobs: { ...workingState.jobs, [jobId]: updatedJob },
      tasks: { ...workingState.tasks, [openTask.id]: updatedTask },
      assignments: { ...workingState.assignments, [assignmentId]: assignment },
      workReservations: {
        ...workingState.workReservations,
        [reservationId]: reservation,
      },
      constructionSites: nextSites,
      nextAssignmentSeq,
    },
    events,
  }
}

export function setWorkerPreference(
  state: VillageState,
  villagerId: VillagerId,
  patch: Partial<Omit<WorkerPreference, 'categoryPriorities'>> & {
    categoryPriorities?: Partial<WorkerPreference['categoryPriorities']>
  },
): JobCommandResult {
  const villager = state.villagers[villagerId]
  if (!villager) {
    return {
      ok: false,
      error: { code: 'VILLAGER_NOT_FOUND', detail: villagerId },
      events: [],
    }
  }
  const nextPref: WorkerPreference = {
    policy: patch.policy ?? villager.workPreference.policy,
    automaticAssignment:
      patch.automaticAssignment ?? villager.workPreference.automaticAssignment,
    categoryPriorities: {
      ...villager.workPreference.categoryPriorities,
      ...(patch.categoryPriorities ?? {}),
    },
  }
  const nextVillager: VillagerInstance = {
    ...villager,
    workPreference: nextPref,
  }
  return {
    ok: true,
    state: {
      ...state,
      villagers: { ...state.villagers, [villagerId]: nextVillager },
    },
    events: [
      {
        type: 'WORKER_PREFERENCE_CHANGED',
        villagerId,
        preference: nextPref,
      },
    ],
  }
}

export function setAutomaticAssignment(
  state: VillageState,
  villagerId: VillagerId,
  enabled: boolean,
): JobCommandResult {
  return setWorkerPreference(state, villagerId, {
    automaticAssignment: enabled,
    policy: enabled ? 'OCCUPATION_PREFERRED' : 'MANUAL_ONLY',
  })
}

export function setJobPriority(
  state: VillageState,
  jobId: JobId,
  priority: JobPriority,
): JobCommandResult {
  const job = state.jobs[jobId]
  if (!job) {
    return {
      ok: false,
      error: { code: 'JOB_NOT_FOUND', detail: jobId },
      events: [],
    }
  }
  if (
    priority !== 'DISABLED' &&
    priority !== 'LOW' &&
    priority !== 'NORMAL' &&
    priority !== 'HIGH' &&
    priority !== 'URGENT'
  ) {
    return {
      ok: false,
      error: { code: 'INVALID_PRIORITY', detail: String(priority) },
      events: [],
    }
  }

  const previous = job.priority
  const nextJobs = {
    ...state.jobs,
    [jobId]: { ...job, priority, updatedAtTick: state.clock.tick },
  }
  const nextTasks = { ...state.tasks }
  for (const taskId of job.taskIds) {
    const t = nextTasks[taskId]
    if (t && t.status !== 'COMPLETED' && t.status !== 'CANCELLED') {
      nextTasks[taskId] = { ...t, priority }
    }
  }

  // Synchronize ConstructionSite / Farm / Production priority (single authoritative priority).
  let nextSites = state.constructionSites
  let nextFarms = state.farms
  let nextProductions = state.productions
  if (job.target.kind === 'construction_site' && priority !== 'DISABLED') {
    const site = state.constructionSites[job.target.siteId]
    if (site) {
      nextSites = {
        ...state.constructionSites,
        [site.id]: { ...site, priority: priority as ConstructionPriority },
      }
    }
  } else if (job.target.kind === 'building') {
    const bid = job.target.buildingId
    const farm = Object.values(state.farms).find((f) => f.buildingId === bid)
    if (farm) {
      nextFarms = { ...state.farms, [farm.id]: { ...farm, priority } }
    }
    const prod = Object.values(state.productions).find(
      (p) => p.buildingId === bid,
    )
    if (prod) {
      nextProductions = {
        ...state.productions,
        [prod.id]: { ...prod, priority },
      }
    }
  }

  return {
    ok: true,
    state: {
      ...state,
      jobs: nextJobs,
      tasks: nextTasks,
      constructionSites: nextSites,
      farms: nextFarms,
      productions: nextProductions,
    },
    events: [
      {
        type: 'JOB_PRIORITY_CHANGED',
        jobId,
        previous,
        current: priority,
      },
    ],
  }
}

export function setJobWorkerLimit(
  state: VillageState,
  jobId: JobId,
  desiredWorkers: number,
): JobCommandResult {
  const job = state.jobs[jobId]
  if (!job) {
    return {
      ok: false,
      error: { code: 'JOB_NOT_FOUND', detail: jobId },
      events: [],
    }
  }
  if (
    !Number.isInteger(desiredWorkers) ||
    desiredWorkers < 0 ||
    desiredWorkers > job.maxWorkers
  ) {
    return {
      ok: false,
      error: {
        code: 'INVALID_WORKER_LIMIT',
        detail: `Must be 0..${job.maxWorkers}`,
      },
      events: [],
    }
  }

  let workingState = state
  const events: GameEvent[] = []

  // If reducing desired workers below active assigned count, release excess workers deterministically.
  const activeAssignments = getJobAssignments(workingState, jobId)
  if (activeAssignments.length > desiredWorkers) {
    const sortedForRelease = activeAssignments.slice().sort((a, b) => {
      const ta = workingState.tasks[a.taskId]
      const tb = workingState.tasks[b.taskId]
      // Release travelling workers before actively working ones, then newest first.
      const aTrav = ta?.status === 'TRAVELLING' ? 0 : 1
      const bTrav = tb?.status === 'TRAVELLING' ? 0 : 1
      if (aTrav !== bTrav) return aTrav - bTrav
      return b.assignedAtTick - a.assignedAtTick || b.id.localeCompare(a.id)
    })
    const excess = activeAssignments.length - desiredWorkers
    for (let i = 0; i < excess; i++) {
      const res = unassignVillagerFromJob(
        workingState,
        sortedForRelease[i].villagerId,
        'Worker limit reduced',
        'CANCELLED',
      )
      if (res.ok) {
        workingState = res.state
        events.push(...res.events)
      }
    }
  }

  // Trim excess PENDING tasks if needed.
  const nextTasks = { ...workingState.tasks }
  const currentJob = workingState.jobs[jobId]
  const activeSlotTasks = currentJob.taskIds
    .map((id) => nextTasks[id])
    .filter(
      (t): t is TaskInstance =>
        Boolean(t) &&
        (t.status === 'PENDING' ||
          t.status === 'ASSIGNED' ||
          t.status === 'TRAVELLING' ||
          t.status === 'IN_PROGRESS'),
    )
  if (activeSlotTasks.length > desiredWorkers) {
    let toCancel = activeSlotTasks.length - desiredWorkers
    for (let i = activeSlotTasks.length - 1; i >= 0 && toCancel > 0; i--) {
      const t = activeSlotTasks[i]
      if (t.status === 'PENDING' && t.assignedVillagerId === null) {
        nextTasks[t.id] = { ...t, status: 'CANCELLED' }
        events.push({
          type: 'TASK_CANCELLED',
          taskId: t.id,
          jobId,
          reason: 'Worker limit reduced',
        })
        toCancel--
      }
    }
  }

  const updatedJob: JobInstance = {
    ...currentJob,
    desiredWorkers,
    updatedAtTick: workingState.clock.tick,
  }

  let nextFarms = workingState.farms
  let nextEnclosures = workingState.enclosures
  let nextPonds = workingState.ponds
  let nextProductions = workingState.productions
  if (currentJob.target.kind === 'building') {
    const bid = currentJob.target.buildingId
    const farm = Object.values(workingState.farms).find(
      (f) => f.buildingId === bid,
    )
    if (farm) {
      nextFarms = {
        ...workingState.farms,
        [farm.id]: { ...farm, desiredWorkers },
      }
    }
    const enc = Object.values(workingState.enclosures).find(
      (e) => e.buildingId === bid,
    )
    if (enc) {
      nextEnclosures = {
        ...workingState.enclosures,
        [enc.id]: { ...enc, desiredWorkers },
      }
    }
    const pond = Object.values(workingState.ponds).find(
      (p) => p.buildingId === bid,
    )
    if (pond) {
      nextPonds = {
        ...workingState.ponds,
        [pond.id]: { ...pond, desiredWorkers },
      }
    }
    const prod = Object.values(workingState.productions).find(
      (p) => p.buildingId === bid,
    )
    if (prod) {
      nextProductions = {
        ...workingState.productions,
        [prod.id]: { ...prod, desiredWorkers },
      }
    }
  }

  return {
    ok: true,
    state: {
      ...workingState,
      jobs: { ...workingState.jobs, [jobId]: updatedJob },
      tasks: nextTasks,
      farms: nextFarms,
      enclosures: nextEnclosures,
      ponds: nextPonds,
      productions: nextProductions,
    },
    events,
  }
}
