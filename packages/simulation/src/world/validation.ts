import type {
  WorldState,
  WorldInputs,
  WorldTile,
  TilePosition,
} from '@langta/shared'
import {
  directions,
  inside,
  reachableResources,
  terrainIndex,
  tileAt,
  worldStats,
} from './queries.ts'
const integer = (n: number, min: number, max: number) =>
  Number.isSafeInteger(n) && n >= min && n <= max
export function validateWorldInputs(input: WorldInputs) {
  const errors: string[] = []
  const check = (valid: boolean, key: string) => {
    if (!valid) errors.push('Invalid ' + key)
  }
  if (
    !input ||
    typeof input !== 'object' ||
    !input.config ||
    !input.catalogs ||
    !input.scenario
  )
    return ['Invalid world inputs']
  const { config: c, catalogs, scenario } = input
  check(c.version === 1, 'generation version')
  check(
    integer(c.width, 32, 1024) &&
      integer(c.height, 32, 1024) &&
      integer(c.tileSizePx, 1, 128),
    'world dimensions',
  )
  check(integer(c.maxAttempts, 1, 32), 'maxAttempts')
  check(
    Boolean(c.spawnSize) &&
      integer(c.spawnSize.width, 3, c.width - 2) &&
      integer(c.spawnSize.height, 4, c.height - 2),
    'spawnSize',
  )
  check(
    Array.isArray(c.riverWidth) &&
      c.riverWidth.length === 2 &&
      integer(c.riverWidth[0], 3, Math.floor(c.width / 3)) &&
      integer(c.riverWidth[1], c.riverWidth[0], Math.floor(c.width / 3)),
    'riverWidth',
  )
  check(
    integer(c.pondCount, 1, 12) && integer(c.pondRadius, 2, 6),
    'pond settings',
  )
  check(
    integer(c.noiseScale, 2, 32) && integer(c.mineralSpacing, 3, 64),
    'landscape scales',
  )
  check(
    Boolean(c.biome) && integer(c.biome.shoreInfluenceTiles, 1, 64),
    'biome shore influence',
  )
  if (c.biome) {
    for (const key of [
      'forestQuantile',
      'fertileThreshold',
      'dryThreshold',
      'sandMoisture',
    ] as const)
      check(
        Number.isFinite(c.biome[key]) && c.biome[key] >= 0 && c.biome[key] <= 1,
        'biome ' + key,
      )
  }
  check(
    integer(c.resourceDistance, 1, c.width + c.height) &&
      integer(c.depositAmount, 1, Number.MAX_SAFE_INTEGER),
    'resource settings',
  )
  for (const key of [
    'maxWaterRatio',
    'minForestRatio',
    'minFarmRatio',
    'minBuildRatio',
    'objectDensity',
  ] as const)
    check(Number.isFinite(c[key]) && c[key] >= 0 && c[key] <= 1, key)
  if (
    !Array.isArray(catalogs.terrain) ||
    !Array.isArray(catalogs.resources) ||
    !Array.isArray(catalogs.buildings)
  )
    return [...errors, 'Invalid catalogs']
  const terrain = new Set(catalogs.terrain.map((t) => t.id)),
    resources = new Set(catalogs.resources.map((r) => r.id))
  for (const id of [
    'grass',
    'dirt',
    'fertile_soil',
    'forest',
    'sand',
    'shallow_water',
    'deep_water',
    'stone_deposit',
    'clay_deposit',
    'ore_deposit',
  ])
    check(terrain.has(id), 'terrain ' + id)
  for (const def of catalogs.terrain)
    for (const id of def.deposits)
      check(resources.has(id), 'terrain resource ' + id)
  if (!Array.isArray(c.objects)) {
    errors.push('Invalid objects')
  } else {
    for (const def of c.objects)
      check(
        Boolean(def) &&
          !!def.assetKey &&
          typeof def.blocking === 'boolean' &&
          integer(
            def.amount,
            def.resourceId ? 1 : 0,
            Number.MAX_SAFE_INTEGER,
          ) &&
          (!def.resourceId || resources.has(def.resourceId)),
        'natural object ' + def?.id,
      )
    const ids = new Set(c.objects.map((d) => d?.id))
    check(ids.size === c.objects.length, 'duplicate object definitions')
    for (const id of [
      'timber_tree',
      'bamboo_clump',
      'grass_tuft',
      'pebble',
      'boulder',
    ])
      check(ids.has(id), 'object ' + id)
  }
  if (!Array.isArray(c.essentialResources)) {
    errors.push('Invalid essentialResources')
  } else {
    for (const id of c.essentialResources)
      check(resources.has(id), 'essential resource ' + id)
  }
  check(
    integer(scenario.population, 1, c.width * c.height),
    'scenario population',
  )
  if (!Array.isArray(scenario.buildings)) {
    errors.push('Invalid scenario buildings')
  } else {
    for (const e of scenario.buildings) {
      const b = catalogs.buildings.find((b) => b.id === e?.buildingId)
      check(
        !!b &&
          integer(b.footprint.width, 1, c.width) &&
          integer(b.footprint.height, 1, c.height) &&
          integer(e.count, 1, c.width * c.height),
        'scenario building ' + e?.buildingId,
      )
    }
  }
  return errors
}
function components(w: WorldState, tiles: WorldTile[]) {
  const pending = new Set(tiles),
    groups: WorldTile[][] = []
  for (const start of pending) {
    const group = [start]
    pending.delete(start)
    for (let i = 0; i < group.length; i++)
      for (const [dx, dy] of directions) {
        const t = tileAt(w, group[i].x + dx, group[i].y + dy)
        if (t && pending.delete(t)) group.push(t)
      }
    groups.push(group)
  }
  return groups
}
export function validateWorld(w: WorldState, input: WorldInputs) {
  const { config: c, catalogs, scenario } = input
  const errors: string[] = []
  if (
    w.width !== c.width ||
    w.height !== c.height ||
    w.tiles.length !== w.width * w.height ||
    w.version !== c.version ||
    w.tileSizePx !== c.tileSizePx
  )
    return ['world dimensions, version or tile count']
  const defs = terrainIndex(input),
    objectDefs = new Map(c.objects.map((o) => [o.id, o]))
  const resources = new Set(catalogs.resources.map((r) => r.id))
  const same = (a: TilePosition, b: TilePosition) => a.x === b.x && a.y === b.y
  for (const [i, t] of w.tiles.entries()) {
    if (!t || t.x !== i % w.width || t.y !== Math.floor(i / w.width))
      return ['tile coordinate or duplicate at ' + i]
    const def = defs.get(t.terrainId)
    if (!def || Boolean(t.waterBody) !== (def.category === 'water'))
      errors.push('tile ' + i + ' terrain or water reference')
    if (
      [t.elevation, t.moisture, t.fertility].some(
        (v) => !Number.isFinite(v) || v < 0 || v > 1,
      )
    )
      errors.push('tile ' + i + ' field range')
    if (t.buildingId || (t.depositId && t.naturalObjectId))
      errors.push('tile ' + i + ' occupancy')
    if (
      t.depositId &&
      (!w.deposits[t.depositId] || !same(w.deposits[t.depositId], t))
    )
      errors.push('tile ' + i + ' deposit reference')
    if (
      t.naturalObjectId &&
      (!w.objects[t.naturalObjectId] || !same(w.objects[t.naturalObjectId], t))
    )
      errors.push('tile ' + i + ' object reference')
  }
  for (const [id, o] of Object.entries(w.objects)) {
    const t = tileAt(w, o.x, o.y),
      def = objectDefs.get(o.definitionId)
    if (
      id !== o.id ||
      t?.naturalObjectId !== id ||
      t.waterBody ||
      !def ||
      o.blocking !== def.blocking ||
      o.assetKey !== def.assetKey ||
      !integer(o.remaining, 0, def.amount)
    )
      errors.push('invalid object ' + id)
  }
  const supplied = new Set<string>()
  for (const o of Object.values(w.objects)) {
    const resource = objectDefs.get(o.definitionId)?.resourceId
    if (resource && o.remaining > 0) supplied.add(resource)
  }
  for (const [id, d] of Object.entries(w.deposits)) {
    const t = tileAt(w, d.x, d.y)
    if (
      id !== d.id ||
      t?.depositId !== id ||
      !resources.has(d.resourceId) ||
      !defs.get(t.terrainId)?.deposits.includes(d.resourceId) ||
      !integer(d.remaining, 1, c.depositAmount)
    )
      errors.push('invalid deposit ' + id)
    supplied.add(d.resourceId)
  }
  for (const id of [
    'wood',
    'bamboo',
    'stone',
    'sand',
    'clay',
    'water',
    'iron_ore',
  ])
    if (!supplied.has(id)) errors.push('missing source ' + id)
  const rivers = components(
    w,
    w.tiles.filter((t) => t.waterBody === 'river'),
  )
  if (rivers.length !== 1) errors.push('river disconnected')
  for (let y = 0; y < w.height; y++) {
    const row = w.tiles
      .slice(y * w.width, (y + 1) * w.width)
      .filter((t) => t.waterBody === 'river')
    if (
      !integer(row.length, ...c.riverWidth) ||
      row.at(-1)!.x - row[0].x + 1 !== row.length ||
      row[0].terrainId !== 'shallow_water' ||
      row.at(-1)?.terrainId !== 'shallow_water' ||
      row.slice(1, -1).some((t) => t.terrainId !== 'deep_water')
    ) {
      errors.push('river cross section ' + y)
      break
    }
  }
  const ponds = components(
    w,
    w.tiles.filter((t) => t.waterBody === 'pond'),
  )
  if (
    ponds.length !== c.pondCount ||
    ponds.some((p) => p.length > (2 * c.pondRadius + 1) ** 2)
  )
    errors.push('pond count or size')
  for (const group of ponds) {
    if (
      !group.some((t) => t.terrainId === 'deep_water') ||
      !group.some((t) => t.terrainId === 'shallow_water') ||
      group.some((t) =>
        directions.some(
          ([dx, dy]) => tileAt(w, t.x + dx, t.y + dy)?.waterBody === 'river',
        ),
      )
    )
      errors.push('pond depth or river contact')
  }
  const s = w.spawn
  if (
    !s ||
    !tileAt(w, s.x, s.y) ||
    !tileAt(w, s.x + s.width - 1, s.y + s.height - 1) ||
    s.width !== c.spawnSize.width ||
    s.height !== c.spawnSize.height
  )
    return [...errors, 'spawn bounds']
  const base = tileAt(w, s.x, s.y)!
  let farm = 0
  for (const t of w.tiles.filter((t) => inside(s, t))) {
    const def = defs.get(t.terrainId)
    if (
      t.waterBody ||
      !def?.buildable ||
      !def.walkable ||
      t.naturalObjectId ||
      t.depositId ||
      t.elevation !== base.elevation
    ) {
      errors.push('spawn clearance')
      break
    }
    if (def.farmable) farm++
  }
  if (farm < s.width * 2) errors.push('spawn farmland')
  const occupied = new Set<number>()
  function mark(p: TilePosition) {
    const key = p.y * w.width + p.x
    if (!inside(s, p) || !tileAt(w, p.x, p.y) || occupied.has(key))
      errors.push('spawn marker overlap or bounds')
    occupied.add(key)
  }
  const counts = new Map<string, number>()
  for (const b of s.buildings) {
    const def = catalogs.buildings.find((d) => d.id === b.definitionId)
    if (
      !def ||
      b.width !== def.footprint.width ||
      b.height !== def.footprint.height
    ) {
      errors.push('building footprint ' + b.definitionId)
      continue
    }
    counts.set(b.definitionId, (counts.get(b.definitionId) ?? 0) + 1)
    for (let dy = 0; dy < b.height; dy++)
      for (let dx = 0; dx < b.width; dx++) {
        const p = { x: b.x + dx, y: b.y + dy }
        mark(p)
        if (!def.allowedTerrain.includes(tileAt(w, p.x, p.y)?.terrainId ?? ''))
          errors.push('building terrain ' + b.definitionId)
      }
  }
  if (
    s.buildings.length !==
      scenario.buildings.reduce((n, b) => n + b.count, 0) ||
    scenario.buildings.some((b) => counts.get(b.buildingId) !== b.count) ||
    s.villagers.length !== scenario.population
  )
    errors.push('scenario marker count')
  s.villagers.forEach(mark)
  const reachable = reachableResources(w, input)
  for (const id of c.essentialResources)
    if (!reachable.has(id)) errors.push('unreachable ' + id)
  const stats = worldStats(w, input)
  for (const [key, passes] of [
    ['water', stats.water / stats.tiles <= c.maxWaterRatio],
    ['forest', stats.forest / stats.tiles >= c.minForestRatio],
    ['farmable', stats.farmable / stats.tiles >= c.minFarmRatio],
    ['buildable', stats.buildable / stats.tiles >= c.minBuildRatio],
  ] as const)
    if (!passes) errors.push('terrain ratio ' + key)
  return errors
}
