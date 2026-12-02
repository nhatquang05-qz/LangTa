import type {
  AchievementDefinition,
  BuildingInstanceId,
  BuildingUpgradeDefinition,
  ConstructionSite,
  GameCatalogs,
  GameEvent,
  LevelUpEvaluation,
  ProgressionRequirementCheck,
  VillageLevelDefinition,
  VillageProgressionState,
  VillageState,
  VillageStatistics,
  VillageTierId,
} from '@langta/shared'
import {
  getTotalHousingCapacity,
  getTotalStorageCapacity,
} from '../buildings/registry.ts'
import { getVillageNeedsForecast } from '../economy/needs.ts'
import { addLedgerResource } from '../inventory/operations.ts'
import {
  computeGlobalResourceBalances,
  deductVillageResources,
  storageInventoryId,
} from '../inventory/queries.ts'

export function getTierForLevel(level: number): VillageTierId {
  if (level <= 5) return 'hamlet'
  if (level <= 10) return 'settlement'
  if (level <= 20) return 'village'
  if (level <= 30) return 'craft_village'
  if (level <= 40) return 'model_village'
  return 'town'
}

export function createInitialStatistics(
  initialPop = 5,
  initialHappiness = 65,
): VillageStatistics {
  return {
    totalBuildingsConstructed: 0,
    totalBuildingsUpgraded: 0,
    totalResourcesGathered: 0,
    totalResourcesTransported: 0,
    totalCropsHarvested: 0,
    totalAnimalsRaised: 0,
    totalProductionBatches: 0,
    totalVillagersJoined: 0,
    totalMealsConsumed: 0,
    totalTechnologiesResearched: 0,
    totalFestivalsHeld: 0,
    highestPopulation: initialPop,
    highestHappiness: initialHappiness,
    daysPlayed: 1,
  }
}

export function createInitialProgressionState(
  level = 1,
  initialPop = 5,
): VillageProgressionState {
  return {
    experience: { current: 0, lifetime: 0 },
    tierId: getTierForLevel(level),
    completedMilestones: [],
    awardedExpKeys: {},
    achievements: {},
    statistics: createInitialStatistics(initialPop, 65),
    activeUpgrades: {},
  }
}

export function grantVillageExperience(
  state: VillageState,
  amount: number,
  uniqueKey: string,
  reason: string,
): { state: VillageState; granted: boolean; events: GameEvent[] } {
  if (!Number.isFinite(amount) || amount <= 0) {
    return { state, granted: false, events: [] }
  }
  if (state.progression.awardedExpKeys[uniqueKey]) {
    return { state, granted: false, events: [] }
  }
  const delta = Math.round(amount)
  const nextState: VillageState = {
    ...state,
    progression: {
      ...state.progression,
      experience: {
        current: state.progression.experience.current + delta,
        lifetime: state.progression.experience.lifetime + delta,
      },
      awardedExpKeys: {
        ...state.progression.awardedExpKeys,
        [uniqueKey]: true,
      },
    },
  }
  return {
    state: nextState,
    granted: true,
    events: [
      {
        type: 'VILLAGE_EXP_GAINED',
        detail: `+${delta} EXP (${reason})`,
        tick: state.clock.tick,
      },
    ],
  }
}

export function evaluateLevelUp(
  state: VillageState,
  villageLevels: readonly VillageLevelDefinition[],
  catalogs: Pick<GameCatalogs, 'buildings'>,
): LevelUpEvaluation {
  const maxLevel = villageLevels.reduce((m, l) => Math.max(m, l.level), 50)
  if (state.villageLevel >= maxLevel) {
    return {
      currentLevel: state.villageLevel,
      nextLevel: null,
      canLevelUp: false,
      atMaxLevel: true,
      checks: [],
      missing: [],
    }
  }
  const nextDef = villageLevels.find((l) => l.level === state.villageLevel + 1)
  if (!nextDef) {
    return {
      currentLevel: state.villageLevel,
      nextLevel: null,
      canLevelUp: false,
      atMaxLevel: true,
      checks: [],
      missing: [],
    }
  }

  const forecast = getVillageNeedsForecast(state)
  const pop = Object.keys(state.villagers).length || state.population
  const checks: ProgressionRequirementCheck[] = []
  const req = nextDef.requirements

  checks.push({
    key: 'experience',
    label: 'Kinh nghiệm làng (EXP)',
    required: req.experience,
    actual: state.progression.experience.current,
    met: state.progression.experience.current >= req.experience,
  })
  if (req.population > 0) {
    checks.push({
      key: 'population',
      label: 'Dân số tối thiểu',
      required: req.population,
      actual: pop,
      met: pop >= req.population,
    })
  }
  if (req.happiness > 0) {
    checks.push({
      key: 'happiness',
      label: 'Hạnh phúc trung bình',
      required: req.happiness,
      actual: forecast.averageHappiness,
      met: forecast.averageHappiness >= req.happiness,
    })
  }
  if (req.foodReserve > 0) {
    checks.push({
      key: 'foodReserve',
      label: 'Lương thực dự trữ',
      required: req.foodReserve,
      actual: forecast.edibleFoodReserve,
      met: forecast.edibleFoodReserve >= req.foodReserve,
    })
  }
  if (req.wealth > 0) {
    const coins = state.resources.coin ?? 0
    checks.push({
      key: 'wealth',
      label: 'Ngân quỹ (Xu)',
      required: req.wealth,
      actual: coins,
      met: coins >= req.wealth,
    })
  }
  if (req.knowledge > 0) {
    const knowledge = state.resources.knowledge ?? 0
    checks.push({
      key: 'knowledge',
      label: 'Tri thức',
      required: req.knowledge,
      actual: knowledge,
      met: knowledge >= req.knowledge,
    })
  }
  for (const reqBuildingId of req.buildings) {
    const hasCompleted = Object.values(state.buildings).some(
      (b) => b.definitionId === reqBuildingId && b.status === 'completed',
    )
    const bName =
      catalogs.buildings.find((b) => b.id === reqBuildingId)?.name ??
      reqBuildingId
    checks.push({
      key: 'building_' + reqBuildingId,
      label: `Công trình: ${bName}`,
      required: 1,
      actual: hasCompleted ? 1 : 0,
      met: hasCompleted,
    })
  }

  const missing = checks.filter((c) => !c.met)
  return {
    currentLevel: state.villageLevel,
    nextLevel: nextDef.level,
    canLevelUp: missing.length === 0,
    atMaxLevel: false,
    checks,
    missing,
  }
}

export function performVillageLevelUp(
  state: VillageState,
  villageLevels: readonly VillageLevelDefinition[],
  catalogs: Pick<GameCatalogs, 'buildings'>,
): { ok: boolean; state: VillageState; events: GameEvent[]; error?: string } {
  const evalRes = evaluateLevelUp(state, villageLevels, catalogs)
  if (evalRes.atMaxLevel || evalRes.nextLevel === null) {
    return {
      ok: false,
      state,
      events: [],
      error: 'Làng đã đạt cấp tối đa (50).',
    }
  }
  if (!evalRes.canLevelUp) {
    return {
      ok: false,
      state,
      events: [],
      error: `Chưa đủ điều kiện lên cấp ${evalRes.nextLevel}: ${evalRes.missing.map((m) => m.label).join(', ')}`,
    }
  }

  const nextDef = villageLevels.find((l) => l.level === evalRes.nextLevel)!
  // Preserve surplus EXP per progression policy
  const remainingExp = Math.max(
    0,
    state.progression.experience.current - nextDef.requirements.experience,
  )
  const nextTier = getTierForLevel(nextDef.level)
  const milestoneId = nextDef.id
  const completedMilestones = state.progression.completedMilestones.includes(
    milestoneId,
  )
    ? state.progression.completedMilestones
    : [...state.progression.completedMilestones, milestoneId]

  const nextState: VillageState = {
    ...state,
    villageLevel: nextDef.level,
    progression: {
      ...state.progression,
      tierId: nextTier,
      experience: {
        ...state.progression.experience,
        current: remainingExp,
      },
      completedMilestones,
    },
  }
  return {
    ok: true,
    state: nextState,
    events: [
      {
        type: 'VILLAGE_LEVELED_UP',
        detail: `Làng đạt Cấp ${nextDef.level} (${nextDef.name})`,
        entityId: milestoneId,
        tick: state.clock.tick,
      },
    ],
  }
}

export function evaluateAchievements(
  state: VillageState,
  achievementDefs: readonly AchievementDefinition[],
): { state: VillageState; events: GameEvent[] } {
  const nextAchievements = { ...state.progression.achievements }
  const events: GameEvent[] = []
  let changed = false

  for (const def of achievementDefs) {
    if (!def.implemented) continue
    const prev = nextAchievements[def.id]
    const currentValue =
      def.metric === 'village_level'
        ? state.villageLevel
        : def.metric === 'cultural_buildings'
          ? state.culture.culturalValue
          : (state.progression.statistics[def.metric] ?? 0)
    const unlocked = prev?.unlocked || currentValue >= def.target
    if (
      !prev ||
      prev.currentValue !== currentValue ||
      prev.unlocked !== unlocked
    ) {
      changed = true
      nextAchievements[def.id] = {
        achievementId: def.id,
        currentValue,
        unlocked,
        unlockedAtTick: unlocked
          ? (prev?.unlockedAtTick ?? state.clock.tick)
          : null,
        rewardClaimed: prev?.rewardClaimed ?? false,
      }
      if (unlocked && !prev?.unlocked) {
        events.push({
          type: 'ACHIEVEMENT_UNLOCKED',
          detail: def.name,
          entityId: def.id,
          tick: state.clock.tick,
        })
      }
    }
  }

  if (!changed) return { state, events }
  return {
    state: {
      ...state,
      progression: { ...state.progression, achievements: nextAchievements },
    },
    events,
  }
}

export function claimAchievementReward(
  state: VillageState,
  achievementId: string,
  achievementDefs: readonly AchievementDefinition[],
): { ok: boolean; state: VillageState; events: GameEvent[]; error?: string } {
  const def = achievementDefs.find((a) => a.id === achievementId)
  const prog = state.progression.achievements[achievementId]
  if (!def || !prog || !prog.unlocked) {
    return {
      ok: false,
      state,
      events: [],
      error: 'Thành tựu chưa được mở khóa.',
    }
  }
  if (prog.rewardClaimed) {
    return {
      ok: false,
      state,
      events: [],
      error: 'Phần thưởng thành tựu đã được nhận trước đó.',
    }
  }

  let current: VillageState = {
    ...state,
    progression: {
      ...state.progression,
      achievements: {
        ...state.progression.achievements,
        [achievementId]: { ...prog, rewardClaimed: true },
      },
    },
  }
  const events: GameEvent[] = []
  if (def.reward.coin && def.reward.coin > 0) {
    const nextLedger = addLedgerResource(
      current.ledger,
      'coin',
      def.reward.coin,
    )
    current = {
      ...current,
      ledger: nextLedger,
      resources: computeGlobalResourceBalances(
        current.inventories,
        nextLedger,
        current.buildings,
      ),
    }
  }
  if (def.reward.exp && def.reward.exp > 0) {
    const expRes = grantVillageExperience(
      current,
      def.reward.exp,
      `ach_reward:${achievementId}`,
      def.name,
    )
    current = expRes.state
    events.push(...expRes.events)
  }
  events.push({
    type: 'ACHIEVEMENT_REWARD_CLAIMED',
    detail: def.name,
    entityId: achievementId,
    tick: state.clock.tick,
  })
  return { ok: true, state: current, events }
}

// === BUILDING UPGRADE SYSTEM ===
export function requestBuildingUpgrade(
  state: VillageState,
  buildingId: BuildingInstanceId,
  upgradeId: string,
  upgradeDefs: readonly BuildingUpgradeDefinition[],
  catalogs: Pick<GameCatalogs, 'buildings' | 'resources'>,
): { ok: boolean; state: VillageState; events: GameEvent[]; error?: string } {
  const building = state.buildings[buildingId]
  if (!building || building.status !== 'completed') {
    return {
      ok: false,
      state,
      events: [],
      error: 'Công trình chưa hoàn thành hoặc không tồn tại.',
    }
  }
  if (state.progression.activeUpgrades[buildingId]) {
    return {
      ok: false,
      state,
      events: [],
      error: 'Công trình đang được nâng cấp.',
    }
  }
  const upg = upgradeDefs.find((u) => u.id === upgradeId)
  if (!upg || upg.fromDefinitionId !== building.definitionId) {
    return {
      ok: false,
      state,
      events: [],
      error: 'Bản nâng cấp không phù hợp với công trình này.',
    }
  }
  if (building.level < upg.requiredBuildingLevel) {
    return { ok: false, state, events: [], error: 'Cấp công trình chưa đạt.' }
  }
  if (state.villageLevel < upg.requiredVillageLevel) {
    return {
      ok: false,
      state,
      events: [],
      error: `Cần Cấp làng ${upg.requiredVillageLevel}.`,
    }
  }
  for (const techId of upg.requiredTechnologyIds) {
    if (!state.unlockedTechnologies.includes(techId)) {
      return {
        ok: false,
        state,
        events: [],
        error: `Cần công nghệ ${techId}.`,
      }
    }
  }

  const ded = deductVillageResources(state, upg.cost, catalogs.resources)
  if (!ded.ok) {
    return {
      ok: false,
      state,
      events: [],
      error: 'Không đủ nguyên liệu để nâng cấp.',
    }
  }

  const siteId = 'site_upg_' + ded.state.nextSiteSeq
  const site: ConstructionSite = {
    id: siteId,
    buildingId,
    definitionId: upg.toDefinitionId,
    status: 'WAITING_WORKERS',
    priority: 'HIGH',
    materials: upg.cost.map((c) => ({
      resourceId: c.resourceId,
      required: c.amount,
      reserved: c.amount,
      delivered: c.amount,
      consumed: 0,
    })),
    requiredWork: upg.requiredWork,
    completedWork: 0,
    assignedWorkers: 0,
    workerCapacity: 2,
    paused: false,
    createdAtTick: ded.state.clock.tick,
    startedAtTick: null,
    completedAtTick: null,
    cancellationReason: null,
  }

  const nextState: VillageState = {
    ...ded.state,
    nextSiteSeq: ded.state.nextSiteSeq + 1,
    constructionSites: { ...ded.state.constructionSites, [siteId]: site },
    progression: {
      ...ded.state.progression,
      activeUpgrades: {
        ...ded.state.progression.activeUpgrades,
        [buildingId]: {
          upgradeId: upg.id,
          buildingId,
          fromDefinitionId: upg.fromDefinitionId,
          toDefinitionId: upg.toDefinitionId,
          siteId,
          startedAtTick: ded.state.clock.tick,
        },
      },
    },
  }
  return {
    ok: true,
    state: nextState,
    events: [
      {
        type: 'BUILDING_UPGRADE_STARTED',
        detail: upg.name,
        entityId: buildingId,
        tick: state.clock.tick,
      },
    ],
  }
}

export function completeBuildingUpgradeIfReady(
  state: VillageState,
  upgradeDefs: readonly BuildingUpgradeDefinition[],
  catalogs: Pick<GameCatalogs, 'buildings'>,
): { state: VillageState; events: GameEvent[] } {
  let current = state
  const events: GameEvent[] = []

  for (const active of Object.values(current.progression.activeUpgrades)) {
    const site = current.constructionSites[active.siteId]
    if (!site || site.status !== 'COMPLETED') continue
    const b = current.buildings[active.buildingId]
    const upg = upgradeDefs.find((u) => u.id === active.upgradeId)
    if (!b || !upg) continue

    // Preserve building ID, residents, inventory, production orders, and animal enclosures!
    const nextBuilding = {
      ...b,
      definitionId: upg.toDefinitionId,
      level: b.level + 1,
      status: 'completed' as const,
      constructionProgress: 1,
    }
    const nextBuildings = { ...current.buildings, [b.id]: nextBuilding }
    const nextActiveUpgrades = { ...current.progression.activeUpgrades }
    delete nextActiveUpgrades[b.id]

    // Expand storage inventory capacity if upgraded storehouse
    const nextInventories = { ...current.inventories }
    if (upg.newStorageCapacity) {
      const sInvId = storageInventoryId(b.id)
      const inv = nextInventories[sInvId]
      if (inv) {
        nextInventories[sInvId] = { ...inv, capacity: upg.newStorageCapacity }
      }
    }

    const updatedDraft: VillageState = {
      ...current,
      buildings: nextBuildings,
      inventories: nextInventories,
      progression: {
        ...current.progression,
        activeUpgrades: nextActiveUpgrades,
        statistics: {
          ...current.progression.statistics,
          totalBuildingsUpgraded:
            current.progression.statistics.totalBuildingsUpgraded + 1,
        },
      },
    }

    const expRes = grantVillageExperience(
      {
        ...updatedDraft,
        housingCapacity: getTotalHousingCapacity(
          updatedDraft,
          catalogs.buildings,
        ),
        storageCapacity: getTotalStorageCapacity(
          updatedDraft,
          catalogs.buildings,
        ),
      },
      20,
      `upgrade_done:${active.siteId}`,
      upg.name,
    )
    current = expRes.state
    events.push(...expRes.events, {
      type: 'BUILDING_UPGRADE_COMPLETED',
      detail: upg.name,
      entityId: b.id,
      tick: current.clock.tick,
    })
  }

  return { state: current, events }
}

export function cancelBuildingUpgrade(
  state: VillageState,
  buildingId: BuildingInstanceId,
): { ok: boolean; state: VillageState; events: GameEvent[] } {
  const active = state.progression.activeUpgrades[buildingId]
  if (!active) return { ok: false, state, events: [] }
  const nextSites = { ...state.constructionSites }
  delete nextSites[active.siteId]
  const nextUpgrades = { ...state.progression.activeUpgrades }
  delete nextUpgrades[buildingId]
  return {
    ok: true,
    state: {
      ...state,
      constructionSites: nextSites,
      progression: { ...state.progression, activeUpgrades: nextUpgrades },
    },
    events: [
      {
        type: 'BUILDING_UPGRADE_CANCELLED',
        detail: active.upgradeId,
        entityId: buildingId,
        tick: state.clock.tick,
      },
    ],
  }
}
