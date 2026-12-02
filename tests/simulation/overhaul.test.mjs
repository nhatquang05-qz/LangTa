import test from 'node:test'
import assert from 'node:assert/strict'
import {
  catalogs,
  constructionConfig,
  gameConfig,
  jobDefinitions,
  jobSchedulerConfig,
  lifeStages,
  navigationConfig,
  regionsCatalog,
  skillProgressionConfig,
  startingScenario,
  villagerDataBundle,
  villagerTraits,
  worldGenerationConfig,
} from '@langta/game-data'
import {
  createSaveSnapshot,
  createVillageState,
  generateWorld,
  requestMoveToTile,
  restoreVillageFromSnapshot,
  stepVillageTick,
  tileAt,
} from '@langta/simulation'

test('Overhaul: Fixed Game Time normalizes legacy saved gameSpeed !== 1 back to 1x cleanly on load', () => {
  const gen = generateWorld('fixed-time-seed', {
    catalogs,
    scenario: startingScenario,
    config: { ...worldGenerationConfig, width: 32, height: 32 },
  })
  assert.equal(gen.ok, true)
  const village = createVillageState(
    gen.world,
    catalogs,
    startingScenario,
    villagerDataBundle,
    'bac_bo',
    regionsCatalog[0],
  )
  // Simulate legacy save saved at 10x speed
  const legacyState = { ...village, gameSpeed: 10 }
  const snap = createSaveSnapshot(legacyState, {
    worldId: 'w_legacy',
    worldName: 'Legacy 10x Save',
    saveRevision: 1,
    saveType: 'manual',
  })
  const restored = restoreVillageFromSnapshot(snap, catalogs)
  assert.equal(restored.ok, true)
  assert.equal(
    restored.state.gameSpeed,
    1,
    'Legacy save speed must normalize to 1x on load',
  )
  assert.deepEqual(restored.state.resources, village.resources)
})

test('Overhaul: Large World benchmarks (128x128, 256x256, 512x512) generation, pathfinding, simulation & save/load', (t) => {
  const sizes = [128, 256, 512]
  const report = []

  for (const size of sizes) {
    const t0 = performance.now()
    const gen = generateWorld(`large-world-${size}`, {
      catalogs,
      scenario: startingScenario,
      config: { ...worldGenerationConfig, width: size, height: size },
    })
    const genMs = performance.now() - t0
    assert.equal(
      gen.ok,
      true,
      `Expected ${size}x${size} world generation to succeed: ${JSON.stringify(gen.errors)}`,
    )
    assert.equal(gen.world.width, size)
    assert.equal(gen.world.height, size)

    let village = createVillageState(
      gen.world,
      catalogs,
      startingScenario,
      villagerDataBundle,
      'bac_bo',
      regionsCatalog[0],
    )

    // Test direct NPC movement to a walkable tile near spawn & measure A* latency
    const v = Object.values(village.villagers)[0]
    let target = null
    for (let dy = -6; dy <= 6 && !target; dy++) {
      for (let dx = -6; dx <= 6 && !target; dx++) {
        if (Math.abs(dx) + Math.abs(dy) < 4) continue
        const tx = v.position.x + dx
        const ty = v.position.y + dy
        const tile = tileAt(village.world, tx, ty)
        if (
          tile &&
          !tile.waterBody &&
          !tile.buildingId &&
          !tile.naturalObjectId
        ) {
          target = { x: tx, y: ty }
        }
      }
    }
    assert.ok(target)
    const pfStart = performance.now()
    const moveRes = requestMoveToTile(
      village,
      v.id,
      target,
      catalogs,
      'HIGH',
      navigationConfig,
      villagerTraits,
    )
    const pfMs = performance.now() - pfStart
    assert.equal(moveRes.result.ok, true)
    village = moveRes.state

    const simStart = performance.now()
    for (let i = 0; i < 10; i++) {
      village = stepVillageTick(
        village,
        gameConfig,
        catalogs,
        constructionConfig,
        undefined,
        navigationConfig,
        villagerTraits,
        undefined,
        undefined,
        {
          jobDefs: jobDefinitions,
          schedulerConfig: jobSchedulerConfig,
          lifeStages,
          skillConfig: skillProgressionConfig,
        },
      ).state
    }
    const simMsPerTick = (performance.now() - simStart) / 10

    // Measure save/load roundtrip (without changing world dimensions)
    const saveStart = performance.now()
    const snap = createSaveSnapshot(village, {
      worldId: `bench_${size}`,
      worldName: `Bench ${size}x${size}`,
      saveRevision: 1,
      saveType: 'manual',
    })
    const restored = restoreVillageFromSnapshot(snap, catalogs)
    const saveLoadMs = performance.now() - saveStart
    assert.equal(restored.ok, true)
    assert.equal(restored.state.world.width, size)
    assert.equal(restored.state.world.height, size)

    const heapMb = (process.memoryUsage().heapUsed / (1024 * 1024)).toFixed(1)
    report.push(
      `${size}x${size}: gen=${genMs.toFixed(1)}ms, pf=${pfMs.toFixed(2)}ms, sim=${simMsPerTick.toFixed(2)}ms/tick, saveLoad=${saveLoadMs.toFixed(1)}ms, heap=${heapMb}MB`,
    )
  }

  t.diagnostic(`Large World Benchmarks: ${report.join(' | ')}`)
})
