import type {
  BuildingAccessPoint,
  BuildingFootprint,
  BuildingInstance,
  BuildingInstanceId,
  BuildingRotation,
  NavigationConfig,
  PathfindingResult,
  TilePosition,
  VillageState,
} from '@langta/shared'
import type { BuildingCatalogs } from '../buildings/validation.ts'
import { tileKey } from '../buildings/footprint.ts'
import { findPathAStar, type PathCache } from './astar.ts'
import { FALLBACK_NAVIGATION_CONFIG, isTileWalkable } from './grid.ts'

const ADJACENT_OFFSETS: readonly TilePosition[] = [
  { x: 0, y: 1 },
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: -1 },
]

export function rotateAccessOffset(
  offset: TilePosition,
  footprint: BuildingFootprint,
  rotation: BuildingRotation,
): TilePosition {
  const { width: w, height: h } = footprint
  switch (rotation) {
    case 0:
      return { x: offset.x, y: offset.y }
    case 90:
      return { x: h - 1 - offset.y, y: offset.x }
    case 180:
      return { x: w - 1 - offset.x, y: h - 1 - offset.y }
    case 270:
      return { x: offset.y, y: w - 1 - offset.x }
  }
}

export function getBuildingAccessPoints(
  state: VillageState,
  buildingId: BuildingInstanceId,
  catalogs: Pick<BuildingCatalogs, 'buildings'>,
  explicitOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
): BuildingAccessPoint[] {
  const building: BuildingInstance | undefined = state.buildings[buildingId]
  if (!building || building.status === 'demolished') return []
  const def = catalogs.buildings.find((b) => b.id === building.definitionId)
  if (!def) return []

  const occupiedKeys = new Set(
    building.occupiedTiles.map((t) => tileKey(t.x, t.y)),
  )
  const seen = new Set<string>()
  const points: BuildingAccessPoint[] = []

  const addCandidate = (
    tile: TilePosition,
    source: BuildingAccessPoint['source'],
  ) => {
    const key = tileKey(tile.x, tile.y)
    if (seen.has(key) || occupiedKeys.has(key)) return
    if (!isTileWalkable(state.navigation, tile.x, tile.y)) return
    seen.add(key)
    points.push({ tile, buildingId, source })
  }

  const isConstruction = building.status === 'under_construction'
  const explicit = explicitOffsets?.[building.definitionId]
  if (explicit && explicit.length > 0 && !isConstruction) {
    for (const off of explicit) {
      const rotated = rotateAccessOffset(off, def.footprint, building.rotation)
      addCandidate(
        { x: building.x + rotated.x, y: building.y + rotated.y },
        'explicit',
      )
    }
  }

  // Always include perimeter tiles as fallback (or primary for construction sites / buildings without explicit entrances).
  const source: BuildingAccessPoint['source'] = isConstruction
    ? 'construction'
    : 'perimeter'
  for (const occ of building.occupiedTiles) {
    for (const delta of ADJACENT_OFFSETS) {
      addCandidate({ x: occ.x + delta.x, y: occ.y + delta.y }, source)
    }
  }

  return points
}

export function resolveBestBuildingAccessPoint(
  state: VillageState,
  start: TilePosition,
  buildingId: BuildingInstanceId,
  catalogs: Pick<BuildingCatalogs, 'buildings'>,
  config: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
  explicitOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
  cache?: PathCache,
): { accessPoint: BuildingAccessPoint | null; pathResult: PathfindingResult } {
  const candidates = getBuildingAccessPoints(
    state,
    buildingId,
    catalogs,
    explicitOffsets,
  )
  const building = state.buildings[buildingId]
  const fallbackTarget = building
    ? { x: building.x, y: building.y }
    : { x: start.x, y: start.y }

  if (candidates.length === 0) {
    return {
      accessPoint: null,
      pathResult: {
        status: 'TARGET_BLOCKED',
        requestedStart: { ...start },
        requestedTarget: fallbackTarget,
        actualTarget: null,
        waypoints: [],
        totalCost: 0,
        pathLength: 0,
        visitedNodes: 0,
        navigationRevision: state.navigation.revision,
        failureReason: 'No valid walkable access points around building.',
      },
    }
  }

  // Evaluate candidates and pick the lowest traversal cost (prefer explicit on ties).
  let bestPoint: BuildingAccessPoint | null = null
  let bestResult: PathfindingResult | null = null

  for (const candidate of candidates) {
    const res = findPathAStar(
      state.navigation,
      { start, target: candidate.tile },
      config,
      cache,
    )
    if (res.status === 'ALREADY_AT_TARGET') {
      return { accessPoint: candidate, pathResult: res }
    }
    if (res.status !== 'SUCCESS') continue

    if (
      !bestResult ||
      res.totalCost < bestResult.totalCost ||
      (res.totalCost === bestResult.totalCost &&
        candidate.source === 'explicit' &&
        bestPoint?.source !== 'explicit')
    ) {
      bestPoint = candidate
      bestResult = res
    }
  }

  if (bestPoint && bestResult) {
    return { accessPoint: bestPoint, pathResult: bestResult }
  }

  return {
    accessPoint: null,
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
      failureReason: 'No reachable access point around building.',
    },
  }
}

export function getNaturalObjectAccessPoints(
  state: VillageState,
  objectId: string,
): TilePosition[] {
  const obj = state.world.objects[objectId]
  if (!obj) return []
  if (isTileWalkable(state.navigation, obj.x, obj.y)) {
    return [{ x: obj.x, y: obj.y }]
  }
  const points: TilePosition[] = []
  for (const delta of ADJACENT_OFFSETS) {
    const nx = obj.x + delta.x
    const ny = obj.y + delta.y
    if (isTileWalkable(state.navigation, nx, ny)) {
      points.push({ x: nx, y: ny })
    }
  }
  return points
}

export function resolveBestNaturalObjectAccessPoint(
  state: VillageState,
  start: TilePosition,
  objectId: string,
  config: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
  cache?: PathCache,
): { targetTile: TilePosition | null; pathResult: PathfindingResult } {
  const obj = state.world.objects[objectId]
  if (!obj) {
    return {
      targetTile: null,
      pathResult: {
        status: 'INVALID_TARGET',
        requestedStart: { ...start },
        requestedTarget: { ...start },
        actualTarget: null,
        waypoints: [],
        totalCost: 0,
        pathLength: 0,
        visitedNodes: 0,
        navigationRevision: state.navigation.revision,
        failureReason: 'Natural object not found.',
      },
    }
  }

  const candidates = getNaturalObjectAccessPoints(state, objectId)
  if (candidates.length === 0) {
    return {
      targetTile: null,
      pathResult: {
        status: 'TARGET_BLOCKED',
        requestedStart: { ...start },
        requestedTarget: { x: obj.x, y: obj.y },
        actualTarget: null,
        waypoints: [],
        totalCost: 0,
        pathLength: 0,
        visitedNodes: 0,
        navigationRevision: state.navigation.revision,
        failureReason: 'No walkable access tile adjacent to natural object.',
      },
    }
  }

  let bestTile: TilePosition | null = null
  let bestResult: PathfindingResult | null = null

  for (const tile of candidates) {
    const res = findPathAStar(
      state.navigation,
      { start, target: tile },
      config,
      cache,
    )
    if (res.status === 'ALREADY_AT_TARGET') {
      return { targetTile: tile, pathResult: res }
    }
    if (res.status !== 'SUCCESS') continue
    if (!bestResult || res.totalCost < bestResult.totalCost) {
      bestTile = tile
      bestResult = res
    }
  }

  if (bestTile && bestResult) {
    return { targetTile: bestTile, pathResult: bestResult }
  }

  return {
    targetTile: null,
    pathResult: {
      status: 'UNREACHABLE',
      requestedStart: { ...start },
      requestedTarget: { x: obj.x, y: obj.y },
      actualTarget: null,
      waypoints: [],
      totalCost: 0,
      pathLength: 0,
      visitedNodes: 0,
      navigationRevision: state.navigation.revision,
      failureReason: 'Natural object is unreachable.',
    },
  }
}
