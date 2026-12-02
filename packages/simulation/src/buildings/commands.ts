import type {
  BuildingDomainEvent,
  BuildingInstance,
  BuildingOccupancy,
  DemolitionErrorCode,
  DemolitionRequest,
  DemolitionResult,
  PlacementRequest,
  PlacementResult,
  StartingScenario,
  VillageState,
  WorldState,
} from '@langta/shared'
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
  catalogs: BuildingCatalogs,
  scenario: StartingScenario,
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
  const draft: VillageState = {
    clock: { tick: 0, elapsedMs: 0 },
    villageLevel: scenario.villageLevel,
    unlockedTechnologies: [],
    population: scenario.population,
    world: nextWorld,
    buildings,
    occupancy,
    resources: createResourceBalances(scenario.resources),
    nextBuildingSeq: seq,
    housingCapacity: 0,
    storageCapacity: 0,
  }

  return {
    ...draft,
    housingCapacity: getTotalHousingCapacity(draft, catalogs.buildings),
    storageCapacity: getTotalStorageCapacity(draft, catalogs.buildings),
  }
}

export function placeBuilding(
  state: VillageState,
  request: PlacementRequest,
  catalogs: BuildingCatalogs,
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
  const id = 'building_' + state.nextBuildingSeq
  const occupiedTiles = getOccupiedTiles(
    { x: request.x, y: request.y },
    def.footprint,
    rotation,
  )

  const building: BuildingInstance = {
    id,
    kind: 'building',
    definitionId: def.id,
    x: request.x,
    y: request.y,
    rotation,
    level: 1,
    occupiedTiles,
    status: 'completed',
    constructionProgress: 1,
    createdAtTick: state.clock.tick,
  }

  const nextResources = deductResources(state.resources, def.constructionCost)
  const nextOccupancy: BuildingOccupancy = { ...state.occupancy }
  const tileUpdates = new Map<number, string | undefined>()
  for (const pos of occupiedTiles) {
    nextOccupancy[tileKey(pos.x, pos.y)] = id
    tileUpdates.set(pos.y * state.world.width + pos.x, id)
  }

  const nextBuildings = { ...state.buildings, [id]: building }
  const nextWorld = cloneWorldWithTileBuildings(state.world, tileUpdates)
  const nextHousing = state.housingCapacity + def.housingCapacity
  const nextStorage = state.storageCapacity + def.storageCapacity

  const nextState: VillageState = {
    ...state,
    world: nextWorld,
    buildings: nextBuildings,
    occupancy: nextOccupancy,
    resources: nextResources,
    nextBuildingSeq: state.nextBuildingSeq + 1,
    housingCapacity: nextHousing,
    storageCapacity: nextStorage,
  }

  const events: BuildingDomainEvent[] = [
    {
      type: 'BUILDING_PLACED',
      buildingId: id,
      definitionId: def.id,
      x: request.x,
      y: request.y,
      rotation,
    },
  ]

  if (def.constructionCost.length > 0) {
    const changes: Record<string, number> = {}
    for (const item of def.constructionCost) {
      changes[item.resourceId] = -item.amount
    }
    events.push({ type: 'RESOURCE_BALANCE_CHANGED', changes })
  }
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

  return { ok: true, state: nextState, building, events }
}

export function validateDemolition(
  state: VillageState,
  request: DemolitionRequest,
  catalogs: BuildingCatalogs,
): DemolitionErrorCode | null {
  const building = state.buildings[request.instanceId]
  if (!building) return 'BUILDING_NOT_FOUND'
  if (building.status === 'demolished') return 'ALREADY_DEMOLISHED'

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

  const demolished: BuildingInstance = {
    ...building,
    status: 'demolished',
  }

  const nextState: VillageState = {
    ...state,
    world: nextWorld,
    buildings: nextBuildings,
    occupancy: nextOccupancy,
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
