import type {
  WorldState,
  WorldInputs,
  WorldTile,
  NaturalObjectDefinition,
  SpawnArea,
  WorldBounds,
} from '@langta/shared'
import type { Random } from './random.ts'
import { inside, reachableResources, tileAt } from './queries.ts'
export function putObject(
  w: WorldState,
  t: WorldTile,
  d: NaturalObjectDefinition,
) {
  const id = 'object_' + t.x + '_' + t.y
  w.objects[id] = {
    id,
    definitionId: d.id,
    x: t.x,
    y: t.y,
    assetKey: d.assetKey,
    blocking: d.blocking,
    remaining: d.amount,
  }
  t.naturalObjectId = id
}
export function populateObjects(
  w: WorldState,
  { config: c }: WorldInputs,
  random: Random,
) {
  const defs = new Map(c.objects.map((d) => [d.id, d]))
  for (const t of w.tiles) {
    const roll = random()
    let id: string | undefined
    if (t.terrainId === 'forest' && roll < c.objectDensity)
      id = random() < 0.23 ? 'bamboo_clump' : 'timber_tree'
    if (t.terrainId === 'grass' && roll < c.objectDensity * 0.15)
      id = random() < 0.3 ? 'pebble' : 'grass_tuft'
    if (t.terrainId === 'dirt' && roll < c.objectDensity * 0.15) id = 'boulder'
    if (id) putObject(w, t, defs.get(id)!)
  }
}
export function populateDeposits(w: WorldState, input: WorldInputs) {
  const defs = new Map(input.catalogs.terrain.map((d) => [d.id, d]))
  for (const t of w.tiles) {
    const def = defs.get(t.terrainId)!
    if (t.naturalObjectId || t.terrainId === 'forest' || !def.deposits.length)
      continue
    const id = 'deposit_' + t.x + '_' + t.y
    w.deposits[id] = {
      id,
      x: t.x,
      y: t.y,
      resourceId: def.deposits[0],
      remaining: input.config.depositAmount,
    }
    t.depositId = id
  }
}
function planMarkers(spawn: SpawnArea, { scenario, catalogs }: WorldInputs) {
  let x = spawn.x,
    y = spawn.y,
    rowHeight = 0
  for (const entry of scenario.buildings) {
    const def = catalogs.buildings.find((b) => b.id === entry.buildingId)!
    for (let i = 0; i < entry.count; i++) {
      const { width, height } = def.footprint
      if (x + width > spawn.x + spawn.width) {
        x = spawn.x
        y += rowHeight + 1
        rowHeight = 0
      }
      if (width > spawn.width || y + height > spawn.y + spawn.height - 2)
        return false
      spawn.buildings.push({ definitionId: def.id, x, y, width, height })
      x += width + 1
      rowHeight = Math.max(height, rowHeight)
    }
  }
  for (let row = spawn.y; row < spawn.y + spawn.height - 2; row++)
    for (let col = spawn.x; col < spawn.x + spawn.width; col++) {
      if (spawn.villagers.length === scenario.population) return true
      if (!spawn.buildings.some((b) => inside(b, { x: col, y: row })))
        spawn.villagers.push({ x: col, y: row })
    }
  return spawn.villagers.length === scenario.population
}
export function prepareSpawn(w: WorldState, input: WorldInputs) {
  const { config: c } = input
  // Score clearings on either bank. Leave a border and reserve the final two rows for fields.
  let best: WorldBounds | undefined,
    bestScore = Infinity
  for (let y = 1; y < w.height - c.spawnSize.height; y++)
    for (let x = 1; x < w.width - c.spawnSize.width; x++) {
      const b = { x, y, ...c.spawnSize }
      let score = 0,
        min = 1,
        max = 0
      outer: for (let dy = 0; dy < b.height; dy++)
        for (let dx = 0; dx < b.width; dx++) {
          const t = tileAt(w, x + dx, y + dy)!
          if (t.waterBody || t.depositId) {
            score = Infinity
            break outer
          }
          score += t.naturalObjectId ? 4 : 0
          min = Math.min(min, t.elevation)
          max = Math.max(max, t.elevation)
        }
      if (!Number.isFinite(score)) continue
      // A river shore within the accessible radius is a prerequisite for the clearing.
      let shore = Infinity
      for (let dx = -c.resourceDistance; dx <= c.resourceDistance; dx++) {
        if (tileAt(w, x + dx, y)?.waterBody === 'river')
          shore = Math.min(shore, Math.abs(dx))
      }
      if (shore > c.resourceDistance - 1) continue
      score += shore + (max - min) * 18
      if (score < bestScore) {
        best = b
        bestScore = score
      }
    }
  if (!best) return false
  const spawn: SpawnArea = { ...best, buildings: [], villagers: [] }
  if (!planMarkers(spawn, input)) return false
  w.spawn = spawn
  const elevation = tileAt(w, spawn.x, spawn.y)!.elevation
  for (const t of w.tiles.filter((t) => inside(spawn, t))) {
    if (t.naturalObjectId) {
      delete w.objects[t.naturalObjectId]
      delete t.naturalObjectId
    }
    t.elevation = elevation
    t.terrainId = t.y >= spawn.y + spawn.height - 2 ? 'fertile_soil' : 'grass'
    if (t.terrainId === 'fertile_soil')
      t.fertility = Math.max(0.65, t.fertility)
  }
  const reached = reachableResources(w, input)
  const margin = w.tiles
    .filter(
      (t) =>
        !inside(spawn, t) && !t.waterBody && !t.depositId && !t.naturalObjectId,
    )
    .sort(
      (a, b) =>
        Math.abs(a.x - spawn.x) +
        Math.abs(a.y - spawn.y) -
        (Math.abs(b.x - spawn.x) + Math.abs(b.y - spawn.y)),
    )
  for (const id of c.essentialResources) {
    if (reached.has(id)) continue
    const def = c.objects.find((o) => o.resourceId === id)
    const t = margin.shift()
    if (!def || !t) return false
    if (id === 'wood' || id === 'bamboo') t.terrainId = 'forest'
    putObject(w, t, def)
  }
  return true
}
