import type {
  BuildingDefinition,
  BuildingId,
  BuildingInstance,
  BuildingInstanceId,
  TilePosition,
  VillageState,
} from '@langta/shared'
import { tileKey } from './footprint.ts'

export function getBuildingById(
  state: VillageState,
  instanceId: BuildingInstanceId,
): BuildingInstance | undefined {
  return state.buildings[instanceId]
}

export function getAllBuildings(state: VillageState): BuildingInstance[] {
  return Object.values(state.buildings)
}

export function getBuildingCount(state: VillageState): number {
  return Object.keys(state.buildings).length
}

export function getBuildingsByDefinition(
  state: VillageState,
  definitionId: BuildingId,
): BuildingInstance[] {
  return getAllBuildings(state).filter((b) => b.definitionId === definitionId)
}

export function getBuildingsByCategory(
  state: VillageState,
  category: string,
  buildingDefs: readonly BuildingDefinition[],
): BuildingInstance[] {
  const categoryById = new Map(buildingDefs.map((d) => [d.id, d.category]))
  return getAllBuildings(state).filter(
    (b) => categoryById.get(b.definitionId) === category,
  )
}

export function getBuildingAtTile(
  state: VillageState,
  x: number,
  y: number,
): BuildingInstance | undefined {
  const id = state.occupancy[tileKey(x, y)]
  return id ? state.buildings[id] : undefined
}

export function getOccupiedTilesList(state: VillageState): TilePosition[] {
  const result: TilePosition[] = []
  for (const building of getAllBuildings(state)) {
    for (const tile of building.occupiedTiles) result.push(tile)
  }
  return result
}

export function getTotalHousingCapacity(
  state: VillageState,
  buildingDefs: readonly BuildingDefinition[],
): number {
  const defs = new Map(buildingDefs.map((d) => [d.id, d]))
  let total = 0
  for (const building of getAllBuildings(state)) {
    if (building.status !== 'completed') continue
    total += defs.get(building.definitionId)?.housingCapacity ?? 0
  }
  return total
}

export function getTotalStorageCapacity(
  state: VillageState,
  buildingDefs: readonly BuildingDefinition[],
): number {
  const defs = new Map(buildingDefs.map((d) => [d.id, d]))
  let total = 0
  for (const building of getAllBuildings(state)) {
    if (building.status !== 'completed') continue
    total += defs.get(building.definitionId)?.storageCapacity ?? 0
  }
  return total
}
