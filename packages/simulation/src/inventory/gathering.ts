import {
  facingToVillagerFacing,
  type GameEvent,
  type GatheringConfig,
  type JobDefinition,
  type JobInstance,
  type JobSchedulerConfig,
  type ResourceDefinition,
  type SkillProgressionConfig,
  type TaskInstance,
  type TerrainDefinition,
  type VillagerTraitDefinition,
  type VillageState,
} from '@langta/shared'
import { isLandUnlocked } from '../world/expansion.ts'
import { releaseJobWorkers, unassignVillagerFromJob } from '../jobs/commands.ts'
import { computeWorkerEfficiency } from '../jobs/efficiency.ts'
import { FALLBACK_JOB_SCHEDULER_CONFIG } from '../jobs/stateMachine.ts'
import { updateNavigationRegion } from '../navigation/grid.ts'
import { resolveFacingDirection } from '../navigation/speed.ts'
import {
  addSkillExperienceToRecord,
  computeEffectiveTraitModifiers,
  DEFAULT_SKILL_PROGRESSION,
} from '../villagers/rules.ts'
import { depositToVillageStorage, getTotalStorageUsage } from './queries.ts'

export const FALLBACK_GATHERING_CONFIG: GatheringConfig = Object.freeze({
  workPerAction: {
    wood: 6,
    firewood: 5,
    bamboo: 5,
    stone: 8,
    clay: 6,
    sand: 5,
    iron_ore: 10,
    water: 4,
  },
  yieldPerAction: {
    wood: 4,
    firewood: 4,
    bamboo: 4,
    stone: 3,
    clay: 4,
    sand: 4,
    iron_ore: 2,
    water: 5,
  },
  defaultWorkPerAction: 6,
  defaultYieldPerAction: 3,
  toolBonusMultiplier: 1.25,
  expPerGatherAction: 6,
  villagerCargoCapacity: 10,
  carryingSpeedPenaltyMax: 0.2,
})

function inferResourceFromNaturalObject(definitionId: string): string {
  if (definitionId.includes('bamboo')) return 'bamboo'
  if (definitionId.includes('rock') || definitionId.includes('stone'))
    return 'stone'
  if (definitionId.includes('bush') || definitionId.includes('shrub'))
    return 'firewood'
  return 'wood'
}

export function requestGatherNaturalObject(
  state: VillageState,
  objectId: string,
  resourceCatalog?: readonly ResourceDefinition[],
):
  | { ok: true; state: VillageState; job: JobInstance; events: GameEvent[] }
  | { ok: false; error: string } {
  const obj = state.world.objects[objectId]
  if (
    !obj ||
    !isLandUnlocked(state.world, obj.x, obj.y) ||
    obj.remaining <= 0
  ) {
    return { ok: false, error: 'Natural object not found or already depleted.' }
  }

  // Prevent duplicate gathering job on same object.
  for (const existing of Object.values(state.jobs)) {
    if (
      existing.target.kind === 'natural_object' &&
      existing.target.objectId === objectId &&
      existing.status !== 'COMPLETED' &&
      existing.status !== 'CANCELLED'
    ) {
      return { ok: true, state, job: existing, events: [] }
    }
  }

  const resId = inferResourceFromNaturalObject(obj.definitionId)
  const resName = resourceCatalog?.find((r) => r.id === resId)?.name ?? resId
  const jobId = 'job_' + state.nextJobSeq
  const taskId = 'task_' + state.nextTaskSeq
  const task: TaskInstance = {
    id: taskId,
    jobId,
    type: 'gather_resource',
    status: 'PENDING',
    priority: 'NORMAL',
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
  const job: JobInstance = {
    id: jobId,
    definitionId: 'wood_gathering',
    type: 'wood_gathering',
    category: 'gathering',
    title: `Khai thác ${resName} (${obj.x}, ${obj.y})`,
    target: {
      kind: 'natural_object',
      objectId,
      tile: { x: obj.x, y: obj.y },
    },
    status: 'PENDING',
    priority: 'NORMAL',
    maxWorkers: 1,
    desiredWorkers: 1,
    requiredWork: obj.remaining,
    completedWork: 0,
    createdAtTick: state.clock.tick,
    updatedAtTick: state.clock.tick,
    completedAtTick: null,
    blockedReason: null,
    taskIds: [taskId],
  }

  return {
    ok: true,
    job,
    state: {
      ...state,
      jobs: { ...state.jobs, [jobId]: job },
      tasks: { ...state.tasks, [taskId]: task },
      nextJobSeq: state.nextJobSeq + 1,
      nextTaskSeq: state.nextTaskSeq + 1,
    },
    events: [
      { type: 'JOB_CREATED', jobId, jobType: job.type, target: job.target },
      { type: 'TASK_CREATED', taskId, jobId },
    ],
  }
}

export function requestGatherDeposit(
  state: VillageState,
  depositId: string,
  resourceCatalog?: readonly ResourceDefinition[],
):
  | { ok: true; state: VillageState; job: JobInstance; events: GameEvent[] }
  | { ok: false; error: string } {
  const dep = state.world.deposits[depositId]
  if (!dep || dep.remaining <= 0) {
    return { ok: false, error: 'Resource deposit not found or depleted.' }
  }

  for (const existing of Object.values(state.jobs)) {
    if (
      existing.target.kind === 'deposit' &&
      existing.target.depositId === depositId &&
      existing.status !== 'COMPLETED' &&
      existing.status !== 'CANCELLED'
    ) {
      return { ok: true, state, job: existing, events: [] }
    }
  }

  const resName =
    resourceCatalog?.find((r) => r.id === dep.resourceId)?.name ??
    dep.resourceId
  const jobId = 'job_' + state.nextJobSeq
  const taskId = 'task_' + state.nextTaskSeq
  const defId = dep.resourceId === 'clay' ? 'clay_gathering' : 'stone_gathering'

  const task: TaskInstance = {
    id: taskId,
    jobId,
    type: 'gather_resource',
    status: 'PENDING',
    priority: 'NORMAL',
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
  const job: JobInstance = {
    id: jobId,
    definitionId: defId,
    type: defId,
    category: 'gathering',
    title: `Khai thác ${resName} (${dep.x}, ${dep.y})`,
    target: {
      kind: 'deposit',
      depositId,
      resourceId: dep.resourceId,
      tile: { x: dep.x, y: dep.y },
    },
    status: 'PENDING',
    priority: 'NORMAL',
    maxWorkers: 2,
    desiredWorkers: 1,
    requiredWork: dep.remaining,
    completedWork: 0,
    createdAtTick: state.clock.tick,
    updatedAtTick: state.clock.tick,
    completedAtTick: null,
    blockedReason: null,
    taskIds: [taskId],
  }

  return {
    ok: true,
    job,
    state: {
      ...state,
      jobs: { ...state.jobs, [jobId]: job },
      tasks: { ...state.tasks, [taskId]: task },
      nextJobSeq: state.nextJobSeq + 1,
      nextTaskSeq: state.nextTaskSeq + 1,
    },
    events: [
      { type: 'JOB_CREATED', jobId, jobType: job.type, target: job.target },
      { type: 'TASK_CREATED', taskId, jobId },
    ],
  }
}

export type GatheringOutputHandler = (
  state: VillageState,
  villagerId: string,
  resourceId: string,
  quantity: number,
  tile: { x: number; y: number },
  resourceCatalog?: readonly ResourceDefinition[],
) => {
  ok: boolean
  accepted: number
  state: VillageState
  events: GameEvent[]
}

// Phase 4.1 temporary adapter (replaced by physical cargo/drop logistics in Phase 4.2).
export const instantGatheringOutputHandler: GatheringOutputHandler = (
  state,
  _villagerId,
  resourceId,
  quantity,
  _tile,
  resourceCatalog,
) => {
  const res = depositToVillageStorage(
    state,
    resourceId,
    quantity,
    resourceCatalog,
  )
  return {
    ok: res.deposited > 0,
    accepted: res.deposited,
    state: res.state,
    events: res.events,
  }
}

export function stepGatheringExecution(
  state: VillageState,
  jobDefs: readonly JobDefinition[],
  terrainCatalog: readonly TerrainDefinition[],
  resourceCatalog: readonly ResourceDefinition[] = [],
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  skillConfig: SkillProgressionConfig = DEFAULT_SKILL_PROGRESSION,
  schedulerConfig: JobSchedulerConfig = FALLBACK_JOB_SCHEDULER_CONFIG,
  gatherCfg: GatheringConfig = FALLBACK_GATHERING_CONFIG,
  outputHandler: GatheringOutputHandler = instantGatheringOutputHandler,
): { state: VillageState; events: GameEvent[] } {
  let current = state
  const events: GameEvent[] = []

  for (const task of Object.values(current.tasks)) {
    if (task.type !== 'gather_resource' || !task.assignedVillagerId) continue
    const villager = current.villagers[task.assignedVillagerId]
    const job = current.jobs[task.jobId]
    if (!villager || !job) continue
    if (job.target.kind !== 'natural_object' && job.target.kind !== 'deposit') {
      continue
    }

    const sourceTile = job.target.tile
    const sourceId =
      job.target.kind === 'natural_object'
        ? job.target.objectId
        : job.target.depositId
    const resourceId =
      job.target.kind === 'natural_object'
        ? inferResourceFromNaturalObject(
            current.world.objects[sourceId]?.definitionId ?? 'tree',
          )
        : job.target.resourceId

    // Check if source still exists and has remaining quantity.
    const remainingSource =
      job.target.kind === 'natural_object'
        ? (current.world.objects[sourceId]?.remaining ?? 0)
        : (current.world.deposits[sourceId]?.remaining ?? 0)

    if (remainingSource <= 0) {
      const rel = releaseJobWorkers(
        current,
        job.id,
        'Resource depleted',
        'COMPLETED',
      )
      current = {
        ...rel.state,
        jobs: {
          ...rel.state.jobs,
          [job.id]: {
            ...rel.state.jobs[job.id],
            status: 'COMPLETED',
            completedAtTick: current.clock.tick,
            updatedAtTick: current.clock.tick,
          },
        },
      }
      events.push(...rel.events, {
        type: 'JOB_COMPLETED',
        jobId: job.id,
        tick: current.clock.tick,
      })
      continue
    }

    // Resolve arrival for TRAVELLING gathering tasks.
    if (task.status === 'TRAVELLING') {
      const moveMatches =
        task.movementCommandId !== null &&
        villager.movement.commandId === task.movementCommandId
      if (
        moveMatches &&
        (villager.movement.status === 'FAILED' ||
          villager.movement.status === 'CANCELLED')
      ) {
        const rel = unassignVillagerFromJob(
          current,
          villager.id,
          'Movement failed',
          'PENDING',
        )
        if (rel.ok) {
          current = rel.state
          events.push(...rel.events)
        }
        continue
      }
      if (moveMatches && villager.movement.status === 'ARRIVED') {
        const dist =
          Math.abs(villager.position.x - sourceTile.x) +
          Math.abs(villager.position.y - sourceTile.y)
        if (dist <= 2) {
          const facing = resolveFacingDirection(
            sourceTile.x - villager.position.x,
            sourceTile.y - villager.position.y,
            villager.movement.facing,
          )
          current = {
            ...current,
            tasks: {
              ...current.tasks,
              [task.id]: {
                ...task,
                status: 'IN_PROGRESS',
                startedAtTick: current.clock.tick,
              },
            },
            villagers: {
              ...current.villagers,
              [villager.id]: {
                ...villager,
                state: 'GATHERING',
                facing: facingToVillagerFacing(facing),
                movement: { ...villager.movement, facing },
              },
            },
          }
          events.push(
            {
              type: 'TASK_STARTED',
              taskId: task.id,
              jobId: job.id,
              assignmentId: task.assignmentId ?? '',
              villagerId: villager.id,
            },
            {
              type: 'VILLAGER_WORK_STARTED',
              villagerId: villager.id,
              jobId: job.id,
              taskId: task.id,
              assignmentId: task.assignmentId ?? '',
            },
          )
        }
      }
      continue
    }

    // Execute IN_PROGRESS gathering task.
    if (task.status !== 'IN_PROGRESS') continue

    // Check storage space before producing output (prevent infinite gathering when storage is full).
    if (
      outputHandler === instantGatheringOutputHandler &&
      getTotalStorageUsage(current).remaining <= 0
    ) {
      current = {
        ...current,
        jobs: {
          ...current.jobs,
          [job.id]: {
            ...job,
            status: 'BLOCKED',
            blockedReason: 'Kho chứa đã đầy, không thể lưu thêm tài nguyên.',
            updatedAtTick: current.clock.tick,
          },
        },
      }
      events.push({
        type: 'STORAGE_FULL_WARNING',
        resourceId,
        quantity: 1,
      })
      continue
    }

    const eff = computeWorkerEfficiency(
      villager,
      job,
      jobDefs,
      traitCatalog,
      skillConfig,
      schedulerConfig,
    )
    const hasTools = (current.resources.tool ?? 0) > 0
    const workDelta =
      eff.effectiveWorkRate * (hasTools ? gatherCfg.toolBonusMultiplier : 1.0)
    const workNeeded =
      gatherCfg.workPerAction[resourceId] ?? gatherCfg.defaultWorkPerAction
    const nextProgress = task.workContributed + workDelta

    if (nextProgress < workNeeded) {
      current = {
        ...current,
        tasks: {
          ...current.tasks,
          [task.id]: { ...task, workContributed: nextProgress },
        },
      }
      continue
    }

    // Gathering action completed -> harvest yield!
    const yieldBase =
      gatherCfg.yieldPerAction[resourceId] ?? gatherCfg.defaultYieldPerAction
    const harvestQty = Math.min(remainingSource, yieldBase)

    const out = outputHandler(
      current,
      villager.id,
      resourceId,
      harvestQty,
      sourceTile,
      resourceCatalog,
    )
    current = out.state
    events.push(...out.events)

    if (out.accepted <= 0) {
      continue
    }

    // Decrement source remaining & check depletion.
    const nextRemaining = Math.max(0, remainingSource - out.accepted)
    if (job.target.kind === 'natural_object') {
      const obj = current.world.objects[sourceId]
      const nextObjects = { ...current.world.objects }
      if (nextRemaining <= 0) {
        delete nextObjects[sourceId]
        const idx = obj.y * current.world.width + obj.x
        const nextTiles = current.world.tiles.slice()
        const tileCopy = { ...nextTiles[idx] }
        delete tileCopy.naturalObjectId
        nextTiles[idx] = tileCopy
        const nextWorld = {
          ...current.world,
          tiles: nextTiles,
          objects: nextObjects,
        }
        const nextNav = updateNavigationRegion(
          current.navigation,
          [{ x: obj.x, y: obj.y }],
          nextWorld,
          current.buildings,
          current.constructionSites,
          current.occupancy,
          terrainCatalog,
        )
        current = { ...current, world: nextWorld, navigation: nextNav }
        events.push({
          type: 'RESOURCE_DEPLETED',
          sourceId,
          sourceKind: 'natural_object',
          tile: sourceTile,
        })
      } else {
        nextObjects[sourceId] = { ...obj, remaining: nextRemaining }
        current = {
          ...current,
          world: { ...current.world, objects: nextObjects },
        }
      }
    } else {
      const dep = current.world.deposits[sourceId]
      const nextDeposits = {
        ...current.world.deposits,
        [sourceId]: { ...dep, remaining: nextRemaining },
      }
      current = {
        ...current,
        world: { ...current.world, deposits: nextDeposits },
      }
      if (nextRemaining <= 0) {
        events.push({
          type: 'RESOURCE_DEPLETED',
          sourceId,
          sourceKind: 'deposit',
          tile: sourceTile,
        })
      }
    }

    events.push({
      type: 'RESOURCE_GATHERED',
      villagerId: villager.id,
      resourceId,
      quantity: out.accepted,
      tile: sourceTile,
      sourceId,
    })

    // Grant gathering skill EXP.
    const latestV = current.villagers[villager.id]
    if (latestV) {
      const traitMods =
        traitCatalog.length > 0
          ? computeEffectiveTraitModifiers(latestV.traits, traitCatalog)
          : null
      const expMult = Math.max(0.25, 1 + (traitMods?.experienceGain ?? 0))
      const expAmt = Math.max(
        1,
        Math.round(gatherCfg.expPerGatherAction * expMult),
      )
      const sk = addSkillExperienceToRecord(
        latestV.skills.gathering,
        expAmt,
        skillConfig,
      )
      current = {
        ...current,
        villagers: {
          ...current.villagers,
          [villager.id]: {
            ...latestV,
            skills: { ...latestV.skills, gathering: sk.skill },
          },
        },
      }
      events.push({
        type: 'VILLAGER_SKILL_EXPERIENCE_GAINED',
        villagerId: villager.id,
        skillId: 'gathering',
        amount: expAmt,
        totalExperience: sk.skill.experience,
      })
      if (sk.leveledUp) {
        events.push({
          type: 'VILLAGER_SKILL_LEVEL_UP',
          villagerId: villager.id,
          skillId: 'gathering',
          previousLevel: sk.previousLevel,
          nextLevel: sk.skill.level,
        })
      }
    }

    // Update task progress & job completion if depleted.
    const curJob = current.jobs[job.id]
    if (nextRemaining <= 0) {
      const rel = releaseJobWorkers(
        current,
        job.id,
        'Resource depleted',
        'COMPLETED',
      )
      current = {
        ...rel.state,
        jobs: {
          ...rel.state.jobs,
          [job.id]: {
            ...curJob,
            status: 'COMPLETED',
            completedWork: curJob.requiredWork,
            completedAtTick: current.clock.tick,
            updatedAtTick: current.clock.tick,
          },
        },
      }
      events.push(...rel.events, {
        type: 'JOB_COMPLETED',
        jobId: job.id,
        tick: current.clock.tick,
      })
    } else {
      current = {
        ...current,
        tasks: {
          ...current.tasks,
          [task.id]: { ...task, workContributed: nextProgress - workNeeded },
        },
        jobs: {
          ...current.jobs,
          [job.id]: {
            ...curJob,
            completedWork: curJob.requiredWork - nextRemaining,
            updatedAtTick: current.clock.tick,
          },
        },
      }
    }
  }

  return { state: current, events }
}
