import type {
  WorldState,
  WorldBounds,
  TilePosition,
  WorldInputs,
  WorldStatistics,
} from '@langta/shared'
export function tileAt(w: WorldState, x: number, y: number) {
  if (
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    x < 0 ||
    y < 0 ||
    x >= w.width ||
    y >= w.height
  )
    return undefined
  return w.tiles[y * w.width + x]
}
export const inside = (b: WorldBounds, p: TilePosition) =>
  p.x >= b.x && p.y >= b.y && p.x < b.x + b.width && p.y < b.y + b.height
export const directions = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
] as const
export function terrainIndex(input: WorldInputs) {
  return new Map(input.catalogs.terrain.map((t) => [t.id, t]))
}
export function worldStats(w: WorldState, input: WorldInputs): WorldStatistics {
  const defs = terrainIndex(input)
  const stats = {
    tiles: w.tiles.length,
    water: 0,
    forest: 0,
    farmable: 0,
    buildable: 0,
    objects: Object.keys(w.objects).length,
    deposits: Object.keys(w.deposits).length,
  }
  for (const t of w.tiles) {
    const def = defs.get(t.terrainId)
    if (def?.category === 'water') stats.water++
    if (t.terrainId === 'forest') stats.forest++
    if (!t.naturalObjectId && !t.depositId && !t.buildingId) {
      if (def?.farmable) stats.farmable++
      if (def?.buildable && def.category !== 'water') stats.buildable++
    }
  }
  return stats
}
// A blocking source is accessible from an adjacent walkable tile.
export function reachableResources(w: WorldState, input: WorldInputs) {
  const defs = terrainIndex(input),
    objects = new Map(input.config.objects.map((o) => [o.id, o]))
  const start = tileAt(w, w.spawn.x, w.spawn.y)
  const found = new Set<string>()
  const accessible = (t: NonNullable<typeof start>) =>
    defs.get(t.terrainId)?.walkable &&
    !t.buildingId &&
    !(t.naturalObjectId && w.objects[t.naturalObjectId]?.blocking)
  if (!start || !accessible(start)) return found
  const queue = [{ tile: start, distance: 0 }],
    seen = new Set([start])
  for (let i = 0; i < queue.length; i++) {
    const { tile, distance } = queue[i]
    for (const [dx, dy] of directions) {
      const next = tileAt(w, tile.x + dx, tile.y + dy)
      if (!next || distance + 1 > input.config.resourceDistance) continue
      const deposit = next.depositId && w.deposits[next.depositId]
      if (deposit && deposit.remaining > 0) found.add(deposit.resourceId)
      const obj = next.naturalObjectId && w.objects[next.naturalObjectId]
      const resource = obj && objects.get(obj.definitionId)?.resourceId
      if (resource && obj && obj.remaining > 0) found.add(resource)
      if (!seen.has(next) && accessible(next)) {
        seen.add(next)
        queue.push({ tile: next, distance: distance + 1 })
      }
    }
  }
  return found
}
