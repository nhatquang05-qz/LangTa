import type {
  LifeStageDefinition,
  NeedKey,
  NeedThresholdConfig,
  NeedWarningLevel,
  SkillProgressionConfig,
  TraitModifiers,
  VillagerExperience,
  VillagerLifeStage,
  VillagerNeeds,
  VillagerSkill,
  VillagerSkillId,
  VillagerState,
  VillagerTraitDefinition,
} from '@langta/shared'

export const ALL_VILLAGER_SKILL_IDS: readonly VillagerSkillId[] = Object.freeze(
  [
    'farming',
    'fishing',
    'construction',
    'gathering',
    'woodworking',
    'crafting',
    'cooking',
    'animal_care',
    'logistics',
    'trading',
    'research',
    'healthcare',
  ],
)

export const DEFAULT_NEED_THRESHOLDS: NeedThresholdConfig = Object.freeze({
  min: 0,
  max: 100,
  criticalMax: 20,
  lowMax: 40,
  normalMax: 70,
})

export const DEFAULT_SKILL_PROGRESSION: SkillProgressionConfig = Object.freeze({
  minLevel: 0,
  maxLevel: 10,
  baseExpPerLevel: 50,
  expGrowthFactor: 1.5,
  efficiencyPerLevel: 0.08,
})

// Life stage helpers
export function getLifeStageDefinition(
  stage: VillagerLifeStage,
  stages: readonly LifeStageDefinition[],
): LifeStageDefinition | undefined {
  return stages.find((s) => s.id === stage)
}

export function getLifeStageFromAge(
  age: number,
  stages: readonly LifeStageDefinition[],
): VillagerLifeStage {
  const safeAge = Math.max(0, Math.floor(age))
  for (const stage of stages) {
    if (
      safeAge >= stage.minAge &&
      (stage.maxAge === null || safeAge <= stage.maxAge)
    ) {
      return stage.id
    }
  }
  return 'adult'
}

export function isWorkingEligible(
  age: number,
  stages: readonly LifeStageDefinition[],
): boolean {
  const stage = getLifeStageFromAge(age, stages)
  return getLifeStageDefinition(stage, stages)?.canWork ?? false
}

export function isOccupationEligible(
  age: number,
  stages: readonly LifeStageDefinition[],
): boolean {
  const stage = getLifeStageFromAge(age, stages)
  return getLifeStageDefinition(stage, stages)?.canHoldOccupation ?? false
}

// Trait validation & modifier helpers
export function validateTraitCatalog(
  traits: readonly VillagerTraitDefinition[],
): string[] {
  const errors: string[] = []
  const byId = new Map<string, VillagerTraitDefinition>()
  for (const t of traits) {
    if (!t.id.trim()) errors.push('trait: empty id')
    if (byId.has(t.id)) errors.push('trait: duplicate ' + t.id)
    byId.set(t.id, t)
    if (!Number.isFinite(t.weight) || t.weight <= 0) {
      errors.push('trait.' + t.id + ': invalid weight')
    }
    for (const [k, v] of Object.entries(t.modifiers)) {
      if (typeof v !== 'number' || !Number.isFinite(v) || v < -0.9 || v > 2) {
        errors.push('trait.' + t.id + '.modifiers.' + k + ': out of range')
      }
    }
  }
  for (const t of traits) {
    for (const inc of t.incompatibleIds) {
      const other = byId.get(inc)
      if (!other) {
        errors.push('trait.' + t.id + ': unknown incompatible ' + inc)
      } else if (!other.incompatibleIds.includes(t.id)) {
        errors.push(
          'trait.' + t.id + ': asymmetric incompatibility with ' + inc,
        )
      }
    }
  }
  return errors
}

export function areTraitsCompatible(
  traitIds: readonly string[],
  catalog: readonly VillagerTraitDefinition[],
): boolean {
  const byId = new Map(catalog.map((t) => [t.id, t]))
  const seen = new Set<string>()
  for (const id of traitIds) {
    if (seen.has(id)) return false
    const def = byId.get(id)
    if (!def) return false
    for (const prev of seen) {
      if (def.incompatibleIds.includes(prev)) return false
    }
    seen.add(id)
  }
  return true
}

export function computeEffectiveTraitModifiers(
  traitIds: readonly string[],
  catalog: readonly VillagerTraitDefinition[],
): Required<TraitModifiers> {
  const byId = new Map(catalog.map((t) => [t.id, t]))
  const totals: Required<TraitModifiers> = {
    workEfficiency: 0,
    movementSpeed: 0,
    experienceGain: 0,
    foodConsumption: 0,
    energyConsumption: 0,
    socialGain: 0,
    craftingEfficiency: 0,
  }
  for (const id of traitIds) {
    const def = byId.get(id)
    if (!def) continue
    for (const key of Object.keys(totals) as (keyof TraitModifiers)[]) {
      totals[key] += def.modifiers[key] ?? 0
    }
  }
  return totals
}

// Skill helpers
export function clampSkillLevel(
  level: number,
  config: SkillProgressionConfig = DEFAULT_SKILL_PROGRESSION,
): number {
  if (!Number.isFinite(level)) return config.minLevel
  return Math.max(config.minLevel, Math.min(config.maxLevel, Math.floor(level)))
}

export function calculateExpThreshold(
  level: number,
  config: SkillProgressionConfig = DEFAULT_SKILL_PROGRESSION,
): number {
  const safeLevel = clampSkillLevel(level, config)
  if (safeLevel >= config.maxLevel) return 0
  return Math.round(
    config.baseExpPerLevel * Math.pow(config.expGrowthFactor, safeLevel),
  )
}

export function calculateSkillEfficiency(
  level: number,
  config: SkillProgressionConfig = DEFAULT_SKILL_PROGRESSION,
): number {
  const safeLevel = clampSkillLevel(level, config)
  return 1 + safeLevel * config.efficiencyPerLevel
}

export function getSkillProgress(
  skill: VillagerSkill,
  config: SkillProgressionConfig = DEFAULT_SKILL_PROGRESSION,
): VillagerExperience {
  const nextLevelExp = calculateExpThreshold(skill.level, config)
  const ratio =
    nextLevelExp > 0
      ? Math.max(0, Math.min(1, skill.experience / nextLevelExp))
      : 1
  return {
    level: skill.level,
    experience: skill.experience,
    nextLevelExp,
    ratio,
  }
}

export function addSkillExperienceToRecord(
  skill: VillagerSkill,
  amount: number,
  config: SkillProgressionConfig = DEFAULT_SKILL_PROGRESSION,
): { skill: VillagerSkill; leveledUp: boolean; previousLevel: number } {
  const previousLevel = skill.level
  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    skill.level >= config.maxLevel
  ) {
    return { skill, leveledUp: false, previousLevel }
  }
  let level = skill.level
  let exp = skill.experience + Math.floor(amount)
  while (level < config.maxLevel) {
    const threshold = calculateExpThreshold(level, config)
    if (threshold <= 0 || exp < threshold) break
    exp -= threshold
    level++
  }
  if (level >= config.maxLevel) {
    level = config.maxLevel
    exp = 0
  }
  return {
    skill: { skillId: skill.skillId, level, experience: exp },
    leveledUp: level > previousLevel,
    previousLevel,
  }
}

// Need helpers
export function clampNeedValue(
  value: number,
  thresholds: NeedThresholdConfig = DEFAULT_NEED_THRESHOLDS,
): number {
  if (!Number.isFinite(value)) return thresholds.min
  return Math.max(thresholds.min, Math.min(thresholds.max, Math.round(value)))
}

export function getNeedValue(needs: VillagerNeeds, key: NeedKey): number {
  return needs[key]
}

export function setNeedValue(
  needs: VillagerNeeds,
  key: NeedKey,
  value: number,
  thresholds: NeedThresholdConfig = DEFAULT_NEED_THRESHOLDS,
): VillagerNeeds {
  return { ...needs, [key]: clampNeedValue(value, thresholds) }
}

export function modifyNeedValue(
  needs: VillagerNeeds,
  key: NeedKey,
  delta: number,
  thresholds: NeedThresholdConfig = DEFAULT_NEED_THRESHOLDS,
): VillagerNeeds {
  return setNeedValue(needs, key, needs[key] + delta, thresholds)
}

export function getNeedWarningLevel(
  value: number,
  thresholds: NeedThresholdConfig = DEFAULT_NEED_THRESHOLDS,
): NeedWarningLevel {
  const v = clampNeedValue(value, thresholds)
  if (v <= thresholds.criticalMax) return 'critical'
  if (v <= thresholds.lowMax) return 'low'
  if (v <= thresholds.normalMax) return 'normal'
  return 'good'
}

// Villager state machine foundation
// Active in Phase 3.1: IDLE, WAITING, UNAVAILABLE. Others are extension contracts for Phase 3.2+.
export const ACTIVE_VILLAGER_STATES: readonly VillagerState[] = Object.freeze([
  'IDLE',
  'WAITING',
  'UNAVAILABLE',
])

export const ALLOWED_VILLAGER_TRANSITIONS: Readonly<
  Record<VillagerState, readonly VillagerState[]>
> = Object.freeze({
  IDLE: [
    'MOVING',
    'WAITING',
    'WORKING',
    'GATHERING',
    'BUILDING',
    'TRANSPORTING',
    'EATING',
    'DRINKING',
    'RESTING',
    'SLEEPING',
    'SOCIALIZING',
    'SICK',
    'UNAVAILABLE',
  ],
  MOVING: [
    'IDLE',
    'WAITING',
    'WORKING',
    'GATHERING',
    'BUILDING',
    'TRANSPORTING',
    'EATING',
    'DRINKING',
    'RESTING',
    'SLEEPING',
    'SOCIALIZING',
    'SICK',
    'UNAVAILABLE',
  ],
  WAITING: ['IDLE', 'MOVING', 'WORKING', 'SICK', 'UNAVAILABLE'],
  WORKING: ['IDLE', 'MOVING', 'WAITING', 'RESTING', 'SICK', 'UNAVAILABLE'],
  GATHERING: [
    'IDLE',
    'MOVING',
    'TRANSPORTING',
    'RESTING',
    'SICK',
    'UNAVAILABLE',
  ],
  BUILDING: ['IDLE', 'MOVING', 'WAITING', 'RESTING', 'SICK', 'UNAVAILABLE'],
  TRANSPORTING: ['IDLE', 'MOVING', 'WAITING', 'RESTING', 'SICK', 'UNAVAILABLE'],
  EATING: ['IDLE', 'MOVING', 'SICK', 'UNAVAILABLE'],
  DRINKING: ['IDLE', 'MOVING', 'SICK', 'UNAVAILABLE'],
  RESTING: ['IDLE', 'MOVING', 'SLEEPING', 'SICK', 'UNAVAILABLE'],
  SLEEPING: ['IDLE', 'MOVING', 'SICK', 'UNAVAILABLE'],
  SOCIALIZING: ['IDLE', 'MOVING', 'SICK', 'UNAVAILABLE'],
  SICK: ['IDLE', 'RESTING', 'SLEEPING', 'UNAVAILABLE'],
  UNAVAILABLE: ['IDLE'],
})

export function canTransitionVillagerState(
  from: VillagerState,
  to: VillagerState,
): boolean {
  if (from === to) return true
  return ALLOWED_VILLAGER_TRANSITIONS[from].includes(to)
}
