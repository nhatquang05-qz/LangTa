import {
  facingToVillagerFacing,
  type BuildingInstanceId,
  type ConstructionSiteId,
  type GameEvent,
  type JobDefinition,
  type JobSchedulerConfig,
  type SkillProgressionConfig,
  type TilePosition,
  type VillagerSkillId,
  type VillagerTraitDefinition,
  type VillageState,
  type WorkContribution,
} from '@langta/shared'
import type { BuildingCatalogs } from '../buildings/validation.ts'
import { areMaterialsDelivered } from '../construction/adapters.ts'
import { resolveFacingDirection } from '../navigation/speed.ts'
import {
  addSkillExperienceToRecord,
  computeEffectiveTraitModifiers,
  DEFAULT_SKILL_PROGRESSION,
} from '../villagers/rules.ts'
import { isVillagerAtWorkplaceWorkPoint } from '../workplace/system.ts'
import {
  cleanupExpiredWorkReservations,
  unassignVillagerFromJob,
} from './commands.ts'
import { computeWorkerEfficiency, findJobDefinition } from './efficiency.ts'
import { FALLBACK_JOB_SCHEDULER_CONFIG } from './stateMachine.ts'

export function stepJobExecution(
  state: VillageState,
  jobDefs: readonly JobDefinition[],
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  skillConfig: SkillProgressionConfig = DEFAULT_SKILL_PROGRESSION,
  schedulerConfig: JobSchedulerConfig = FALLBACK_JOB_SCHEDULER_CONFIG,
  catalogs?: Pick<BuildingCatalogs, 'buildings'>,
  explicitOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
): {
  state: VillageState
  contributionsBySite: Map<ConstructionSiteId, WorkContribution[]>
  contributionsByBuilding: Map<BuildingInstanceId, WorkContribution[]>
  events: GameEvent[]
} {
  let current = state
  const events: GameEvent[] = []
  const contributionsBySite = new Map<ConstructionSiteId, WorkContribution[]>()
  const contributionsByBuilding = new Map<
    BuildingInstanceId,
    WorkContribution[]
  >()

  // 1. Clean expired work reservations.
  const cleanedRes = cleanupExpiredWorkReservations(
    current.workReservations,
    current.clock.tick,
  )
  if (cleanedRes !== current.workReservations) {
    current = { ...current, workReservations: cleanedRes }
  }

  // 2. Resolve TRAVELLING tasks (arrival -> IN_PROGRESS, failure/cancellation -> release + retry cooldown).
  for (const task of Object.values(current.tasks)) {
    if (task.status !== 'TRAVELLING' || !task.assignedVillagerId) continue
    const villager = current.villagers[task.assignedVillagerId]
    const job = current.jobs[task.jobId]

    if (
      !villager ||
      !job ||
      (job.status !== 'ACTIVE' && job.status !== 'PENDING')
    ) {
      if (villager?.currentAssignmentId) {
        const rel = unassignVillagerFromJob(
          current,
          villager.id,
          'Job no longer active',
          'CANCELLED',
        )
        if (rel.ok) {
          current = rel.state
          events.push(...rel.events)
        }
      }
      continue
    }

    // Reject stale movement states from a different commandId.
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
        villager.movement.failureReason ?? 'Movement failed',
        'PENDING',
      )
      if (rel.ok) {
        const updatedTask = rel.state.tasks[task.id]
        const nextRetries = (updatedTask?.retryCount ?? 0) + 1
        current = {
          ...rel.state,
          tasks: updatedTask
            ? {
                ...rel.state.tasks,
                [task.id]: {
                  ...updatedTask,
                  retryCount: nextRetries,
                  nextRetryTick:
                    current.clock.tick + schedulerConfig.retryCooldownTicks,
                  failureReason:
                    villager.movement.failureReason ?? 'Movement failed.',
                },
              }
            : rel.state.tasks,
        }
        events.push(...rel.events)
      }
      continue
    }

    if (moveMatches && villager.movement.status === 'ARRIVED') {
      if (job.target.kind === 'construction_site') {
        const site = current.constructionSites[job.target.siteId]
        const building = current.buildings[job.target.buildingId]
        if (
          !site ||
          !building ||
          site.paused ||
          site.status === 'COMPLETED' ||
          site.status === 'CANCELLED'
        ) {
          continue
        }
        if (!areMaterialsDelivered(site)) continue

        const reservedTile = task.workPointTile ?? task.targetAccessTile
        const atValidPos = catalogs
          ? isVillagerAtWorkplaceWorkPoint(
              current,
              villager,
              building.id,
              reservedTile,
              catalogs,
              explicitOffsets,
            )
          : Boolean(
              reservedTile &&
              villager.position.x === reservedTile.x &&
              villager.position.y === reservedTile.y,
            )

        if (atValidPos) {
          const facing = resolveFacingDirection(
            building.x - villager.position.x,
            building.y - villager.position.y,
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
                state: 'BUILDING',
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
      } else if (job.target.kind === 'building') {
        const building = current.buildings[job.target.buildingId]
        if (!building || building.status !== 'completed') continue
        const reservedTile = task.workPointTile ?? task.targetAccessTile
        const atValidPos = catalogs
          ? isVillagerAtWorkplaceWorkPoint(
              current,
              villager,
              building.id,
              reservedTile,
              catalogs,
              explicitOffsets,
            )
          : Boolean(
              reservedTile &&
              villager.position.x === reservedTile.x &&
              villager.position.y === reservedTile.y,
            )

        if (atValidPos) {
          const facing = resolveFacingDirection(
            building.x - villager.position.x,
            building.y - villager.position.y,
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
                state: 'WORKING',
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
    }
  }

  // 3. Gather real work contributions ONLY from IN_PROGRESS tasks where villager is at a valid WorkPoint.
  for (const task of Object.values(current.tasks)) {
    if (task.status !== 'IN_PROGRESS' || !task.assignedVillagerId) continue
    const villager = current.villagers[task.assignedVillagerId]
    const job = current.jobs[task.jobId]
    if (!villager || !job || job.status !== 'ACTIVE') continue
    if (villager.state !== 'BUILDING' && villager.state !== 'WORKING') continue

    if (job.target.kind === 'construction_site') {
      const site = current.constructionSites[job.target.siteId]
      const building = current.buildings[job.target.buildingId]
      if (
        !site ||
        !building ||
        site.paused ||
        site.status !== 'UNDER_CONSTRUCTION' ||
        !areMaterialsDelivered(site)
      ) {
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
      if (eff.effectiveWorkRate <= 0) continue

      const list = contributionsBySite.get(site.id) ?? []
      list.push({
        villagerId: villager.id,
        jobId: job.id,
        taskId: task.id,
        siteId: site.id,
        amount: eff.effectiveWorkRate,
        efficiency: eff.effectiveWorkRate,
        expGranted: 0,
        tick: current.clock.tick,
      })
      contributionsBySite.set(site.id, list)
    } else if (job.target.kind === 'building') {
      const building = current.buildings[job.target.buildingId]
      if (!building || building.status !== 'completed') continue

      // Verify villager is actually standing at a valid WorkPoint of this workplace.
      const reservedTile = task.workPointTile ?? task.targetAccessTile
      const atValidPos = catalogs
        ? isVillagerAtWorkplaceWorkPoint(
            current,
            villager,
            building.id,
            reservedTile,
            catalogs,
            explicitOffsets,
          )
        : Boolean(
            reservedTile &&
            villager.position.x === reservedTile.x &&
            villager.position.y === reservedTile.y,
          )
      if (!atValidPos) continue

      const eff = computeWorkerEfficiency(
        villager,
        job,
        jobDefs,
        traitCatalog,
        skillConfig,
        schedulerConfig,
      )
      if (eff.effectiveWorkRate <= 0) continue

      const list = contributionsByBuilding.get(building.id) ?? []
      list.push({
        villagerId: villager.id,
        jobId: job.id,
        taskId: task.id,
        siteId: null,
        amount: eff.effectiveWorkRate,
        efficiency: eff.effectiveWorkRate,
        expGranted: 0,
        tick: current.clock.tick,
      })
      contributionsByBuilding.set(building.id, list)
    }
  }

  return {
    state: current,
    contributionsBySite,
    contributionsByBuilding,
    events,
  }
}

export function grantAcceptedWorkExperience(
  state: VillageState,
  acceptedContributions: readonly WorkContribution[],
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  skillConfig: SkillProgressionConfig = DEFAULT_SKILL_PROGRESSION,
  schedulerConfig: JobSchedulerConfig = FALLBACK_JOB_SCHEDULER_CONFIG,
  includeCompletionBonus = false,
  jobDefs: readonly JobDefinition[] = [],
): { state: VillageState; events: GameEvent[] } {
  if (acceptedContributions.length === 0) return { state, events: [] }

  const nextVillagers = { ...state.villagers }
  const nextTasks = { ...state.tasks }
  const events: GameEvent[] = []

  for (const c of acceptedContributions) {
    if (c.amount <= 0) continue
    const villager = nextVillagers[c.villagerId]
    if (!villager) continue

    const task = nextTasks[c.taskId]
    if (task) {
      nextTasks[c.taskId] = {
        ...task,
        workContributed:
          Math.round((task.workContributed + c.amount) * 1000) / 1000,
      }
    }

    events.push({
      type: 'WORK_CONTRIBUTED',
      jobId: c.jobId,
      taskId: c.taskId,
      villagerId: c.villagerId,
      amount: c.amount,
      efficiency: c.efficiency,
    })

    const traitMods =
      traitCatalog.length > 0
        ? computeEffectiveTraitModifiers(villager.traits, traitCatalog)
        : null
    const expMult = Math.max(0.25, 1 + (traitMods?.experienceGain ?? 0))
    const rawExp =
      c.amount * schedulerConfig.expPerWorkUnit +
      (includeCompletionBonus ? schedulerConfig.completionBonusExp : 0)
    const expAmount = Math.max(1, Math.round(rawExp * expMult))

    const job = state.jobs[c.jobId]
    const def = job ? findJobDefinition(jobDefs, job.definitionId) : undefined
    const skillId: VillagerSkillId = def?.requirement.skillId ?? 'construction'

    const currentSkill = villager.skills[skillId]
    if (!currentSkill) continue
    const res = addSkillExperienceToRecord(currentSkill, expAmount, skillConfig)
    nextVillagers[c.villagerId] = {
      ...villager,
      skills: {
        ...villager.skills,
        [skillId]: res.skill,
      },
    }
    events.push({
      type: 'VILLAGER_SKILL_EXPERIENCE_GAINED',
      villagerId: c.villagerId,
      skillId,
      amount: expAmount,
      totalExperience: res.skill.experience,
    })
    if (res.leveledUp) {
      events.push({
        type: 'VILLAGER_SKILL_LEVEL_UP',
        villagerId: c.villagerId,
        skillId,
        previousLevel: res.previousLevel,
        nextLevel: res.skill.level,
      })
    }
  }

  return {
    state: {
      ...state,
      villagers: nextVillagers,
      tasks: nextTasks,
    },
    events,
  }
}
