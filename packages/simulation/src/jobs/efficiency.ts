import type {
  JobDefinition,
  JobInstance,
  JobSchedulerConfig,
  LifeStageDefinition,
  SkillProgressionConfig,
  VillagerInstance,
  VillagerTraitDefinition,
  VillageState,
} from '@langta/shared'
import {
  calculateSkillEfficiency,
  computeEffectiveTraitModifiers,
  DEFAULT_SKILL_PROGRESSION,
  isWorkingEligible,
} from '../villagers/rules.ts'
import { FALLBACK_JOB_SCHEDULER_CONFIG } from './stateMachine.ts'

export interface WorkerEfficiencyBreakdown {
  baseWorkRate: number
  occupationModifier: number
  skillModifier: number
  traitModifier: number
  effectiveWorkRate: number
}

export function findJobDefinition(
  jobDefs: readonly JobDefinition[],
  definitionId: string,
): JobDefinition | undefined {
  return jobDefs.find((d) => d.id === definitionId)
}

export function computeWorkerEfficiency(
  villager: Pick<VillagerInstance, 'occupationId' | 'skills' | 'traits'>,
  job: Pick<JobInstance, 'definitionId'>,
  jobDefs: readonly JobDefinition[],
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  skillConfig: SkillProgressionConfig = DEFAULT_SKILL_PROGRESSION,
  schedulerConfig: JobSchedulerConfig = FALLBACK_JOB_SCHEDULER_CONFIG,
): WorkerEfficiencyBreakdown {
  const def = findJobDefinition(jobDefs, job.definitionId)
  const baseWorkRate =
    def && Number.isFinite(def.baseWorkRate) && def.baseWorkRate > 0
      ? def.baseWorkRate
      : 1.0

  const preferred = def?.requirement.preferredOccupations ?? ['builder']
  const isPreferredOcc = preferred.includes(villager.occupationId)
  const occupationModifier = isPreferredOcc
    ? schedulerConfig.occupationMatchMultiplier
    : schedulerConfig.fallbackOccupationMultiplier

  const skillId = def?.requirement.skillId ?? 'construction'
  const skillLevel = villager.skills[skillId]?.level ?? 0
  const skillModifier = calculateSkillEfficiency(skillLevel, skillConfig)

  const traitMods =
    traitCatalog.length > 0
      ? computeEffectiveTraitModifiers(villager.traits, traitCatalog)
      : null
  const traitModifier = Math.max(0.25, 1 + (traitMods?.workEfficiency ?? 0))

  const raw = baseWorkRate * occupationModifier * skillModifier * traitModifier
  const effectiveWorkRate =
    Number.isFinite(raw) && raw > 0 ? Math.round(raw * 1000) / 1000 : 0

  return {
    baseWorkRate,
    occupationModifier,
    skillModifier,
    traitModifier,
    effectiveWorkRate,
  }
}

export function isVillagerEligibleForJob(
  state: Pick<VillageState, 'villagers' | 'tasks'>,
  villager: VillagerInstance,
  job: JobInstance,
  jobDefs: readonly JobDefinition[],
  lifeStages?: readonly LifeStageDefinition[],
  isManual = false,
): { eligible: boolean; reason?: string } {
  const def = findJobDefinition(jobDefs, job.definitionId)
  if (!def || !def.implemented) {
    return { eligible: false, reason: 'Job type is not implemented.' }
  }

  if (job.status !== 'PENDING' && job.status !== 'ACTIVE') {
    return { eligible: false, reason: 'Job is not active.' }
  }
  if (job.priority === 'DISABLED') {
    return { eligible: false, reason: 'Job priority is disabled.' }
  }

  const canWork = lifeStages
    ? isWorkingEligible(villager.age, lifeStages)
    : villager.lifeStage === 'adult'
  if (!canWork) {
    return { eligible: false, reason: 'Villager is not of working age.' }
  }

  if (villager.state === 'UNAVAILABLE' || villager.state === 'SICK') {
    return { eligible: false, reason: 'Villager is currently unavailable.' }
  }

  const pref = villager.workPreference
  if (!isManual) {
    if (
      !pref.automaticAssignment ||
      pref.policy === 'MANUAL_ONLY' ||
      pref.policy === 'DISABLED'
    ) {
      return { eligible: false, reason: 'Automatic assignment is disabled.' }
    }
    if (pref.categoryPriorities[job.category] === 'DISABLED') {
      return { eligible: false, reason: 'Job category disabled by preference.' }
    }
    if (villager.currentTaskId) {
      return { eligible: false, reason: 'Villager already has an active task.' }
    }
    if (
      villager.movement.status === 'MOVING' ||
      villager.movement.status === 'PATH_PENDING'
    ) {
      return { eligible: false, reason: 'Villager is currently moving.' }
    }
  } else {
    if (pref.policy === 'DISABLED') {
      return { eligible: false, reason: 'Villager work is disabled.' }
    }
    if (villager.currentTaskId) {
      const currentTask = state.tasks[villager.currentTaskId]
      if (currentTask && currentTask.jobId === job.id) {
        return {
          eligible: false,
          reason: 'Villager is already assigned to this job.',
        }
      }
    }
  }

  const req = def.requirement
  if (
    req.requiredOccupations &&
    req.requiredOccupations.length > 0 &&
    !req.requiredOccupations.includes(villager.occupationId)
  ) {
    return {
      eligible: false,
      reason: 'Villager occupation does not match required occupation.',
    }
  }
  if (
    !req.allowFallbackOccupations &&
    !req.preferredOccupations.includes(villager.occupationId)
  ) {
    return { eligible: false, reason: 'Job requires preferred occupation.' }
  }

  const skillLevel = villager.skills[req.skillId]?.level ?? 0
  if (skillLevel < req.minSkillLevel) {
    return {
      eligible: false,
      reason: 'Villager skill level is below requirement.',
    }
  }

  return { eligible: true }
}
