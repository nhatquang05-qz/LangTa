import type {
  BuildingDomainEvent,
  BuildingInstance,
  BuildingOccupancy,
  ConstructionConfig,
  ConstructionDomainEvent,
  ConstructionMaterial,
  ConstructionSite,
  DemolitionErrorCode,
  DemolitionRequest,
  DemolitionResult,
  GameCatalogs,
  PlacementRequest,
  PlacementResult,
  StartingScenario,
  VillagerDataBundle,
  VillagerInstance,
  VillageState,
  WorldState,
} from '@langta/shared'
import {
  deriveConstructionRequirements,
  FALLBACK_CONSTRUCTION_CONFIG,
  instantMaterialDeliveryAdapter,
  type MaterialDeliveryAdapter,
} from '../construction/adapters.ts'
import { syncConstructionJobs } from '../jobs/provider.ts'
import {
  buildNavigationGrid,
  updateNavigationRegion,
} from '../navigation/grid.ts'
import { generateStartingVillagers } from '../villagers/generator.ts'
import {
  getTotalPopulation,
  getWorkingAgePopulation,
} from '../villagers/registry.ts'
import { getOccupiedTiles, tileKey } from './footprint.ts'
import { getTotalHousingCapacity, getTotalStorageCapacity } from './registry.ts'
import { createResourceBalances, deductResources } from './resources.ts'
import {
  type BuildingCatalogs,
  validateBuildingPlacement,
} from './validation.ts'

function cloneWorldWithTileBuildings(
  world: WorldState,
  updates: Map<number, string | undefined>,
): WorldState {
  const tiles = world.tiles.slice()
  for (const [index, buildingId] of updates.entries()) {
    const tile = { ...tiles[index] }
    if (buildingId === undefined) delete tile.buildingId
    else tile.buildingId = buildingId
    tiles[index] = tile
  }
  return { ...world, tiles }
}

export function createVillageState(
  world: WorldState,
  catalogs: BuildingCatalogs &
    Partial<Pick<GameCatalogs, 'occupations' | 'villagers'>>,
  scenario: StartingScenario,
  villagerData?: VillagerDataBundle,
): VillageState {
  const buildings: Record<string, BuildingInstance> = {}
  const occupancy: BuildingOccupancy = {}
  const tileUpdates = new Map<number, string | undefined>()
  let seq = 1

  for (const marker of world.spawn.buildings) {
    const def = catalogs.buildings.find((b) => b.id === marker.definitionId)
    if (!def) continue
    const id = 'building_' + seq++
    const occupiedTiles = getOccupiedTiles(
      { x: marker.x, y: marker.y },
      def.footprint,
      0,
    )
    buildings[id] = {
      id,
      kind: 'building',
      definitionId: def.id,
      x: marker.x,
      y: marker.y,
      rotation: 0,
      level: 1,
      occupiedTiles,
      status: 'completed',
      constructionProgress: 1,
      createdAtTick: 0,
      isStarting: true,
    }
    for (const pos of occupiedTiles) {
      occupancy[tileKey(pos.x, pos.y)] = id
      const index = pos.y * world.width + pos.x
      if (index >= 0 && index < world.tiles.length) {
        tileUpdates.set(index, id)
      }
    }
  }

  const nextWorld = cloneWorldWithTileBuildings(world, tileUpdates)
  let villagers: Record<string, VillagerInstance> = {}
  let nextVillagerSeq = 1
  if (villagerData && catalogs.occupations && catalogs.villagers) {
    const generated = generateStartingVillagers(
      nextWorld,
      buildings,
      occupancy,
      {
        buildings: catalogs.buildings,
        terrain: catalogs.terrain,
        occupations: catalogs.occupations,
        villagers: catalogs.villagers,
      },
      scenario,
      villagerData,
    )
    villagers = generated.villagers
    nextVillagerSeq = generated.nextVillagerSeq
  }

  const navigation = buildNavigationGrid(
    nextWorld,
    buildings,
    {},
    occupancy,
    catalogs.terrain,
    1,
  )

  const draft: VillageState = {
    clock: { tick: 0, elapsedMs: 0 },
    villageLevel: scenario.villageLevel,
    unlockedTechnologies: [],
    population:
      Object.keys(villagers).length > 0
        ? Object.keys(villagers).length
        : scenario.population,
    world: nextWorld,
    buildings,
    occupancy,
    resources: createResourceBalances(scenario.resources),
    nextBuildingSeq: seq,
    housingCapacity: 0,
    storageCapacity: 0,
    constructionSites: {},
    nextSiteSeq: 1,
    villagers,
    nextVillagerSeq,
    navigation,
    nextMovementCommandSeq: 1,
    pathQueue: [],
    pathReservations: {},
    jobs: {},
    tasks: {},
    assignments: {},
    workReservations: {},
    nextJobSeq: 1,
    nextTaskSeq: 1,
    nextAssignmentSeq: 1,
    lastScheduleTick: -1,
    workforcePool: scenario.population,
    gameSpeed: 1,
    paused: false,
  }

  const population =
    getTotalPopulation(draft) > 0
      ? getTotalPopulation(draft)
      : scenario.population
  const workforcePool =
    getTotalPopulation(draft) > 0
      ? getWorkingAgePopulation(draft, villagerData?.lifeStages)
      : scenario.population

  return {
    ...draft,
    population,
    workforcePool,
    housingCapacity: getTotalHousingCapacity(draft, catalogs.buildings),
    storageCapacity: getTotalStorageCapacity(draft, catalogs.buildings),
  }
}

export function placeBuilding(
  state: VillageState,
  request: PlacementRequest,
  catalogs: BuildingCatalogs,
  constructionConfig: ConstructionConfig = FALLBACK_CONSTRUCTION_CONFIG,
  materialAdapter: MaterialDeliveryAdapter = instantMaterialDeliveryAdapter,
): PlacementResult {
  const errors = validateBuildingPlacement(state, request, catalogs)
  if (errors.length > 0) {
    return {
      ok: false,
      errors,
      events: [
        {
          type: 'BUILDING_PLACEMENT_FAILED',
          definitionId: request.definitionId,
          x: request.x,
          y: request.y,
          errors,
        },
      ],
    }
  }

  const def = catalogs.buildings.find((b) => b.id === request.definitionId)!
  const rotation = request.rotation ?? 0
  const buildingId = 'building_' + state.nextBuildingSeq
  const siteId = 'site_' + state.nextSiteSeq
  const occupiedTiles = getOccupiedTiles(
    { x: request.x, y: request.y },
    def.footprint,
    rotation,
  )

  const requirements = deriveConstructionRequirements(def, constructionConfig)
  const reservedMaterials: ConstructionMaterial[] = requirements.materials.map(
    (item) => ({
      resourceId: item.resourceId,
      required: item.amount,
      reserved: item.amount,
      delivered: 0,
      consumed: 0,
    }),
  )
  const materials = constructionConfig.instantMaterialDelivery
    ? materialAdapter.deliver(reservedMaterials)
    : reservedMaterials
  const siteStatus = constructionConfig.instantMaterialDelivery
    ? 'WAITING_WORKERS'
    : 'WAITING_MATERIALS'

  const building: BuildingInstance = {
    id: buildingId,
    kind: 'building',
    definitionId: def.id,
    x: request.x,
    y: request.y,
    rotation,
    level: 1,
    occupiedTiles,
    status: 'under_construction',
    constructionProgress: 0,
    createdAtTick: state.clock.tick,
  }

  const site: ConstructionSite = {
    id: siteId,
    buildingId,
    definitionId: def.id,
    status: siteStatus,
    priority: 'NORMAL',
    materials,
    requiredWork: requirements.requiredWork,
    completedWork: 0,
    workerCapacity: requirements.maxWorkers,
    assignedWorkers: 0,
    paused: false,
    createdAtTick: state.clock.tick,
    startedAtTick: null,
    completedAtTick: null,
    cancellationReason: null,
  }

  const nextResources = deductResources(state.resources, def.constructionCost)
  const nextOccupancy: BuildingOccupancy = { ...state.occupancy }
  const tileUpdates = new Map<number, string | undefined>()
  for (const pos of occupiedTiles) {
    nextOccupancy[tileKey(pos.x, pos.y)] = buildingId
    tileUpdates.set(pos.y * state.world.width + pos.x, buildingId)
  }

  const nextBuildings = { ...state.buildings, [buildingId]: building }
  const nextSites = { ...state.constructionSites, [siteId]: site }
  const nextWorld = cloneWorldWithTileBuildings(state.world, tileUpdates)
  const nextNavigation = updateNavigationRegion(
    state.navigation,
    occupiedTiles,
    nextWorld,
    nextBuildings,
    nextSites,
    nextOccupancy,
    catalogs.terrain,
  )

  const baseNextState: VillageState = {
    ...state,
    world: nextWorld,
    buildings: nextBuildings,
    occupancy: nextOccupancy,
    navigation: nextNavigation,
    resources: nextResources,
    nextBuildingSeq: state.nextBuildingSeq + 1,
    constructionSites: nextSites,
    nextSiteSeq: state.nextSiteSeq + 1,
  }

  // Automatically create the corresponding construction job when villagers exist.
  const jobSync =
    Object.keys(baseNextState.villagers).length > 0
      ? syncConstructionJobs(baseNextState, catalogs)
      : { state: baseNextState, events: [] }
  const nextState = jobSync.state

  const events: (BuildingDomainEvent | ConstructionDomainEvent)[] = [
    {
      type: 'BUILDING_PLACED',
      buildingId,
      definitionId: def.id,
      x: request.x,
      y: request.y,
      rotation,
    },
    {
      type: 'CONSTRUCTION_PLANNED',
      siteId,
      buildingId,
      definitionId: def.id,
    },
  ]

  if (def.constructionCost.length > 0) {
    const changes: Record<string, number> = {}
    for (const item of def.constructionCost) {
      changes[item.resourceId] = -item.amount
    }
    events.push({ type: 'RESOURCE_BALANCE_CHANGED', changes })
    events.push({
      type: 'CONSTRUCTION_MATERIALS_RESERVED',
      siteId,
      materials: def.constructionCost,
    })
    if (constructionConfig.instantMaterialDelivery) {
      events.push({
        type: 'CONSTRUCTION_MATERIALS_DELIVERED',
        siteId,
        materials: def.constructionCost,
      })
    }
  }

  return { ok: true, state: nextState, building, site, events }
}

export function validateDemolition(
  state: VillageState,
  request: DemolitionRequest,
  catalogs: BuildingCatalogs,
): DemolitionErrorCode | null {
  const building = state.buildings[request.instanceId]
  if (!building) return 'BUILDING_NOT_FOUND'
  if (building.status === 'demolished') return 'ALREADY_DEMOLISHED'
  if (building.status !== 'completed') return 'BUILDING_NOT_FOUND'

  const def = catalogs.buildings.find((b) => b.id === building.definitionId)
  if (!def) return null

  if (
    def.housingCapacity > 0 &&
    state.housingCapacity - def.housingCapacity < state.population
  ) {
    return 'PROTECTED_STARTING_HOUSING'
  }
  if (
    def.storageCapacity > 0 &&
    state.storageCapacity - def.storageCapacity <= 0
  ) {
    return 'PROTECTED_STARTING_STORAGE'
  }
  return null
}

export function demolishBuilding(
  state: VillageState,
  request: DemolitionRequest,
  catalogs: BuildingCatalogs,
): DemolitionResult {
  const error = validateDemolition(state, request, catalogs)
  if (error) return { ok: false, error }

  const building = state.buildings[request.instanceId]
  const def = catalogs.buildings.find((b) => b.id === building.definitionId)
  const nextBuildings = { ...state.buildings }
  delete nextBuildings[request.instanceId]

  const nextOccupancy: BuildingOccupancy = { ...state.occupancy }
  const tileUpdates = new Map<number, string | undefined>()
  for (const pos of building.occupiedTiles) {
    delete nextOccupancy[tileKey(pos.x, pos.y)]
    tileUpdates.set(pos.y * state.world.width + pos.x, undefined)
  }

  const nextWorld = cloneWorldWithTileBuildings(state.world, tileUpdates)
  const nextHousing = Math.max(
    0,
    state.housingCapacity - (def?.housingCapacity ?? 0),
  )
  const nextStorage = Math.max(
    0,
    state.storageCapacity - (def?.storageCapacity ?? 0),
  )

  // Clean up any villager home references pointing to the demolished building.
  let nextVillagers = state.villagers
  const displaced = Object.values(state.villagers).filter(
    (v) => v.homeBuildingId === building.id,
  )
  if (displaced.length > 0) {
    nextVillagers = { ...state.villagers }
    const defMap = new Map(catalogs.buildings.map((b) => [b.id, b]))
    const remainingHomes = Object.values(nextBuildings)
      .filter(
        (b) =>
          b.status === 'completed' &&
          (defMap.get(b.definitionId)?.housingCapacity ?? 0) > 0,
      )
      .sort((a, b) => a.id.localeCompare(b.id))
    const occupiedCount = new Map<string, number>()
    for (const v of Object.values(nextVillagers)) {
      if (v.homeBuildingId && v.homeBuildingId !== building.id) {
        occupiedCount.set(
          v.homeBuildingId,
          (occupiedCount.get(v.homeBuildingId) ?? 0) + 1,
        )
      }
    }
    for (const resident of displaced) {
      let replacement: string | null = null
      for (const h of remainingHomes) {
        const cap = defMap.get(h.definitionId)?.housingCapacity ?? 0
        const used = occupiedCount.get(h.id) ?? 0
        if (used < cap) {
          replacement = h.id
          occupiedCount.set(h.id, used + 1)
          break
        }
      }
      nextVillagers[resident.id] = {
        ...resident,
        homeBuildingId: replacement,
      }
    }
  }

  const demolished: BuildingInstance = {
    ...building,
    status: 'demolished',
  }

  const nextNavigation = updateNavigationRegion(
    state.navigation,
    building.occupiedTiles,
    nextWorld,
    nextBuildings,
    state.constructionSites,
    nextOccupancy,
    catalogs.terrain,
  )

  const nextState: VillageState = {
    ...state,
    world: nextWorld,
    buildings: nextBuildings,
    occupancy: nextOccupancy,
    navigation: nextNavigation,
    villagers: nextVillagers,
    housingCapacity: nextHousing,
    storageCapacity: nextStorage,
  }

  const events: BuildingDomainEvent[] = [
    {
      type: 'BUILDING_DEMOLISHED',
      buildingId: building.id,
      definitionId: building.definitionId,
      x: building.x,
      y: building.y,
    },
  ]

  if (nextHousing !== state.housingCapacity) {
    events.push({
      type: 'HOUSING_CAPACITY_CHANGED',
      previous: state.housingCapacity,
      current: nextHousing,
    })
  }
  if (nextStorage !== state.storageCapacity) {
    events.push({
      type: 'STORAGE_CAPACITY_CHANGED',
      previous: state.storageCapacity,
      current: nextStorage,
    })
  }

  return { ok: true, state: nextState, demolished, events }
}
