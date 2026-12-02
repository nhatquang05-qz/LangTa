import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import {
  catalogs,
  startingScenario,
  worldGenerationConfig,
} from '@langta/game-data'
import {
  generateWorld,
  validateWorld,
  normalizeSeed,
  reachableResources,
  tileAt,
} from '@langta/simulation'

const input = {
  catalogs,
  scenario: startingScenario,
  config: worldGenerationConfig,
}
function world(seed = 'song-hong', config = input.config) {
  const result = generateWorld(seed, { ...input, config })
  assert.ok(result.ok, JSON.stringify({ seed, errors: result.errors }))
  return result.world
}
test('generation v1 normalizes numeric and Unicode seeds and is replayable', () => {
  assert.equal(normalizeSeed('  la\u0300ng  '), 'làng')
  assert.deepEqual(world(' 42 '), world(42))
  assert.deepEqual(world('làng'), world('la\u0300ng'))
  const a = world('song-hong')
  assert.notDeepEqual(a.tiles, world('song-da').tiles)
  assert.notDeepEqual(a.spawn, world('song-da').spawn)
  assert.equal(a.version, 1)
  assert.equal(
    createHash('sha256').update(JSON.stringify(a)).digest('hex'),
    'b7fc97c99a4e20bfcc31339aaebc172aabb3bb1a09389f3f9353c641bf6945a7',
  )
})
test('all map sizes use row-major coordinates, bounded fields and known terrain', () => {
  for (const size of [32, 48, 64]) {
    const w = world(size, { ...input.config, width: size, height: size })
    assert.equal(w.tiles.length, size * size)
    w.tiles.forEach((t, i) => {
      assert.deepEqual([t.x, t.y], [i % size, Math.floor(i / size)])
      assert.equal(tileAt(w, t.x, t.y), t)
      assert.ok(catalogs.terrain.some((d) => d.id === t.terrainId))
      for (const value of [t.elevation, t.moisture, t.fertility])
        assert.ok(value >= 0 && value <= 1)
    })
    assert.equal(tileAt(w, size, 0), undefined)
    assert.equal(tileAt(w, -1, 0), undefined)
  }
})
test('river connects opposite edges, with shallow banks and a connected channel', () => {
  const w = world(),
    river = w.tiles.filter((t) => t.waterBody === 'river')
  for (let y = 0; y < w.height; y++) {
    const row = river.filter((t) => t.y === y)
    assert.ok(
      row.length >= input.config.riverWidth[0] &&
        row.length <= input.config.riverWidth[1],
    )
    assert.equal(row[0].terrainId, 'shallow_water')
    assert.equal(row.at(-1).terrainId, 'shallow_water')
    assert.ok(row.slice(1, -1).every((t) => t.terrainId === 'deep_water'))
  }
  const visited = new Set([river[0]]),
    queue = [river[0]]
  for (const t of queue)
    for (const [x, y] of [
      [t.x + 1, t.y],
      [t.x - 1, t.y],
      [t.x, t.y + 1],
      [t.x, t.y - 1],
    ]) {
      const next = tileAt(w, x, y)
      if (next?.waterBody === 'river' && !visited.has(next)) {
        visited.add(next)
        queue.push(next)
      }
    }
  assert.equal(visited.size, river.length)
  assert.ok(w.tiles.some((t) => t.waterBody === 'pond'))
})
test('founding footprint is clear, level, and fits the scenario markers and farmland', () => {
  const w = world(),
    s = w.spawn
  assert.equal(s.villagers.length, startingScenario.population)
  assert.deepEqual(
    s.buildings.map((b) => b.definitionId),
    ['straw_house', 'straw_house', 'storehouse'],
  )
  const reserved = w.tiles.filter(
    (t) =>
      t.x >= s.x && t.y >= s.y && t.x < s.x + s.width && t.y < s.y + s.height,
  )
  assert.equal(new Set(reserved.map((t) => t.elevation)).size, 1)
  assert.ok(
    reserved.every(
      (t) =>
        !t.depositId && !t.naturalObjectId && !t.buildingId && !t.waterBody,
    ),
  )
  assert.ok(
    reserved.filter((t) => t.terrainId === 'fertile_soil').length >=
      s.width * 2,
  )
  const pasture = reachableResources(w, input)
  for (const id of input.config.essentialResources)
    assert.ok(pasture.has(id), id)
})
test('validation rejects broken links, overlapping markers, inaccessible supplies and invalid terrain', () => {
  const invalid = (change, match) => {
    const w = world()
    change(w)
    assert.match(validateWorld(w, input).join('\n'), match)
  }
  invalid((w) => {
    w.tiles.pop()
  }, /tile count/)
  invalid((w) => {
    w.tiles[1].x = 0
  }, /coordinate/)
  invalid((w) => {
    w.tiles[0].terrainId = 'unknown'
  }, /terrain/)
  invalid((w) => {
    Object.values(w.objects)[0].definitionId = 'unknown'
  }, /invalid object/)
  invalid((w) => {
    Object.values(w.deposits)[0].resourceId = 'unknown'
  }, /invalid deposit/)
  invalid((w) => {
    w.spawn.villagers[0] = { ...w.spawn.buildings[0] }
  }, /overlap/)
  invalid((w) => {
    for (const o of Object.values(w.objects))
      if (o.definitionId === 'bamboo_clump') o.remaining = 0
  }, /unreachable bamboo/)
  invalid((w) => {
    for (const t of w.tiles)
      if (t.y === 10 && t.waterBody === 'river') delete t.waterBody
  }, /river disconnected/)
  invalid((w) => {
    w.tiles[0].naturalObjectId = 'missing'
  }, /object reference/)
})
test('generation validates configuration before attempts and caps reproducible retries', () => {
  for (const config of [
    { maxAttempts: Infinity },
    { width: 31 },
    { version: 2 },
    { riverWidth: [5, 2] },
    { objectDensity: -1 },
    { objects: [] },
  ]) {
    const r = generateWorld('seed', {
      ...input,
      config: { ...input.config, ...config },
    })
    assert.equal(r.ok, false)
    assert.equal(r.attempts, 0)
    assert.ok(r.errors.length)
  }
  assert.equal(generateWorld('   ', input).attempts, 0)
  const impossible = {
    ...input,
    config: { ...input.config, minForestRatio: 1, maxAttempts: 2 },
  }
  const failure = generateWorld('seed', impossible)
  assert.deepEqual(failure, {
    ok: false,
    attempts: 2,
    errors: ['terrain ratio forest'],
  })
  assert.deepEqual(generateWorld('seed', impossible), failure)
  const retry = { ...input.config, minForestRatio: 0.19 }
  assert.equal(world('retry-0', retry).attempt, 3)
  assert.deepEqual(world('retry-0', retry), world('retry-0', retry))
})
test('generation leaves injected catalogs, scenario and config intact', () => {
  const copy = structuredClone(input),
    before = structuredClone(copy)
  assert.ok(generateWorld('immutable', copy).ok)
  assert.deepEqual(copy, before)
})
test('100 distinct default worlds validate and reach every essential source', (t) => {
  const attempts = {},
    hashes = new Set()
  for (let i = 0; i < 100; i++) {
    const seed = 'delta-' + i,
      w = world(seed)
    assert.deepEqual(validateWorld(w, input), [], seed)
    hashes.add(
      createHash('sha256')
        .update(w.tiles.map((t) => t.terrainId).join(','))
        .digest('hex'),
    )
    attempts[w.attempt] = (attempts[w.attempt] ?? 0) + 1
  }
  assert.equal(hashes.size, 100)
  t.diagnostic('delta-0..delta-99 attempts: ' + JSON.stringify(attempts))
})
test('edge-case seeds, malformed configs and isolated spawns are handled safely', () => {
  assert.ok(generateWorld('làng-quê-'.repeat(400), input).ok)
  assert.ok(generateWorld('Làng quê 🌾🏡', input).ok)
  assert.ok(generateWorld(0, input).ok)
  assert.ok(generateWorld(-42, input).ok)
  for (const badSeed of ['', '   ', NaN, Infinity]) {
    const r = generateWorld(badSeed, input)
    assert.equal(r.ok, false)
    assert.equal(r.attempts, 0)
    assert.doesNotMatch(r.errors[0], /^Error: /)
  }
  for (const badConfig of [
    { spawnSize: null },
    { riverWidth: [3] },
    { biome: null },
    { objects: null },
    { essentialResources: null },
  ]) {
    const r = generateWorld('safe-seed', {
      ...input,
      config: { ...input.config, ...badConfig },
    })
    assert.equal(r.ok, false)
    assert.equal(r.attempts, 0)
    assert.ok(r.errors.length > 0)
  }
  const w = world('isolated-spawn')
  const s = w.spawn
  for (let y = s.y - 1; y <= s.y + s.height; y++)
    for (let x = s.x - 1; x <= s.x + s.width; x++) {
      if (
        x !== s.x - 1 &&
        x !== s.x + s.width &&
        y !== s.y - 1 &&
        y !== s.y + s.height
      )
        continue
      const t = tileAt(w, x, y)
      if (!t) continue
      if (t.naturalObjectId) {
        delete w.objects[t.naturalObjectId]
        delete t.naturalObjectId
      }
      if (t.depositId) {
        delete w.deposits[t.depositId]
        delete t.depositId
      }
      t.terrainId = 'deep_water'
      t.waterBody = 'pond'
    }
  const isolatedErrors = validateWorld(w, input)
  for (const id of input.config.essentialResources)
    assert.ok(isolatedErrors.includes('unreachable ' + id), id)
})
