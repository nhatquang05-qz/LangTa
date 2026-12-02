import type {
  BuildingInstanceId,
  GameCatalogs,
  LifeStageDefinition,
  NeedKey,
  NeedThresholdConfig,
  SkillProgressionConfig,
  VillagerActionResult,
  VillagerDomainEvent,
  VillagerId,
  VillagerInstance,
  VillagerSkillId,
  VillagerState,
  VillageState,
} from '@langta/shared'
import { getHomeResidents } from './registry.ts'
import {
  addSkillExperienceToRecord,
  ALL_VILLAGER_SKILL_IDS,
  canTransitionVillagerState,
  DEFAULT_NEED_THRESHOLDS,
  DEFAULT_SKILL_PROGRESSION,
  isOccupationEligible,
  modifyNeedValue,
} from './rules.ts'

export function changeVillagerOccupation(
  state: VillageState,
  villagerId: VillagerId,
  occupationId: string,
  catalogs: Pick<GameCatalogs, 'occupations'>,
  stages?: readonly LifeStageDefinition[],
): VillagerActionResult {
  const villager = state.villagers[villagerId]
  if (!villager) return { ok: false, error: 'VILLAGER_NOT_FOUND' }

  const occ = catalogs.occupations.find((o) => o.id === occupationId)
  if (!occ) return { ok: false, error: 'UNKNOWN_OCCUPATION' }
  if (occ.tier !== 'mvp') return { ok: false, error: 'OCCUPATION_UNSUPPORTED' }
  if (
    occ.unlock.villageLevel > state.villageLevel ||
    occ.unlock.technologyIds.some(
      (id) => !state.unlockedTechnologies.includes(id),
    )
  ) {
    return { ok: false, error: 'OCCUPATION_LOCKED' }
  }
  if (stages && !isOccupationEligible(villager.age, stages)) {
    return { ok: false, error: 'INELIGIBLE_FOR_OCCUPATION' }
  }
  if (!stages && villager.lifeStage !== 'adult') {
    return { ok: false, error: 'INELIGIBLE_FOR_OCCUPATION' }
  }

  if (villager.occupationId === occupationId) {
    return { ok: true, state, villager, events: [] }
  }

  // Keep all existing skills intact when switching occupation.
  const nextVillager: VillagerInstance = {
    ...villager,
    occupationId,
  }
  const nextState: VillageState = {
    ...state,
    villagers: { ...state.villagers, [villagerId]: nextVillager },
  }
  return {
    ok: true,
    state: nextState,
    villager: nextVillager,
    events: [
      {
        type: 'VILLAGER_OCCUPATION_CHANGED',
        villagerId,
        previousOccupationId: villager.occupationId,
        nextOccupationId: occupationId,
      },
    ],
  }
}

export function assignVillagerHome(
  state: VillageState,
  villagerId: VillagerId,
  homeBuildingId: BuildingInstanceId,
  catalogs: Pick<GameCatalogs, 'buildings'>,
): VillagerActionResult {
  const villager = state.villagers[villagerId]
  if (!villager) return { ok: false, error: 'VILLAGER_NOT_FOUND' }

  const building = state.buildings[homeBuildingId]
  if (!building) return { ok: false, error: 'HOME_NOT_FOUND' }
  if (building.status !== 'completed') {
    return { ok: false, error: 'HOME_NOT_COMPLETED' }
  }
  const def = catalogs.buildings.find((b) => b.id === building.definitionId)
  if (!def || def.housingCapacity <= 0) {
    return { ok: false, error: 'HOME_NO_CAPACITY' }
  }

  if (villager.homeBuildingId === homeBuildingId) {
    return { ok: true, state, villager, events: [] }
  }

  const currentResidents = getHomeResidents(state, homeBuildingId)
  if (currentResidents.length >= def.housingCapacity) {
    return { ok: false, error: 'HOME_FULL' }
  }

  const nextVillager: VillagerInstance = {
    ...villager,
    homeBuildingId,
  }
  const nextState: VillageState = {
    ...state,
    villagers: { ...state.villagers, [villagerId]: nextVillager },
  }
  const events: VillagerDomainEvent[] = [
    {
      type: 'VILLAGER_HOME_ASSIGNED',
      villagerId,
      homeBuildingId,
    },
    {
      type: 'VILLAGER_HOME_CHANGED',
      villagerId,
      previousHomeBuildingId: villager.homeBuildingId,
      nextHomeBuildingId: homeBuildingId,
    },
  ]
  return { ok: true, state: nextState, villager: nextVillager, events }
}

export function unassignVillagerHome(
  state: VillageState,
  villagerId: VillagerId,
): VillagerActionResult {
  const villager = state.villagers[villagerId]
  if (!villager) return { ok: false, error: 'VILLAGER_NOT_FOUND' }
  if (villager.homeBuildingId === null) {
    return { ok: true, state, villager, events: [] }
  }
  const previous = villager.homeBuildingId
  const nextVillager: VillagerInstance = {
    ...villager,
    homeBuildingId: null,
  }
  const nextState: VillageState = {
    ...state,
    villagers: { ...state.villagers, [villagerId]: nextVillager },
  }
  return {
    ok: true,
    state: nextState,
    villager: nextVillager,
    events: [
      {
        type: 'VILLAGER_HOME_UNASSIGNED',
        villagerId,
        previousHomeBuildingId: previous,
      },
      {
        type: 'VILLAGER_HOME_CHANGED',
        villagerId,
        previousHomeBuildingId: previous,
        nextHomeBuildingId: null,
      },
    ],
  }
}

export function grantVillagerSkillExperience(
  state: VillageState,
  villagerId: VillagerId,
  skillId: VillagerSkillId,
  amount: number,
  config: SkillProgressionConfig = DEFAULT_SKILL_PROGRESSION,
): VillagerActionResult {
  const villager = state.villagers[villagerId]
  if (!villager) return { ok: false, error: 'VILLAGER_NOT_FOUND' }
  if (!ALL_VILLAGER_SKILL_IDS.includes(skillId)) {
    return { ok: false, error: 'INVALID_SKILL' }
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'INVALID_EXPERIENCE' }
  }

  const currentSkill = villager.skills[skillId] ?? {
    skillId,
    level: config.minLevel,
    experience: 0,
  }
  const updated = addSkillExperienceToRecord(currentSkill, amount, config)
  const nextVillager: VillagerInstance = {
    ...villager,
    skills: { ...villager.skills, [skillId]: updated.skill },
  }
  const nextState: VillageState = {
    ...state,
    villagers: { ...state.villagers, [villagerId]: nextVillager },
  }
  const events: VillagerDomainEvent[] = [
    {
      type: 'VILLAGER_SKILL_EXPERIENCE_GAINED',
      villagerId,
      skillId,
      amount: Math.floor(amount),
      totalExperience: updated.skill.experience,
    },
  ]
  if (updated.leveledUp) {
    events.push({
      type: 'VILLAGER_SKILL_LEVEL_UP',
      villagerId,
      skillId,
      previousLevel: updated.previousLevel,
      nextLevel: updated.skill.level,
    })
  }
  return { ok: true, state: nextState, villager: nextVillager, events }
}

export function updateVillagerNeed(
  state: VillageState,
  villagerId: VillagerId,
  need: NeedKey,
  delta: number,
  thresholds: NeedThresholdConfig = DEFAULT_NEED_THRESHOLDS,
): VillagerActionResult {
  const villager = state.villagers[villagerId]
  if (!villager) return { ok: false, error: 'VILLAGER_NOT_FOUND' }

  const previous = villager.needs[need]
  const nextNeeds = modifyNeedValue(villager.needs, need, delta, thresholds)
  if (nextNeeds[need] === previous) {
    return { ok: true, state, villager, events: [] }
  }
  const nextVillager: VillagerInstance = { ...villager, needs: nextNeeds }
  const nextState: VillageState = {
    ...state,
    villagers: { ...state.villagers, [villagerId]: nextVillager },
  }
  return {
    ok: true,
    state: nextState,
    villager: nextVillager,
    events: [
      {
        type: 'VILLAGER_NEED_CHANGED',
        villagerId,
        need,
        previous,
        current: nextNeeds[need],
      },
    ],
  }
}

export function setVillagerState(
  state: VillageState,
  villagerId: VillagerId,
  nextStateValue: VillagerState,
): VillagerActionResult {
  const villager = state.villagers[villagerId]
  if (!villager) return { ok: false, error: 'VILLAGER_NOT_FOUND' }
  if (!canTransitionVillagerState(villager.state, nextStateValue)) {
    return { ok: false, error: 'INVALID_STATE_TRANSITION' }
  }
  if (villager.state === nextStateValue) {
    return { ok: true, state, villager, events: [] }
  }
  const nextVillager: VillagerInstance = { ...villager, state: nextStateValue }
  const nextState: VillageState = {
    ...state,
    villagers: { ...state.villagers, [villagerId]: nextVillager },
  }
  return {
    ok: true,
    state: nextState,
    villager: nextVillager,
    events: [
      {
        type: 'VILLAGER_STATE_CHANGED',
        villagerId,
        previous: villager.state,
        current: nextStateValue,
      },
    ],
  }
}
