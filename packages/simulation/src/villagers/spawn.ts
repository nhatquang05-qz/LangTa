import type {
  BuildingInstance,
  BuildingOccupancy,
  GameCatalogs,
  TilePosition,
  WorldState,
} from '@langta/shared'
import { tileKey } from '../buildings/footprint.ts'
import { directions, tileAt } from '../world/queries.ts'

export function isValidVillagerSpawnTile(
  world: WorldState,
  occupancy: BuildingOccupancy,
  pos: TilePosition,
  terrainById: Map<string, { walkable: boolean }>,
): boolean {
  const tile = tileAt(world, pos.x, pos.y)
  if (!tile) return false
  if (tile.waterBody) return false
  if (!terrainById.get(tile.terrainId)?.walkable) return false
  if (occupancy[tileKey(pos.x, pos.y)] || tile.buildingId) return false
  if (tile.naturalObjectId && world.objects[tile.naturalObjectId]?.blocking) {
    return false
  }
  return true
}

export function findValidVillagerSpawnPositions(
  world: WorldState,
  buildings: Record<string, BuildingInstance>,
  occupancy: BuildingOccupancy,
  count: number,
  catalogs: Pick<GameCatalogs, 'terrain'>,
): { ok: true; positions: TilePosition[] } | { ok: false; error: string } {
  if (count <= 0) return { ok: true, positions: [] }
  const terrainById = new Map(catalogs.terrain.map((t) => [t.id, t]))
  const chosen: TilePosition[] = []
  const used = new Set<string>()

  const tryAdd = (pos: TilePosition) => {
    const key = tileKey(pos.x, pos.y)
    if (used.has(key)) return false
    if (!isValidVillagerSpawnTile(world, occupancy, pos, terrainById)) {
      return false
    }
    used.add(key)
    chosen.push({ x: pos.x, y: pos.y })
    return true
  }

  // 1. Prefer starting area villager markers from world generation.
  for (const pos of world.spawn.villagers) {
    if (chosen.length >= count) break
    tryAdd(pos)
  }

  if (chosen.length >= count) {
    return { ok: true, positions: chosen }
  }

  // 2. Bounded BFS starting from spawn area and completed homes to find nearest valid walkable tiles.
  const queue: TilePosition[] = []
  const visited = new Set<string>()
  const enqueue = (pos: TilePosition) => {
    const key = tileKey(pos.x, pos.y)
    if (visited.has(key) || !tileAt(world, pos.x, pos.y)) return
    visited.add(key)
    queue.push(pos)
  }

  for (const pos of chosen) enqueue(pos)
  for (const b of Object.values(buildings)) {
    for (const t of b.occupiedTiles) enqueue(t)
  }
  enqueue({ x: world.spawn.x, y: world.spawn.y })

  for (let i = 0; i < queue.length && chosen.length < count; i++) {
    const cur = queue[i]
    tryAdd(cur)
    if (chosen.length >= count) break
    for (const [dx, dy] of directions) {
      enqueue({ x: cur.x + dx, y: cur.y + dy })
    }
  }

  if (chosen.length < count) {
    return {
      ok: false,
      error: `Insufficient valid spawn positions: needed ${count}, found ${chosen.length}`,
    }
  }
  return { ok: true, positions: chosen }
}
