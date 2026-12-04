import type {
  BuildingDefinition,
  GameCatalogs,
  PlacementError,
  PlacementRequest,
  VillageState,
} from '@langta/shared'
import { tileAt } from '../world/queries.ts'
import { isLandUnlocked } from '../world/expansion.ts'
import { getOccupiedTiles, isValidRotation, tileKey } from './footprint.ts'
import { getMissingResources } from './resources.ts'

export type BuildingCatalogs = Pick<
  GameCatalogs,
  'buildings' | 'terrain' | 'resources'
>

function canBuildOnDeposit(def: BuildingDefinition): boolean {
  return def.category === 'extraction' || def.id === 'fish_pond'
}

export function validateBuildingPlacement(
  state: VillageState,
  request: PlacementRequest,
  catalogs: BuildingCatalogs,
): PlacementError[] {
  const errors: PlacementError[] = []
  const def = catalogs.buildings.find((b) => b.id === request.definitionId)
  if (!def) {
    return [{ code: 'UNKNOWN_BUILDING', detail: request.definitionId }]
  }

  if (def.tier !== 'mvp' && state.villageLevel <= 5) {
    errors.push({ code: 'UNSUPPORTED_BUILDING', detail: def.id })
  }

  if (def.unlock.villageLevel > state.villageLevel) {
    errors.push({
      code: 'BUILDING_LOCKED',
      required: def.unlock.villageLevel,
      available: state.villageLevel,
    })
  }

  for (const techId of def.unlock.technologyIds) {
    if (!state.unlockedTechnologies.includes(techId)) {
      errors.push({ code: 'TECHNOLOGY_REQUIRED', detail: techId })
    }
  }

  const missing = getMissingResources(state.resources, def.constructionCost)
  for (const item of missing) {
    errors.push({
      code: 'INSUFFICIENT_RESOURCES',
      resourceId: item.resourceId,
      required: item.required,
      available: item.available,
    })
  }

  const rotation = request.rotation ?? 0
  if (
    !Number.isInteger(request.x) ||
    !Number.isInteger(request.y) ||
    !isValidRotation(rotation)
  ) {
    errors.push({
      code: 'OUT_OF_BOUNDS',
      tile: { x: request.x, y: request.y },
    })
    return errors
  }

  const tiles = getOccupiedTiles(
    { x: request.x, y: request.y },
    def.footprint,
    rotation,
  )
  const seenCodes = new Set<string>()
  const pushSpatial = (error: PlacementError) => {
    const key = error.code
    if (seenCodes.has(key)) return
    seenCodes.add(key)
    errors.push(error)
  }

  for (const pos of tiles) {
    const worldTile = tileAt(state.world, pos.x, pos.y)
    if (!worldTile || !isLandUnlocked(state.world, pos.x, pos.y)) {
      pushSpatial({ code: 'OUT_OF_BOUNDS', tile: pos })
      continue
    }
    if (state.occupancy[tileKey(pos.x, pos.y)] || worldTile.buildingId) {
      pushSpatial({ code: 'OCCUPIED_TILE', tile: pos })
    }
    const blockingVillager = Object.values(state.villagers).find(
      (v) => v.position.x === pos.x && v.position.y === pos.y,
    )
    if (blockingVillager) {
      pushSpatial({
        code: 'BLOCKED_BY_VILLAGER',
        tile: pos,
        detail: blockingVillager.id,
      })
    }
    if (!def.allowedTerrain.includes(worldTile.terrainId)) {
      pushSpatial({
        code: 'INVALID_TERRAIN',
        tile: pos,
        detail: worldTile.terrainId,
      })
    }
    if (
      worldTile.naturalObjectId &&
      state.world.objects[worldTile.naturalObjectId]?.blocking
    ) {
      pushSpatial({
        code: 'BLOCKED_BY_NATURAL_OBJECT',
        tile: pos,
        detail: state.world.objects[worldTile.naturalObjectId]?.definitionId,
      })
    }
    if (worldTile.depositId && !canBuildOnDeposit(def)) {
      pushSpatial({
        code: 'PROTECTED_RESOURCE',
        tile: pos,
        detail: state.world.deposits[worldTile.depositId]?.resourceId,
      })
    }
  }

  return errors
}
