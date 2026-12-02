import type {
  BuildingInstanceId,
  LifeStageDefinition,
  VillagerHousingSummary,
  VillagerId,
  VillagerInstance,
  VillagerLifeStage,
  VillagerPopulationSummary,
  VillagerState,
  VillageState,
} from '@langta/shared'

export function getAllVillagers(state: VillageState): VillagerInstance[] {
  return Object.values(state.villagers)
}

export function getVillagerById(
  state: VillageState,
  villagerId: VillagerId,
): VillagerInstance | undefined {
  return state.villagers[villagerId]
}

export function getVillagersByOccupation(
  state: VillageState,
  occupationId: string,
): VillagerInstance[] {
  return getAllVillagers(state).filter((v) => v.occupationId === occupationId)
}

export function getVillagersByLifeStage(
  state: VillageState,
  lifeStage: VillagerLifeStage,
): VillagerInstance[] {
  return getAllVillagers(state).filter((v) => v.lifeStage === lifeStage)
}

export function getVillagersByState(
  state: VillageState,
  villagerState: VillagerState,
): VillagerInstance[] {
  return getAllVillagers(state).filter((v) => v.state === villagerState)
}

export function getVillagersByTrait(
  state: VillageState,
  traitId: string,
): VillagerInstance[] {
  return getAllVillagers(state).filter((v) => v.traits.includes(traitId))
}

export function getVillagersByHome(
  state: VillageState,
  homeBuildingId: BuildingInstanceId,
): VillagerInstance[] {
  return getAllVillagers(state).filter(
    (v) => v.homeBuildingId === homeBuildingId,
  )
}

export function getHomeResidents(
  state: VillageState,
  homeBuildingId: BuildingInstanceId,
): VillagerInstance[] {
  return getVillagersByHome(state, homeBuildingId)
}

export function getVillagersByWorkplace(
  state: VillageState,
  workplaceBuildingId: BuildingInstanceId,
): VillagerInstance[] {
  return getAllVillagers(state).filter(
    (v) => v.workplaceBuildingId === workplaceBuildingId,
  )
}

export function getTotalPopulation(state: VillageState): number {
  return Object.keys(state.villagers).length
}

export function getWorkingAgePopulation(
  state: VillageState,
  stages?: readonly LifeStageDefinition[],
): number {
  const villagers = getAllVillagers(state)
  if (villagers.length === 0) return state.population
  if (!stages) {
    return villagers.filter((v) => v.lifeStage === 'adult').length
  }
  const workingStages = new Set(
    stages.filter((s) => s.canWork).map((s) => s.id),
  )
  return villagers.filter((v) => workingStages.has(v.lifeStage)).length
}

export function getHousedPopulation(state: VillageState): number {
  return getAllVillagers(state).filter((v) => v.homeBuildingId !== null).length
}

export function getHomelessPopulation(state: VillageState): number {
  return getAllVillagers(state).filter((v) => v.homeBuildingId === null).length
}

export function getOccupationDistribution(
  state: VillageState,
): Record<string, number> {
  const dist: Record<string, number> = {}
  for (const v of getAllVillagers(state)) {
    dist[v.occupationId] = (dist[v.occupationId] ?? 0) + 1
  }
  return dist
}

export function getAverageHappiness(state: VillageState): number {
  const villagers = getAllVillagers(state)
  if (villagers.length === 0) return 0
  const total = villagers.reduce((sum, v) => sum + v.needs.happiness, 0)
  return Math.round(total / villagers.length)
}

export function getAvailableHousingCapacity(state: VillageState): number {
  return Math.max(0, state.housingCapacity - getHousedPopulation(state))
}

export function getHousingSummary(state: VillageState): VillagerHousingSummary {
  const housed = getHousedPopulation(state)
  const homeless = getHomelessPopulation(state)
  return {
    totalCapacity: state.housingCapacity,
    occupiedBeds: housed,
    availableBeds: Math.max(0, state.housingCapacity - housed),
    housedVillagers: housed,
    homelessVillagers: homeless,
  }
}

export function getPopulationSummary(
  state: VillageState,
  stages?: readonly LifeStageDefinition[],
): VillagerPopulationSummary {
  const total = getTotalPopulation(state)
  const housed = getHousedPopulation(state)
  return {
    total,
    workingAge: getWorkingAgePopulation(state, stages),
    housed,
    homeless: total - housed,
    housingCapacity: state.housingCapacity,
    availableHousing: Math.max(0, state.housingCapacity - housed),
    averageHappiness: getAverageHappiness(state),
    occupationDistribution: getOccupationDistribution(state),
  }
}
