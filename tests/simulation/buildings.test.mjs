import assert from 'node:assert/strict'
import test from 'node:test'
import {
  catalogs,
  constructionConfig,
  gameConfig,
  startingScenario,
  worldGenerationConfig,
} from '@langta/game-data'
import {
  assignConstructionWorkers,
  createVillageState,
  demolishBuilding,
  generateWorld,
  getAllBuildings,
  getBuildingAtTile,
  getBuildingById,
  getBuildingCount,
  getBuildingsByCategory,
  getBuildingsByDefinition,
  getOccupiedTiles,
  getResourceBalance,
  getTotalHousingCapacity,
  getTotalStorageCapacity,
  nextRotation,
  placeBuilding,
  rotateFootprint,
  stepVillageTick,
  tileAt,
  validateBuildingPlacement,
} from '@langta/simulation'

function makeVillage(seed = 'song-hong', size = 32) {
  const result = generateWorld(seed, {
    catalogs,
    scenario: startingScenario,
    config: { ...worldGenerationConfig, width: size, height: size },
  })
  assert.ok(result.ok, 'world generation must succeed')
  return createVillageState(result.world, catalogs, startingScenario)
}

function findValidSpot(state, definitionId, rotation = 0) {
  for (let y = 0; y < state.world.height; y++) {
    for (let x = 0; x < state.world.width; x++) {
      const errors = validateBuildingPlacement(
        state,
        { definitionId, x, y, rotation },
        catalogs,
      )
      if (errors.length === 0) return { x, y }
    }
  }
  return null
}

test('footprint calculation and rotation handle 1x1, 2x1, 2x2, 2x3/3x2 and 3x3 accurately', () => {
  assert.deepEqual(rotateFootprint({ width: 1, height: 1 }, 90), {
    width: 1,
    height: 1,
  })
  assert.deepEqual(rotateFootprint({ width: 2, height: 1 }, 90), {
    width: 1,
    height: 2,
  })
  assert.deepEqual(rotateFootprint({ width: 2, height: 3 }, 0), {
    width: 2,
    height: 3,
  })
  assert.deepEqual(rotateFootprint({ width: 2, height: 3 }, 90), {
    width: 3,
    height: 2,
  })
  assert.deepEqual(rotateFootprint({ width: 2, height: 3 }, 180), {
    width: 2,
    height: 3,
  })
  assert.deepEqual(rotateFootprint({ width: 2, height: 3 }, 270), {
    width: 3,
    height: 2,
  })
  assert.equal(nextRotation(0), 90)
  assert.equal(nextRotation(90), 180)
  assert.equal(nextRotation(180), 270)
  assert.equal(nextRotation(270), 0)

  const rotatedTiles = getOccupiedTiles(
    { x: 5, y: 7 },
    { width: 2, height: 3 },
    90,
  )
  assert.equal(rotatedTiles.length, 6)
  assert.deepEqual(rotatedTiles, [
    { x: 5, y: 7 },
    { x: 6, y: 7 },
    { x: 7, y: 7 },
    { x: 5, y: 8 },
    { x: 6, y: 8 },
    { x: 7, y: 8 },
  ])
})

test('starting buildings initialize validly across 25 seeds without deducting starting resources', () => {
  for (let i = 0; i < 25; i++) {
    const state = makeVillage('start-seed-' + i)
    assert.equal(getBuildingCount(state), 3)
    assert.equal(getBuildingsByDefinition(state, 'straw_house').length, 2)
    assert.equal(getBuildingsByDefinition(state, 'storehouse').length, 1)
    assert.equal(
      getBuildingsByCategory(state, 'housing', catalogs.buildings).length,
      2,
    )
    assert.equal(state.housingCapacity, 6)
    assert.equal(state.storageCapacity, 400)
    assert.equal(
      getTotalHousingCapacity(state, catalogs.buildings),
      state.housingCapacity,
    )
    assert.equal(
      getTotalStorageCapacity(state, catalogs.buildings),
      state.storageCapacity,
    )
    // Starting resources remain untouched
    assert.equal(getResourceBalance(state.resources, 'wood'), 50)
    assert.equal(getResourceBalance(state.resources, 'stone'), 30)
    assert.equal(getResourceBalance(state.resources, 'bamboo'), 30)
    // Occupancy matches all occupied tiles with no overlaps
    const seen = new Set()
    for (const b of getAllBuildings(state)) {
      assert.equal(b.status, 'completed')
      assert.equal(b.constructionProgress, 1)
      assert.equal(getBuildingById(state, b.id), b)
      for (const t of b.occupiedTiles) {
        const key = `${t.x},${t.y}`
        assert.ok(!seen.has(key), 'no overlap on ' + key)
        seen.add(key)
        assert.equal(getBuildingAtTile(state, t.x, t.y)?.id, b.id)
        assert.equal(tileAt(state.world, t.x, t.y)?.buildingId, b.id)
      }
    }
  }
})

test('valid placement deducts resources once, creates construction site, emits events and assigns unique IDs', () => {
  const initial = makeVillage('place-test')
  const snapshot = structuredClone(initial)
  const spot1 = findValidSpot(initial, 'well')
  assert.ok(spot1, 'must find valid well spot')

  const r1 = placeBuilding(
    initial,
    { definitionId: 'well', x: spot1.x, y: spot1.y, rotation: 90 },
    catalogs,
    constructionConfig,
  )
  assert.equal(r1.ok, true)
  // Original state is immutable
  assert.deepEqual(initial, snapshot)
  assert.equal(getResourceBalance(r1.state.resources, 'stone'), 30 - 8)
  assert.equal(getResourceBalance(r1.state.resources, 'bamboo'), 30 - 2)
  assert.equal(r1.building.rotation, 90)
  assert.equal(r1.building.status, 'under_construction')
  assert.equal(r1.building.constructionProgress, 0)
  assert.equal(r1.site.status, 'WAITING_WORKERS')
  assert.equal(
    getBuildingAtTile(r1.state, spot1.x, spot1.y)?.id,
    r1.building.id,
  )
  assert.ok(r1.events.some((e) => e.type === 'BUILDING_PLACED'))
  assert.ok(r1.events.some((e) => e.type === 'RESOURCE_BALANCE_CHANGED'))
  assert.ok(r1.events.some((e) => e.type === 'CONSTRUCTION_PLANNED'))

  // Repeated placement creates a distinct unique ID; housing stays 6 until completed
  const spot2 = findValidSpot(r1.state, 'straw_house')
  assert.ok(spot2, 'must find valid straw_house spot')
  const r2 = placeBuilding(
    r1.state,
    { definitionId: 'straw_house', x: spot2.x, y: spot2.y, rotation: 180 },
    catalogs,
    constructionConfig,
  )
  assert.equal(r2.ok, true)
  assert.notEqual(r2.building.id, r1.building.id)
  assert.equal(r2.state.housingCapacity, 6)
  assert.equal(getResourceBalance(r2.state.resources, 'wood'), 50 - 10)
  assert.equal(getResourceBalance(r2.state.resources, 'bamboo'), 28 - 4)
})

test('placement validation catches out-of-bounds, overlap, terrain, natural object, deposit, cost, locked and unsupported', () => {
  const state = makeVillage('validation-test')
  const before = structuredClone(state)

  // Out of bounds on negative, right and bottom edges
  for (const pos of [
    { x: -1, y: 0 },
    { x: state.world.width - 1, y: 0 },
    { x: 0, y: state.world.height - 1 },
  ]) {
    const errs = validateBuildingPlacement(
      state,
      { definitionId: 'straw_house', x: pos.x, y: pos.y },
      catalogs,
    )
    assert.ok(errs.some((e) => e.code === 'OUT_OF_BOUNDS'))
  }

  // Overlap with existing starting building
  const existing = getAllBuildings(state)[0]
  const overlapRes = placeBuilding(
    state,
    { definitionId: 'well', x: existing.x, y: existing.y },
    catalogs,
  )
  assert.equal(overlapRes.ok, false)
  assert.ok(overlapRes.errors.some((e) => e.code === 'OCCUPIED_TILE'))
  assert.ok(
    overlapRes.events.some((e) => e.type === 'BUILDING_PLACEMENT_FAILED'),
  )
  // Failed placement does not mutate state or deduct resources
  assert.deepEqual(state, before)

  // Invalid terrain: house on deep_water
  const waterTile = state.world.tiles.find((t) => t.terrainId === 'deep_water')
  assert.ok(waterTile)
  const waterErrs = validateBuildingPlacement(
    state,
    { definitionId: 'straw_house', x: waterTile.x, y: waterTile.y },
    catalogs,
  )
  assert.ok(waterErrs.some((e) => e.code === 'INVALID_TERRAIN'))

  // Natural object collision (blocking tree/boulder)
  const blockingObj = Object.values(state.world.objects).find((o) => o.blocking)
  assert.ok(blockingObj)
  const objErrs = validateBuildingPlacement(
    state,
    { definitionId: 'straw_house', x: blockingObj.x, y: blockingObj.y },
    catalogs,
  )
  assert.ok(objErrs.some((e) => e.code === 'BLOCKED_BY_NATURAL_OBJECT'))

  // Protected resource deposit collision
  const deposit = Object.values(state.world.deposits).find(
    (d) => d.resourceId === 'stone' || d.resourceId === 'clay',
  )
  assert.ok(deposit)
  const depErrs = validateBuildingPlacement(
    state,
    { definitionId: 'straw_house', x: deposit.x, y: deposit.y },
    catalogs,
  )
  assert.ok(depErrs.some((e) => e.code === 'PROTECTED_RESOURCE'))

  // Locked MVP building (level 2 rice_mill when villageLevel is 1)
  const lockedErrs = validateBuildingPlacement(
    state,
    { definitionId: 'rice_mill', x: 0, y: 0 },
    catalogs,
  )
  assert.ok(lockedErrs.some((e) => e.code === 'BUILDING_LOCKED'))

  // Unsupported future building + technology required
  const futureErrs = validateBuildingPlacement(
    state,
    { definitionId: 'power_station', x: 0, y: 0 },
    catalogs,
  )
  assert.ok(futureErrs.some((e) => e.code === 'UNSUPPORTED_BUILDING'))
  assert.ok(futureErrs.some((e) => e.code === 'TECHNOLOGY_REQUIRED'))

  // Insufficient resources
  const poorState = { ...state, resources: { wood: 1, bamboo: 0, stone: 0 } }
  const spot = findValidSpot(state, 'straw_house')
  assert.ok(spot)
  const poorRes = placeBuilding(
    poorState,
    { definitionId: 'straw_house', x: spot.x, y: spot.y },
    catalogs,
  )
  assert.equal(poorRes.ok, false)
  assert.ok(poorRes.errors.some((e) => e.code === 'INSUFFICIENT_RESOURCES'))
})

test('demolition removes building, frees occupancy, updates capacities without refund, and protects minimum housing/storage', () => {
  const initial = makeVillage('demolish-test')
  const startingHouse = getBuildingsByDefinition(initial, 'straw_house')[0]
  const startingStore = getBuildingsByDefinition(initial, 'storehouse')[0]

  // Cannot demolish starting house if housing would drop below population (6 - 3 < 5)
  const blockedHouse = demolishBuilding(
    initial,
    { instanceId: startingHouse.id },
    catalogs,
  )
  assert.equal(blockedHouse.ok, false)
  assert.equal(blockedHouse.error, 'PROTECTED_STARTING_HOUSING')

  // Cannot demolish sole storehouse
  const blockedStore = demolishBuilding(
    initial,
    { instanceId: startingStore.id },
    catalogs,
  )
  assert.equal(blockedStore.ok, false)
  assert.equal(blockedStore.error, 'PROTECTED_STARTING_STORAGE')

  // Place a new straw_house, complete its construction (housing 6 -> 9), then demolish it
  const spot = findValidSpot(initial, 'straw_house')
  assert.ok(spot)
  const placed = placeBuilding(
    initial,
    { definitionId: 'straw_house', x: spot.x, y: spot.y },
    catalogs,
    constructionConfig,
  )
  assert.equal(placed.ok, true)
  const woodAfterPlace = getResourceBalance(placed.state.resources, 'wood')
  const assigned = assignConstructionWorkers(placed.state, placed.site.id, 2)
  assert.equal(assigned.ok, true)
  let builtState = assigned.state
  for (let i = 0; i < 60; i++) {
    builtState = stepVillageTick(
      builtState,
      gameConfig,
      catalogs,
      constructionConfig,
    ).state
  }
  assert.equal(builtState.housingCapacity, 9)

  const demolished = demolishBuilding(
    builtState,
    { instanceId: placed.building.id },
    catalogs,
  )
  assert.equal(demolished.ok, true)
  assert.equal(demolished.state.housingCapacity, 6)
  assert.equal(getBuildingById(demolished.state, placed.building.id), undefined)
  assert.equal(getBuildingAtTile(demolished.state, spot.x, spot.y), undefined)
  assert.equal(
    tileAt(demolished.state.world, spot.x, spot.y)?.buildingId,
    undefined,
  )
  // No resource refund in Phase 2.1
  assert.equal(
    getResourceBalance(demolished.state.resources, 'wood'),
    woodAfterPlace,
  )
  assert.ok(demolished.events.some((e) => e.type === 'BUILDING_DEMOLISHED'))
  assert.ok(
    demolished.events.some((e) => e.type === 'HOUSING_CAPACITY_CHANGED'),
  )

  // Freed tiles can immediately accept a new building
  const rePlaced = placeBuilding(
    demolished.state,
    { definitionId: 'straw_house', x: spot.x, y: spot.y },
    catalogs,
  )
  assert.equal(rePlaced.ok, true)
})

test('world regeneration resets building registry, occupancy and starting resources cleanly', () => {
  const v1 = makeVillage('regen-a', 32)
  const spot = findValidSpot(v1, 'well')
  assert.ok(spot)
  const afterBuild = placeBuilding(
    v1,
    { definitionId: 'well', x: spot.x, y: spot.y },
    catalogs,
  )
  assert.equal(afterBuild.ok, true)
  assert.equal(getBuildingCount(afterBuild.state), 4)

  const v2 = makeVillage('regen-b', 48)
  assert.equal(getBuildingCount(v2), 3)
  assert.equal(v2.world.width, 48)
  assert.equal(getResourceBalance(v2.resources, 'stone'), 30)
  assert.equal(v2.housingCapacity, 6)
  assert.equal(v2.storageCapacity, 400)
})
