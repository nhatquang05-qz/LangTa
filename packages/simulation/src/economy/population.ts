import type {
  GameCatalogs,
  GameEvent,
  Household,
  ImmigrationCandidate,
  PopulationPolicy,
  VillageAttractiveness,
  VillagerDataBundle,
  VillagerInstance,
  VillageState,
} from '@langta/shared'
import { createInventory } from '../inventory/operations.ts'
import { villagerInventoryId } from '../inventory/queries.ts'
import { createDefaultWorkerPreference } from '../jobs/stateMachine.ts'
import { createInitialMovementState } from '../navigation/commands.ts'
import { assignVillagerHome } from '../villagers/commands.ts'
import {
  getAvailableHousingCapacity,
  getHomeResidents,
  getTotalPopulation,
  getWorkingAgePopulation,
} from '../villagers/registry.ts'
import {
  ALL_VILLAGER_SKILL_IDS,
  getLifeStageFromAge,
} from '../villagers/rules.ts'
import { findValidVillagerSpawnPositions } from '../villagers/spawn.ts'
import { seededRandom } from '../world/random.ts'
import { getVillageNeedsForecast } from './needs.ts'

export const DEFAULT_POPULATION_POLICY: PopulationPolicy = Object.freeze({
  autoHousingAssignment: true,
  autoAcceptImmigration: false,
  minFoodDaysForImmigration: 2,
  minWaterDaysForImmigration: 2,
  minHappinessForImmigration: 55,
  immigrationCooldownTicks: 360,
  maxPopulationCap: 40,
})

export function computeVillageAttractiveness(
  state: VillageState,
  catalogs: Pick<GameCatalogs, 'buildings'>,
): VillageAttractiveness {
  const forecast = getVillageNeedsForecast(state)
  const availableHousing = getAvailableHousingCapacity(state)
  const defMap = new Map(catalogs.buildings.map((b) => [b.id, b]))
  let culturalValue = 0
  for (const b of Object.values(state.buildings)) {
    if (b.status === 'completed') {
      culturalValue += defMap.get(b.definitionId)?.culturalValue ?? 0
    }
  }

  const housingScore = Math.min(25, availableHousing * 8)
  const foodScore = Math.min(25, forecast.estimatedFoodDays * 5)
  const waterScore = Math.min(20, forecast.estimatedWaterDays * 4)
  const happyScore = Math.min(20, (forecast.averageHappiness / 100) * 20)
  const cultureScore = Math.min(10, culturalValue * 2)
  const score = Math.round(
    Math.min(
      100,
      housingScore + foodScore + waterScore + happyScore + cultureScore,
    ),
  )

  const policy = state.populationPolicy
  const eligibleForImmigration =
    availableHousing > 0 &&
    forecast.estimatedFoodDays >= policy.minFoodDaysForImmigration &&
    forecast.estimatedWaterDays >= policy.minWaterDaysForImmigration &&
    forecast.averageHappiness >= policy.minHappinessForImmigration &&
    getTotalPopulation(state) < policy.maxPopulationCap

  return {
    score,
    availableHousing,
    foodSecurityDays: forecast.estimatedFoodDays,
    waterSecurityDays: forecast.estimatedWaterDays,
    averageHappiness: forecast.averageHappiness,
    averageHealth: forecast.averageHealth,
    culturalValue,
    eligibleForImmigration,
  }
}

export function autoAssignHomelessVillagers(
  state: VillageState,
  catalogs: Pick<GameCatalogs, 'buildings'>,
): { state: VillageState; events: GameEvent[] } {
  if (!state.populationPolicy.autoHousingAssignment) {
    return { state, events: [] }
  }
  let current = state
  const events: GameEvent[] = []
  const completedHomes = Object.values(current.buildings)
    .filter((b) => {
      if (b.status !== 'completed') return false
      return (
        (catalogs.buildings.find((d) => d.id === b.definitionId)
          ?.housingCapacity ?? 0) > 0
      )
    })
    .sort((a, b) => a.id.localeCompare(b.id))

  for (const v of Object.values(current.villagers)) {
    if (v.homeBuildingId !== null) continue
    for (const h of completedHomes) {
      const cap =
        catalogs.buildings.find((d) => d.id === h.definitionId)
          ?.housingCapacity ?? 0
      const used = getHomeResidents(current, h.id).length
      if (used < cap) {
        const res = assignVillagerHome(current, v.id, h.id, catalogs)
        if (res.ok) {
          current = res.state
          events.push(...res.events)
          break
        }
      }
    }
  }
  return { state: current, events }
}

export function syncHouseholds(state: VillageState): VillageState {
  // Ensure each occupied home has a Household record reflecting its residents.
  const nextHouseholds: Record<string, Household> = { ...state.households }
  let changed = false
  for (const v of Object.values(state.villagers)) {
    const alreadyIn = Object.values(nextHouseholds).some((h) =>
      h.memberIds.includes(v.id),
    )
    if (alreadyIn) continue
    const existingHomeHousehold = v.homeBuildingId
      ? Object.values(nextHouseholds).find(
          (h) => h.homeBuildingId === v.homeBuildingId,
        )
      : undefined
    if (existingHomeHousehold) {
      nextHouseholds[existingHomeHousehold.id] = {
        ...existingHomeHousehold,
        memberIds: [...existingHomeHousehold.memberIds, v.id],
      }
    } else {
      const hhId = 'hh_' + (Object.keys(nextHouseholds).length + 1)
      nextHouseholds[hhId] = {
        id: hhId,
        name: `Hộ ${v.fullName.split(' ')[0] ?? 'Làng'} #${Object.keys(nextHouseholds).length + 1}`,
        memberIds: [v.id],
        homeBuildingId: v.homeBuildingId,
        createdAtTick: state.clock.tick,
      }
    }
    changed = true
  }
  return changed ? { ...state, households: nextHouseholds } : state
}

export function createImmigrationCandidate(
  state: VillageState,
  villagerData: VillagerDataBundle,
): {
  state: VillageState
  candidate: ImmigrationCandidate
  events: GameEvent[]
} {
  const rng = seededRandom(
    JSON.stringify([
      'imm',
      state.world.seed,
      state.clock.tick,
      state.nextEconomySeq,
    ]),
  )
  const gender: 'male' | 'female' = rng() < 0.5 ? 'male' : 'female'
  const fam =
    villagerData.names.familyNames[
      Math.floor(rng() * villagerData.names.familyNames.length)
    ]
  const mids =
    gender === 'male'
      ? villagerData.names.maleMiddleNames
      : villagerData.names.femaleMiddleNames
  const givens =
    gender === 'male'
      ? villagerData.names.maleGivenNames
      : villagerData.names.femaleGivenNames
  const mid = mids[Math.floor(rng() * mids.length)]
  const given = givens[Math.floor(rng() * givens.length)]
  const fullName = `${fam} ${mid} ${given}`
  const age = 20 + Math.floor(rng() * 20)
  const occs = villagerData.generation.startingOccupations
  const occupationId = occs[Math.floor(rng() * occs.length)] ?? 'farmer'
  const trait =
    villagerData.traits[Math.floor(rng() * villagerData.traits.length)]?.id ??
    'hardworking'

  const id = 'imm_' + state.nextEconomySeq
  const candidate: ImmigrationCandidate = {
    id,
    fullName,
    gender,
    age,
    occupationId,
    traits: [trait],
    createdAtTick: state.clock.tick,
    expiresAtTick: state.clock.tick + 1440,
    status: 'PENDING',
  }
  return {
    candidate,
    state: {
      ...state,
      nextEconomySeq: state.nextEconomySeq + 1,
      lastImmigrationTick: state.clock.tick,
      immigrationCandidates: {
        ...state.immigrationCandidates,
        [id]: candidate,
      },
    },
    events: [
      {
        type: 'IMMIGRATION_CANDIDATE_CREATED',
        detail: `${fullName} (${age} tuổi)`,
        entityId: id,
        tick: state.clock.tick,
      },
    ],
  }
}

export function acceptImmigrationCandidate(
  state: VillageState,
  candidateId: string,
  catalogs: Pick<GameCatalogs, 'buildings' | 'terrain'>,
  villagerData: VillagerDataBundle,
):
  | {
      ok: true
      state: VillageState
      villager: VillagerInstance
      events: GameEvent[]
    }
  | { ok: false; error: string } {
  const cand = state.immigrationCandidates[candidateId]
  if (!cand || cand.status !== 'PENDING') {
    return { ok: false, error: 'Immigration candidate is not pending.' }
  }
  if (getAvailableHousingCapacity(state) <= 0) {
    return { ok: false, error: 'No available housing capacity.' }
  }

  const spawn = findValidVillagerSpawnPositions(
    state.world,
    state.buildings,
    state.occupancy,
    1,
    catalogs,
  )
  if (!spawn.ok || spawn.positions.length === 0) {
    return { ok: false, error: 'No valid spawn tile.' }
  }
  const pos = spawn.positions[0]
  const vId = 'villager_' + state.nextVillagerSeq

  const skills = {} as VillagerInstance['skills']
  for (const sk of ALL_VILLAGER_SKILL_IDS) {
    skills[sk] = { skillId: sk, level: 1, experience: 0 }
  }

  const newVillager: VillagerInstance = {
    id: vId,
    kind: 'resident',
    definitionId: 'adult_villager',
    fullName: cand.fullName,
    gender: cand.gender,
    age: cand.age,
    lifeStage: getLifeStageFromAge(cand.age, villagerData.lifeStages),
    traits: [...cand.traits],
    occupationId: cand.occupationId,
    occupationLevel: 1,
    occupationExperience: 0,
    skills,
    needs: {
      hunger: 80,
      thirst: 80,
      energy: 90,
      health: 100,
      happiness: 70,
      hygiene: 80,
      social: 65,
    },
    position: { ...pos },
    homeBuildingId: null,
    workplaceBuildingId: null,
    currentJobId: null,
    currentTaskId: null,
    currentAssignmentId: null,
    workPreference: createDefaultWorkerPreference(),
    state: 'IDLE',
    facing: 'south',
    movement: createInitialMovementState(pos, 'south'),
    appearance: {
      bodyStyle: villagerData.appearance.bodyStyles[0] ?? 'standard',
      skinTone: villagerData.appearance.skinTones[0] ?? '#e5be94',
      hairStyle: villagerData.appearance.hairStyles[0] ?? 'short',
      hairColor: villagerData.appearance.hairColors[0] ?? '#221d1b',
      clothingStyle: villagerData.appearance.clothingStyles[0] ?? 'ao_ba_ba',
      clothingColor: villagerData.appearance.clothingColors[0] ?? '#4f6246',
      headwear: 'non_la',
      accessory: 'none',
      spriteKey: 'villager_' + cand.gender,
    },
    relationships: [],
    createdAtTick: state.clock.tick,
  }

  const vInvId = villagerInventoryId(vId)
  const prevPop = state.population
  let nextState: VillageState = {
    ...state,
    nextVillagerSeq: state.nextVillagerSeq + 1,
    villagers: { ...state.villagers, [vId]: newVillager },
    inventories: {
      ...state.inventories,
      [vInvId]: createInventory(vInvId, 'villager', vId, 10),
    },
    immigrationCandidates: {
      ...state.immigrationCandidates,
      [candidateId]: { ...cand, status: 'ACCEPTED' },
    },
  }

  // Assign available home automatically.
  const housed = autoAssignHomelessVillagers(nextState, catalogs)
  nextState = syncHouseholds(housed.state)
  const nextPop = getTotalPopulation(nextState)
  const nextWorkforce = getWorkingAgePopulation(
    nextState,
    villagerData.lifeStages,
  )
  nextState = {
    ...nextState,
    population: nextPop,
    workforcePool: nextWorkforce,
  }

  return {
    ok: true,
    villager: nextState.villagers[vId],
    state: nextState,
    events: [
      ...housed.events,
      {
        type: 'IMMIGRATION_ACCEPTED',
        detail: cand.fullName,
        entityId: candidateId,
        tick: state.clock.tick,
      },
      {
        type: 'VILLAGER_JOINED',
        detail: cand.fullName,
        entityId: vId,
        tick: state.clock.tick,
      },
      {
        type: 'POPULATION_CHANGED',
        previous: prevPop,
        current: nextPop,
      },
    ],
  }
}

export function rejectImmigrationCandidate(
  state: VillageState,
  candidateId: string,
): { ok: boolean; state: VillageState; events: GameEvent[] } {
  const cand = state.immigrationCandidates[candidateId]
  if (!cand || cand.status !== 'PENDING') {
    return { ok: false, state, events: [] }
  }
  return {
    ok: true,
    state: {
      ...state,
      immigrationCandidates: {
        ...state.immigrationCandidates,
        [candidateId]: { ...cand, status: 'REJECTED' },
      },
    },
    events: [
      {
        type: 'IMMIGRATION_REJECTED',
        detail: cand.fullName,
        entityId: candidateId,
        tick: state.clock.tick,
      },
    ],
  }
}

export function setPopulationPolicy(
  state: VillageState,
  patch: Partial<PopulationPolicy>,
): VillageState {
  return {
    ...state,
    populationPolicy: { ...state.populationPolicy, ...patch },
  }
}

export function stepPopulationSystem(
  state: VillageState,
  catalogs: Pick<GameCatalogs, 'buildings' | 'terrain'>,
  villagerData?: VillagerDataBundle,
): { state: VillageState; events: GameEvent[] } {
  let current = syncHouseholds(state)
  const events: GameEvent[] = []

  // Auto-house homeless villagers if enabled.
  const housed = autoAssignHomelessVillagers(current, catalogs)
  current = housed.state
  events.push(...housed.events)

  // Evaluate immigration periodically when cooldown elapsed and no pending candidate exists.
  if (villagerData) {
    const hasPending = Object.values(current.immigrationCandidates).some(
      (c) => c.status === 'PENDING',
    )
    const cooldownOk =
      current.lastImmigrationTick < 0 ||
      current.clock.tick - current.lastImmigrationTick >=
        current.populationPolicy.immigrationCooldownTicks

    if (!hasPending && cooldownOk) {
      const attr = computeVillageAttractiveness(current, catalogs)
      if (attr.eligibleForImmigration) {
        const created = createImmigrationCandidate(current, villagerData)
        current = created.state
        events.push(...created.events)
        if (current.populationPolicy.autoAcceptImmigration) {
          const accepted = acceptImmigrationCandidate(
            current,
            created.candidate.id,
            catalogs,
            villagerData,
          )
          if (accepted.ok) {
            current = accepted.state
            events.push(...accepted.events)
          }
        }
      }
    }
  }

  return { state: current, events }
}
