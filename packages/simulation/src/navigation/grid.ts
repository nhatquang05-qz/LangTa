import type {
  BuildingInstance,
  BuildingOccupancy,
  ConstructionSite,
  NavigationCell,
  NavigationConfig,
  NavigationGrid,
  PathWaypoint,
  TerrainDefinition,
  TilePosition,
  WorldState,
} from '@langta/shared'
import { tileKey } from '../buildings/footprint.ts'
import { isLandUnlocked } from '../world/expansion.ts'
import { isBuildingFootprintWalkable } from '../workplace/system.ts'

export const FALLBACK_NAVIGATION_CONFIG: NavigationConfig = Object.freeze({
  allowDiagonal: false,
  preventCornerCutting: true,
  maxSearchNodes: 4096,
  baseMovementSpeed: 0.5,
  minMovementSpeed: 0.08,
  maxMovementSpeed: 2.5,
  repathCooldownTicks: 2,
  maxRepathAttempts: 4,
  maxBlockedTicksBeforeFail: 12,
  maxPathRequestsPerTick: 24,
  enablePathCache: true,
  maxPathCacheEntries: 256,
  roadSpeedMultiplier: 1,
})

function buildSiteByBuildingMap(
  sites: Record<string, ConstructionSite>,
): Map<string, ConstructionSite> {
  const map = new Map<string, ConstructionSite>()
  for (const site of Object.values(sites)) {
    if (
      site.status !== 'COMPLETED' &&
      site.status !== 'CANCELLED' &&
      site.status !== 'DEMOLISHED'
    ) {
      map.set(site.buildingId, site)
    }
  }
  return map
}

function computeCell(
  x: number,
  y: number,
  world: WorldState,
  buildings: Record<string, BuildingInstance>,
  siteByBuilding: Map<string, ConstructionSite>,
  occupancy: BuildingOccupancy,
  terrainById: Map<string, TerrainDefinition>,
): NavigationCell {
  const index = y * world.width + x
  const tile = world.tiles[index]
  const terrain = tile ? terrainById.get(tile.terrainId) : undefined
  const terrainWalkable = terrain?.walkable ?? false
  const movementCost =
    terrain && Number.isFinite(terrain.movementCost) && terrain.movementCost > 0
      ? terrain.movementCost
      : 1

  const naturalObj = tile?.naturalObjectId
    ? world.objects[tile.naturalObjectId]
    : undefined
  const naturalObjectBlocking = Boolean(naturalObj?.blocking)
  const depositBlocking = false

  const occupiedBuildingId =
    occupancy[tileKey(x, y)] ?? tile?.buildingId ?? null
  const activeBuilding = occupiedBuildingId
    ? buildings[occupiedBuildingId]
    : undefined
  const buildingId =
    activeBuilding && activeBuilding.status !== 'demolished'
      ? activeBuilding.id
      : null
  const activeSite = buildingId ? siteByBuilding.get(buildingId) : undefined
  const constructionSiteId = activeSite ? activeSite.id : null

  const buildingBlocks =
    buildingId !== null &&
    (!activeBuilding || !isBuildingFootprintWalkable(activeBuilding))
  const staticObstacle =
    !isLandUnlocked(world, x, y) ||
    !terrainWalkable ||
    naturalObjectBlocking ||
    depositBlocking ||
    buildingBlocks ||
    constructionSiteId !== null

  const effectiveCost =
    activeBuilding && isBuildingFootprintWalkable(activeBuilding)
      ? Math.max(movementCost, 1.35)
      : movementCost

  return {
    x,
    y,
    walkable: !staticObstacle,
    movementCost: effectiveCost,
    staticObstacle,
    buildingId,
    constructionSiteId,
    naturalObjectBlocking,
    depositBlocking,
  }
}

export function buildNavigationGrid(
  world: WorldState,
  buildings: Record<string, BuildingInstance>,
  constructionSites: Record<string, ConstructionSite>,
  occupancy: BuildingOccupancy,
  terrainCatalog: readonly TerrainDefinition[],
  revision = 1,
): NavigationGrid {
  const terrainById = new Map(terrainCatalog.map((t) => [t.id, t]))
  const siteByBuilding = buildSiteByBuildingMap(constructionSites)
  const cells: NavigationCell[] = new Array<NavigationCell>(
    world.width * world.height,
  )
  let minMovementCost = Number.POSITIVE_INFINITY

  for (let y = 0; y < world.height; y++) {
    for (let x = 0; x < world.width; x++) {
      const cell = computeCell(
        x,
        y,
        world,
        buildings,
        siteByBuilding,
        occupancy,
        terrainById,
      )
      cells[y * world.width + x] = cell
      if (cell.walkable && cell.movementCost < minMovementCost) {
        minMovementCost = cell.movementCost
      }
    }
  }

  return {
    width: world.width,
    height: world.height,
    revision,
    minMovementCost: Number.isFinite(minMovementCost) ? minMovementCost : 1,
    cells,
  }
}

export function updateNavigationRegion(
  grid: NavigationGrid,
  affectedTiles: readonly TilePosition[],
  world: WorldState,
  buildings: Record<string, BuildingInstance>,
  constructionSites: Record<string, ConstructionSite>,
  occupancy: BuildingOccupancy,
  terrainCatalog: readonly TerrainDefinition[],
): NavigationGrid {
  if (affectedTiles.length === 0) return grid
  const terrainById = new Map(terrainCatalog.map((t) => [t.id, t]))
  const siteByBuilding = buildSiteByBuildingMap(constructionSites)
  const nextCells = grid.cells.slice()
  let minMovementCost = grid.minMovementCost

  for (const pos of affectedTiles) {
    if (pos.x < 0 || pos.y < 0 || pos.x >= grid.width || pos.y >= grid.height) {
      continue
    }
    const cell = computeCell(
      pos.x,
      pos.y,
      world,
      buildings,
      siteByBuilding,
      occupancy,
      terrainById,
    )
    nextCells[pos.y * grid.width + pos.x] = cell
    if (cell.walkable && cell.movementCost < minMovementCost) {
      minMovementCost = cell.movementCost
    }
  }

  return {
    width: grid.width,
    height: grid.height,
    revision: grid.revision + 1,
    minMovementCost: Number.isFinite(minMovementCost) ? minMovementCost : 1,
    cells: nextCells,
  }
}

export function getNavigationCell(
  grid: NavigationGrid,
  x: number,
  y: number,
): NavigationCell | undefined {
  if (
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    x < 0 ||
    y < 0 ||
    x >= grid.width ||
    y >= grid.height
  ) {
    return undefined
  }
  return grid.cells[y * grid.width + x]
}

export function isTileWalkable(
  grid: NavigationGrid,
  x: number,
  y: number,
): boolean {
  return getNavigationCell(grid, x, y)?.walkable ?? false
}

export function getTileMovementCost(
  grid: NavigationGrid,
  x: number,
  y: number,
): number {
  const cell = getNavigationCell(grid, x, y)
  return cell ? cell.movementCost : Number.POSITIVE_INFINITY
}

export function isPathValidOnGrid(
  grid: NavigationGrid,
  path: readonly PathWaypoint[],
  fromIndex = 0,
): boolean {
  for (let i = Math.max(0, fromIndex); i < path.length; i++) {
    const wp = path[i]
    if (!isTileWalkable(grid, wp.x, wp.y)) return false
  }
  return true
}
