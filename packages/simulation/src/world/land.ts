import type {
  WorldState,
  WorldInputs,
  WorldTile,
  TerrainType,
} from '@langta/shared'
import { field, type Random } from './random.ts'
import { directions, tileAt } from './queries.ts'

export function initializeWorld(
  seed: string,
  attempt: number,
  { config: c }: WorldInputs,
): WorldState {
  const tiles: WorldTile[] = Array.from(
    { length: c.width * c.height },
    (_, i) => ({
      x: i % c.width,
      y: Math.floor(i / c.width),
      terrainId: 'grass',
      elevation: 0,
      moisture: 0,
      fertility: 0,
    }),
  )
  return {
    seed,
    version: c.version,
    attempt,
    width: c.width,
    height: c.height,
    tileSizePx: c.tileSizePx,
    tiles,
    objects: {},
    deposits: {},
    spawn: { x: 0, y: 0, width: 0, height: 0, buildings: [], villagers: [] },
  }
}
export function generateField(
  w: WorldState,
  key: 'elevation' | 'moisture',
  scale: number,
  random: Random,
) {
  const sample = field(w.width, w.height, scale, random)
  for (const tile of w.tiles)
    tile[key] = Math.round(sample(tile.x, tile.y) * 1000) / 1000
}
export function carveRiver(
  w: WorldState,
  { config: c }: WorldInputs,
  random: Random,
) {
  const bend = field(1, w.height, c.noiseScale, random)
  const breadth = field(1, w.height, c.noiseScale / 2, random)
  const base = w.width * (0.32 + 0.36 * random())
  let last = Math.round(base)
  for (let y = 0; y < w.height; y++) {
    const target = Math.round(base + (bend(0, y) - 0.5) * w.width * 0.42)
    const center = last + Math.sign(target - last)
    last = center
    const width =
      c.riverWidth[0] +
      Math.round(breadth(0, y) * (c.riverWidth[1] - c.riverWidth[0]))
    const left = Math.max(
      1,
      Math.min(w.width - width - 1, center - Math.floor(width / 2)),
    )
    for (let i = 0; i < width; i++) {
      const t = tileAt(w, left + i, y)!
      t.waterBody = 'river'
      t.terrainId = i === 0 || i === width - 1 ? 'shallow_water' : 'deep_water'
    }
  }
}
export function carvePonds(
  w: WorldState,
  { config: c }: WorldInputs,
  random: Random,
) {
  const r = c.pondRadius
  let made = 0
  for (
    let tries = 0;
    tries < 100 * c.pondCount && made < c.pondCount;
    tries++
  ) {
    const x = r + 1 + Math.floor(random() * (w.width - 2 * r - 2)),
      y = r + 1 + Math.floor(random() * (w.height - 2 * r - 2))
    const ry = Math.max(1, r - (random() < 0.5 ? 1 : 0))
    const skew = random() < 0.5 ? -0.3 : 0.3
    const area = w.tiles.filter(
      (t) => Math.abs(t.x - x) <= r + 2 && Math.abs(t.y - y) <= ry + 2,
    )
    if (area.some((t) => t.waterBody)) continue
    for (const t of area) {
      const distance =
        ((t.x - x - (t.y - y) * skew) / r) ** 2 + ((t.y - y) / ry) ** 2
      if (distance <= 1) {
        t.waterBody = 'pond'
        t.terrainId = distance < 0.18 ? 'deep_water' : 'shallow_water'
      }
    }
    made++
  }
  return made
}
export function classifyLand(
  w: WorldState,
  { config: { biome } }: WorldInputs,
) {
  const queue = w.tiles.filter((t) => t.waterBody)
  const distances = new Int16Array(w.tiles.length).fill(-1)
  for (const t of queue) distances[t.y * w.width + t.x] = 0
  for (let i = 0; i < queue.length; i++) {
    const tile = queue[i],
      distance = distances[tile.y * w.width + tile.x]
    for (const [dx, dy] of directions) {
      const t = tileAt(w, tile.x + dx, tile.y + dy)
      if (!t) continue
      const index = t.y * w.width + t.x
      if (distances[index] === -1) {
        distances[index] = distance + 1
        queue.push(t)
      }
    }
  }
  const uplands = w.tiles
    .filter((t) => !t.waterBody)
    .map((t) => t.elevation)
    .sort((a, b) => a - b)
  const forestLine =
    uplands[
      Math.min(
        uplands.length - 1,
        Math.floor(uplands.length * biome.forestQuantile),
      )
    ]
  for (const t of w.tiles) {
    const distance = distances[t.y * w.width + t.x]
    const wet = Math.max(0, 1 - distance / biome.shoreInfluenceTiles)
    t.moisture = Math.round((t.moisture * 0.55 + wet * 0.45) * 1000) / 1000
    t.fertility =
      Math.round((t.moisture * 0.8 + (1 - t.elevation) * 0.2) * 1000) / 1000
    if (t.waterBody) {
      t.elevation *= 0.18
      continue
    }
    if (distance === 1 && t.moisture > biome.sandMoisture) t.terrainId = 'sand'
    else if (t.elevation >= forestLine && distance >= 3) t.terrainId = 'forest'
    else if (t.fertility > biome.fertileThreshold || distance === 2)
      t.terrainId = 'fertile_soil'
    else if (t.moisture < biome.dryThreshold) t.terrainId = 'dirt'
  }
}
export function scatterMinerals(
  w: WorldState,
  { config: c }: WorldInputs,
  random: Random,
) {
  const kinds: TerrainType[] = ['clay_deposit', 'stone_deposit', 'ore_deposit']
  for (const kind of kinds) {
    const options = w.tiles.filter(
      (t) =>
        !t.waterBody &&
        ['grass', 'dirt', 'fertile_soil', 'forest'].includes(t.terrainId),
    )
    for (
      let i = 0;
      i < Math.ceil(w.tiles.length / c.mineralSpacing ** 2);
      i++
    ) {
      const t = options[Math.floor(random() * options.length)]
      if (!t) break
      t.terrainId = kind
      const next = tileAt(w, t.x + 1, t.y)
      if (next && !next.waterBody && next.terrainId === 'grass')
        next.terrainId = kind
    }
  }
}
