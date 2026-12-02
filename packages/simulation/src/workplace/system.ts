import type {
  BuildingInstance,
  BuildingInstanceId,
  ConstructionWorkStage,
  NavigationConfig,
  PathfindingResult,
  PathWaypoint,
  TilePosition,
  VillagerId,
  VillagerInstance,
  VillageState,
  WorkArea,
  WorkAreaKind,
  WorkPoint,
} from '@langta/shared'
import { tileKey } from '../buildings/footprint.ts'
import type { BuildingCatalogs } from '../buildings/validation.ts'
import { getBuildingAccessPoints } from '../navigation/access.ts'
import { findPathAStar, type PathCache } from '../navigation/astar.ts'
import {
  FALLBACK_NAVIGATION_CONFIG,
  isTileWalkable,
} from '../navigation/grid.ts'
import { tileAt } from '../world/queries.ts'

export const FARM_BUILDING_IDS = new Set([
  'rice_field',
  'vegetable_garden',
  'corn_field',
  'cane_field',
  'orchard',
])

export const ANIMAL_PEN_BUILDING_IDS = new Set([
  'chicken_coop',
  'duck_pen',
  'pig_pen',
  'cattle_shed',
])

export const AQUACULTURE_BUILDING_IDS = new Set(['fish_pond'])

export const WORKSHOP_BUILDING_IDS = new Set([
  'well',
  'communal_kitchen',
  'rice_mill',
  'brick_kiln',
  'carpentry_workshop',
  'weaving_loom',
  'smithy',
  'pottery_kiln',
  'sugar_mill',
  'fish_sauce_workshop',
])

export function isFarmBuildingDefinition(definitionId: string): boolean {
  return FARM_BUILDING_IDS.has(definitionId)
}

export function isBuildingFootprintWalkable(
  building: BuildingInstance,
): boolean {
  return (
    building.status === 'completed' &&
    FARM_BUILDING_IDS.has(building.definitionId)
  )
}

export function classifyBuildingWorkAreaKind(
  building: BuildingInstance,
): WorkAreaKind {
  if (building.status === 'under_construction') return 'construction_site'
  if (FARM_BUILDING_IDS.has(building.definitionId)) return 'farm_plot'
  if (ANIMAL_PEN_BUILDING_IDS.has(building.definitionId)) return 'animal_pen'
  if (AQUACULTURE_BUILDING_IDS.has(building.definitionId)) {
    return 'aquaculture_pond'
  }
  if (WORKSHOP_BUILDING_IDS.has(building.definitionId)) return 'workshop'
  return 'building_perimeter'
}

export function getConstructionWorkStage(
  state: VillageState,
  buildingId: BuildingInstanceId,
): ConstructionWorkStage {
  const b = state.buildings[buildingId]
  if (!b || b.status === 'completed') return 'COMPLETED'
  const site = Object.values(state.constructionSites).find(
    (s) =>
      s.buildingId === buildingId &&
      s.status !== 'COMPLETED' &&
      s.status !== 'CANCELLED' &&
      s.status !== 'DEMOLISHED',
  )
  const ratio =
    site && site.requiredWork > 0
      ? site.completedWork / site.requiredWork
      : b.constructionProgress
  if (ratio < 0.35) return 'FOUNDATION'
  if (ratio < 0.75) return 'FRAME'
  return 'FINISHING'
}

function isWaterTile(state: VillageState, tile: TilePosition): boolean {
  const t = tileAt(state.world, tile.x, tile.y)
  if (!t) return true
  return t.terrainId === 'deep_water' || t.terrainId === 'shallow_water'
}

export function getWorkplaceWorkArea(
  state: VillageState,
  buildingId: BuildingInstanceId,
  catalogs: Pick<BuildingCatalogs, 'buildings'>,
  explicitOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
): WorkArea | null {
  const building = state.buildings[buildingId]
  if (!building || building.status === 'demolished') return null

  const kind = classifyBuildingWorkAreaKind(building)
  const perimeterAccess = getBuildingAccessPoints(
    state,
    buildingId,
    catalogs,
    explicitOffsets,
  )
  const safeExitTiles = perimeterAccess
    .map((p) => p.tile)
    .filter((t) => !isWaterTile(state, t))

  const centerTarget: TilePosition = {
    x:
      building.occupiedTiles.length > 0
        ? Math.round(
            building.occupiedTiles.reduce((s, t) => s + t.x, 0) /
              building.occupiedTiles.length,
          )
        : building.x,
    y:
      building.occupiedTiles.length > 0
        ? Math.round(
            building.occupiedTiles.reduce((s, t) => s + t.y, 0) /
              building.occupiedTiles.length,
          )
        : building.y,
  }

  const workPoints: WorkPoint[] = []
  let allowInternalFootprint: boolean

  if (kind === 'farm_plot') {
    allowInternalFootprint = true
    for (const tile of building.occupiedTiles) {
      if (isWaterTile(state, tile)) continue
      workPoints.push({
        id: `wp_${buildingId}_${tile.x}_${tile.y}`,
        tile: { x: tile.x, y: tile.y },
        buildingId,
        kind,
        insideFootprint: true,
        facingTarget: centerTarget,
      })
    }
    // Fallback to perimeter if somehow no interior tile is usable.
    if (workPoints.length === 0) {
      for (const tile of safeExitTiles) {
        workPoints.push({
          id: `wp_${buildingId}_p_${tile.x}_${tile.y}`,
          tile,
          buildingId,
          kind,
          insideFootprint: false,
          facingTarget: centerTarget,
        })
      }
    }
  } else if (kind === 'construction_site') {
    const stage = getConstructionWorkStage(state, buildingId)
    allowInternalFootprint = stage === 'FOUNDATION' || stage === 'FRAME'
    // During foundation/frame, allow standing on interior tiles that are adjacent to a walkable access point
    // so builders visibly work inside the site, plus perimeter points.
    if (allowInternalFootprint) {
      for (const tile of building.occupiedTiles) {
        if (isWaterTile(state, tile)) continue
        const touchesExit = safeExitTiles.some(
          (exit) => Math.abs(exit.x - tile.x) + Math.abs(exit.y - tile.y) <= 1,
        )
        if (stage === 'FOUNDATION' || touchesExit) {
          workPoints.push({
            id: `wp_${buildingId}_c_${tile.x}_${tile.y}`,
            tile: { x: tile.x, y: tile.y },
            buildingId,
            kind,
            insideFootprint: true,
            facingTarget: centerTarget,
            stage,
          })
        }
      }
    }
    for (const tile of safeExitTiles) {
      workPoints.push({
        id: `wp_${buildingId}_p_${tile.x}_${tile.y}`,
        tile,
        buildingId,
        kind,
        insideFootprint: false,
        facingTarget: centerTarget,
        stage,
      })
    }
  } else if (kind === 'aquaculture_pond') {
    // Strictly bank/pier walkable dry-land tiles; NEVER inside water!
    allowInternalFootprint = false
    for (const tile of safeExitTiles) {
      workPoints.push({
        id: `wp_${buildingId}_bank_${tile.x}_${tile.y}`,
        tile,
        buildingId,
        kind,
        insideFootprint: false,
        facingTarget: centerTarget,
      })
    }
  } else {
    // animal_pen, workshop, building_perimeter -> explicit entrance + perimeter points (never inside solid house walls).
    allowInternalFootprint = false
    for (const ap of perimeterAccess) {
      if (isWaterTile(state, ap.tile)) continue
      workPoints.push({
        id: `wp_${buildingId}_${ap.source}_${ap.tile.x}_${ap.tile.y}`,
        tile: ap.tile,
        buildingId,
        kind,
        insideFootprint: false,
        facingTarget: centerTarget,
      })
    }
  }

  return {
    buildingId,
    kind,
    accessPoints: safeExitTiles,
    workPoints,
    safeExitTiles,
    allowInternalFootprint,
  }
}

export function resolveBestWorkPoint(
  state: VillageState,
  villagerId: VillagerId,
  start: TilePosition,
  buildingId: BuildingInstanceId,
  catalogs: Pick<BuildingCatalogs, 'buildings'>,
  navConfig: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
  explicitOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
  cache?: PathCache,
): { workPoint: WorkPoint | null; pathResult: PathfindingResult } {
  const area = getWorkplaceWorkArea(
    state,
    buildingId,
    catalogs,
    explicitOffsets,
  )
  if (!area || area.workPoints.length === 0) {
    return {
      workPoint: null,
      pathResult: {
        status: 'TARGET_BLOCKED',
        requestedStart: { ...start },
        requestedTarget: { ...start },
        actualTarget: null,
        waypoints: [],
        totalCost: 0,
        pathLength: 0,
        visitedNodes: 0,
        navigationRevision: state.navigation.revision,
        failureReason: 'Không có vị trí làm việc hợp lệ tại nơi làm việc này.',
      },
    }
  }

  // Collect tiles currently reserved by OTHER villagers.
  const reservedKeys = new Set<string>()
  for (const res of Object.values(state.workReservations)) {
    if (res.villagerId !== villagerId && res.accessTile) {
      reservedKeys.add(tileKey(res.accessTile.x, res.accessTile.y))
    }
  }

  // Prefer unreserved work points first, fallback to all work points if every tile is busy.
  const unreserved = area.workPoints.filter(
    (wp) => !reservedKeys.has(tileKey(wp.tile.x, wp.tile.y)),
  )
  const candidates = unreserved.length > 0 ? unreserved : area.workPoints

  let bestWp: WorkPoint | null = null
  let bestResult: PathfindingResult | null = null

  for (const wp of candidates) {
    if (start.x === wp.tile.x && start.y === wp.tile.y) {
      return {
        workPoint: wp,
        pathResult: {
          status: 'ALREADY_AT_TARGET',
          requestedStart: { ...start },
          requestedTarget: { ...wp.tile },
          actualTarget: { ...wp.tile },
          waypoints: [],
          totalCost: 0,
          pathLength: 0,
          visitedNodes: 0,
          navigationRevision: state.navigation.revision,
          failureReason: null,
        },
      }
    }

    if (isTileWalkable(state.navigation, wp.tile.x, wp.tile.y)) {
      const res = findPathAStar(
        state.navigation,
        { start, target: wp.tile },
        navConfig,
        cache,
      )
      if (res.status !== 'SUCCESS' && res.status !== 'ALREADY_AT_TARGET') {
        continue
      }
      if (!bestResult || res.totalCost < bestResult.totalCost) {
        bestWp = wp
        bestResult = res
      }
      continue
    }

    // Internal non-walkable WorkPoint (e.g. active construction site foundation):
    // Route current -> nearest adjacent AccessPoint -> internal WorkPoint.
    if (wp.insideFootprint && area.accessPoints.length > 0) {
      const adjAccess = area.accessPoints
        .slice()
        .sort(
          (a, b) =>
            Math.abs(a.x - wp.tile.x) +
            Math.abs(a.y - wp.tile.y) -
            (Math.abs(b.x - wp.tile.x) + Math.abs(b.y - wp.tile.y)),
        )[0]
      if (!adjAccess) continue
      const res = findPathAStar(
        state.navigation,
        { start, target: adjAccess },
        navConfig,
        cache,
      )
      if (res.status !== 'SUCCESS' && res.status !== 'ALREADY_AT_TARGET') {
        continue
      }
      const interiorStep: PathWaypoint = {
        x: wp.tile.x,
        y: wp.tile.y,
        cost: 1.2,
      }
      const waypoints: PathWaypoint[] =
        res.status === 'ALREADY_AT_TARGET'
          ? [interiorStep]
          : [...res.waypoints, interiorStep]
      const combined: PathfindingResult = {
        ...res,
        status: 'SUCCESS',
        requestedTarget: { ...wp.tile },
        actualTarget: { ...wp.tile },
        waypoints,
        totalCost: res.totalCost + 1.2,
        pathLength: waypoints.length,
      }
      if (!bestResult || combined.totalCost < bestResult.totalCost) {
        bestWp = wp
        bestResult = combined
      }
    }
  }

  if (bestWp && bestResult) {
    return { workPoint: bestWp, pathResult: bestResult }
  }

  return {
    workPoint: null,
    pathResult: {
      status: 'UNREACHABLE',
      requestedStart: { ...start },
      requestedTarget: candidates[0].tile,
      actualTarget: null,
      waypoints: [],
      totalCost: 0,
      pathLength: 0,
      visitedNodes: 0,
      navigationRevision: state.navigation.revision,
      failureReason: 'Không có đường đi tới vị trí làm việc.',
    },
  }
}

export function isVillagerAtWorkplaceWorkPoint(
  state: VillageState,
  villager: VillagerInstance,
  buildingId: BuildingInstanceId,
  reservedTile: TilePosition | null | undefined,
  catalogs: Pick<BuildingCatalogs, 'buildings'>,
  explicitOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
): boolean {
  if (
    reservedTile &&
    villager.position.x === reservedTile.x &&
    villager.position.y === reservedTile.y
  ) {
    return true
  }
  const area = getWorkplaceWorkArea(
    state,
    buildingId,
    catalogs,
    explicitOffsets,
  )
  if (!area) return false
  return area.workPoints.some(
    (wp) =>
      wp.tile.x === villager.position.x && wp.tile.y === villager.position.y,
  )
}

export function evictVillagersFromSolidBuilding(
  state: VillageState,
  buildingId: BuildingInstanceId,
  catalogs: Pick<BuildingCatalogs, 'buildings'>,
  explicitOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
): VillageState {
  const building = state.buildings[buildingId]
  if (!building || isBuildingFootprintWalkable(building)) return state

  const occupiedKeys = new Set(
    building.occupiedTiles.map((t) => tileKey(t.x, t.y)),
  )
  const exitPoints = getBuildingAccessPoints(
    state,
    buildingId,
    catalogs,
    explicitOffsets,
  )
    .map((p) => p.tile)
    .filter((t) => !isWaterTile(state, t))

  if (exitPoints.length === 0) return state

  let nextVillagers = state.villagers
  let changed = false

  for (const v of Object.values(state.villagers)) {
    if (!occupiedKeys.has(tileKey(v.position.x, v.position.y))) continue
    // Pick nearest walkable safe exit tile outside the completed building.
    const bestExit = exitPoints
      .slice()
      .sort(
        (a, b) =>
          Math.abs(a.x - v.position.x) +
          Math.abs(a.y - v.position.y) -
          (Math.abs(b.x - v.position.x) + Math.abs(b.y - v.position.y)),
      )[0]
    if (!bestExit) continue
    if (!changed) {
      nextVillagers = { ...state.villagers }
      changed = true
    }
    nextVillagers[v.id] = {
      ...v,
      position: { x: bestExit.x, y: bestExit.y },
      movement: {
        ...v.movement,
        logicalPosition: { x: bestExit.x, y: bestExit.y },
        currentTile: { x: bestExit.x, y: bestExit.y },
      },
    }
  }

  return changed ? { ...state, villagers: nextVillagers } : state
}
