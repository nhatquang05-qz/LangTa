import type {
  GameEvent,
  JobDefinition,
  JobInstance,
  JobSchedulerConfig,
  LifeStageDefinition,
  NavigationConfig,
  TilePosition,
  VillagerInstance,
  VillagerTraitDefinition,
  VillageState,
} from '@langta/shared'
import type { BuildingCatalogs } from '../buildings/validation.ts'
import type { PathCache } from '../navigation/astar.ts'
import { FALLBACK_NAVIGATION_CONFIG } from '../navigation/grid.ts'
import { assignVillagerToJob } from './commands.ts'
import { findJobDefinition, isVillagerEligibleForJob } from './efficiency.ts'
import { getAvailableJobs, getJobTasks } from './registry.ts'
import {
  FALLBACK_JOB_SCHEDULER_CONFIG,
  JOB_PRIORITY_RANK,
} from './stateMachine.ts'

function estimateJobAnchor(
  state: VillageState,
  job: JobInstance,
): TilePosition | null {
  if (
    job.target.kind === 'construction_site' ||
    job.target.kind === 'building'
  ) {
    const b = state.buildings[job.target.buildingId]
    return b ? { x: b.x, y: b.y } : null
  }
  return job.target.tile
}

function scoreCandidate(
  villager: VillagerInstance,
  job: JobInstance,
  def: JobDefinition | undefined,
  anchor: TilePosition | null,
  config: JobSchedulerConfig,
): number {
  const priorityScore = JOB_PRIORITY_RANK[job.priority] * config.priorityWeight
  const prefPrio =
    villager.workPreference.categoryPriorities[job.category] ?? 'NORMAL'
  const prefScore = JOB_PRIORITY_RANK[prefPrio] * config.preferenceWeight
  const preferredOccs = def?.requirement.preferredOccupations ?? ['builder']
  const occScore = preferredOccs.includes(villager.occupationId)
    ? config.occupationWeight
    : 0
  const skillId = def?.requirement.skillId ?? 'construction'
  const skillScore = (villager.skills[skillId]?.level ?? 0) * config.skillWeight
  const manhattan = anchor
    ? Math.abs(villager.position.x - anchor.x) +
      Math.abs(villager.position.y - anchor.y)
    : 0
  return (
    priorityScore +
    prefScore +
    occScore +
    skillScore -
    manhattan * config.distancePenalty
  )
}

export function runJobScheduler(
  state: VillageState,
  catalogs: Pick<BuildingCatalogs, 'buildings'>,
  jobDefs: readonly JobDefinition[],
  schedulerConfig: JobSchedulerConfig = FALLBACK_JOB_SCHEDULER_CONFIG,
  lifeStages?: readonly LifeStageDefinition[],
  navConfig: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  explicitOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
  cache?: PathCache,
): { state: VillageState; events: GameEvent[] } {
  const interval = Math.max(1, schedulerConfig.scheduleIntervalTicks)
  if (
    state.lastScheduleTick >= 0 &&
    state.clock.tick - state.lastScheduleTick < interval
  ) {
    return { state, events: [] }
  }

  const availableJobs = getAvailableJobs(state)
  if (availableJobs.length === 0) {
    return {
      state: { ...state, lastScheduleTick: state.clock.tick },
      events: [],
    }
  }

  let current = { ...state, lastScheduleTick: state.clock.tick }
  const events: GameEvent[] = []
  let assignmentsMade = 0
  let pathChecks = 0

  for (const job of availableJobs) {
    if (
      assignmentsMade >= schedulerConfig.maxAssignmentsPerTick ||
      pathChecks >= schedulerConfig.maxPathChecksPerTick
    ) {
      break
    }

    const latestJob = current.jobs[job.id]
    if (
      !latestJob ||
      (latestJob.status !== 'PENDING' && latestJob.status !== 'ACTIVE')
    ) {
      continue
    }

    const def = findJobDefinition(jobDefs, latestJob.definitionId)
    const tasks = getJobTasks(current, latestJob.id)
    const openTasks = tasks.filter(
      (t) =>
        t.status === 'PENDING' &&
        t.assignedVillagerId === null &&
        t.nextRetryTick <= current.clock.tick,
    )
    if (openTasks.length === 0) continue

    const anchor = estimateJobAnchor(current, latestJob)

    // Pre-filter and deterministically rank eligible idle villagers BEFORE running pathfinding.
    const candidates = Object.values(current.villagers)
      .filter(
        (v) =>
          isVillagerEligibleForJob(
            current,
            v,
            latestJob,
            jobDefs,
            lifeStages,
            false,
          ).eligible,
      )
      .map((v) => ({
        villager: v,
        score: scoreCandidate(v, latestJob, def, anchor, schedulerConfig),
      }))
      .sort(
        (a, b) =>
          b.score - a.score || a.villager.id.localeCompare(b.villager.id),
      )

    for (const candidate of candidates) {
      if (
        assignmentsMade >= schedulerConfig.maxAssignmentsPerTick ||
        pathChecks >= schedulerConfig.maxPathChecksPerTick
      ) {
        break
      }

      // Re-check if job still has open slots.
      const remainingOpen = getJobTasks(current, latestJob.id).filter(
        (t) =>
          t.status === 'PENDING' &&
          t.assignedVillagerId === null &&
          t.nextRetryTick <= current.clock.tick,
      )
      if (remainingOpen.length === 0) break

      pathChecks++
      const res = assignVillagerToJob(
        current,
        candidate.villager.id,
        latestJob.id,
        catalogs,
        jobDefs,
        false,
        lifeStages,
        navConfig,
        traitCatalog,
        schedulerConfig,
        explicitOffsets,
        cache,
      )

      if (res.ok) {
        current = res.state
        events.push(...res.events)
        assignmentsMade++
      } else if (res.error.code === 'TARGET_UNREACHABLE') {
        // Apply retry cooldown on the open task so scheduler never loops infinitely on unreachable jobs.
        const targetTask = remainingOpen[0]
        const nextRetries = targetTask.retryCount + 1
        const blocked = nextRetries >= schedulerConfig.maxTaskRetries
        const nextTasks = {
          ...current.tasks,
          [targetTask.id]: {
            ...targetTask,
            retryCount: nextRetries,
            nextRetryTick:
              current.clock.tick + schedulerConfig.retryCooldownTicks,
            failureReason: res.error.detail ?? 'Target unreachable.',
          },
        }
        const nextJobs = blocked
          ? {
              ...current.jobs,
              [latestJob.id]: {
                ...current.jobs[latestJob.id],
                status: 'BLOCKED' as const,
                blockedReason: 'Không có đường tiếp cận công trường.',
                updatedAtTick: current.clock.tick,
              },
            }
          : current.jobs
        current = { ...current, tasks: nextTasks, jobs: nextJobs }
        if (blocked) {
          events.push({
            type: 'TASK_BLOCKED',
            taskId: targetTask.id,
            jobId: latestJob.id,
            reason: 'Không có đường tiếp cận công trường.',
          })
          break
        }
      }
    }
  }

  return { state: current, events }
}
