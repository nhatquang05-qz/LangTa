import test from 'node:test'
import assert from 'node:assert/strict'
import {
  catalogs,
  startingScenario,
  worldGenerationConfig,
  villagerDataBundle,
} from '@langta/game-data'
import {
  generateWorld,
  initializeLandExpansion,
  createVillageState,
  expandLand,
  isLandUnlocked,
  requestTerraform,
  requestGatherNaturalObject,
  validateBuildingPlacement,
  createSaveSnapshot,
  restoreVillageFromSnapshot,
  stepFarmingSystem,
  ensureFarmForBuilding,
} from '@langta/simulation'

function village() {
  const generated = generateWorld('expansion-test', {
    catalogs,
    scenario: startingScenario,
    config: { ...worldGenerationConfig, width: 128, height: 128 },
  })
  assert.ok(generated.ok)
  return createVillageState(
    initializeLandExpansion(generated.world, 32),
    catalogs,
    startingScenario,
    villagerDataBundle,
  )
}

test('Locked land blocks placement, gathering, navigation and terraforming; expansion preserves resources and persists', () => {
  const state = village(),
    world = state.world
  assert.equal(world.unlockedBounds.width, 32)
  assert.equal(world.unlockedBounds.height, 32)
  assert.ok(
    Object.keys(world.dormantObjects).length >
      Object.keys(world.objects).length,
  )
  const locked = Object.values(world.dormantObjects)[0]
  assert.equal(isLandUnlocked(world, locked.x, locked.y), false)
  assert.equal(
    state.navigation.cells[locked.y * world.width + locked.x].walkable,
    false,
  )
  assert.equal(requestGatherNaturalObject(state, locked.id).ok, false)
  assert.equal(requestTerraform(state, 'level_ground', locked).ok, false)
  assert.ok(
    validateBuildingPlacement(
      state,
      { definitionId: 'straw_house', x: locked.x, y: locked.y },
      catalogs,
    ).some((e) => e.code === 'OUT_OF_BOUNDS'),
  )
  assert.equal(expandLand(state, catalogs.terrain, 32, 3), state)
  const expanded = expandLand(
    { ...state, villageLevel: 3 },
    catalogs.terrain,
    32,
    3,
  )
  assert.ok(expanded.world.unlockedBounds.width > 32)
  assert.equal(
    Object.keys(expanded.world.objects).length +
      Object.keys(expanded.world.dormantObjects).length,
    Object.keys(world.objects).length +
      Object.keys(world.dormantObjects).length,
  )
  const snapshot = createSaveSnapshot(expanded, {
    worldId: 'land',
    worldName: 'Land',
    saveRevision: 1,
    saveType: 'autosave',
  })
  assert.equal(snapshot.state.navigation.cells.length, 0)
  const restored = restoreVillageFromSnapshot(snapshot, catalogs)
  assert.ok(restored.ok)
  assert.deepEqual(
    restored.state.world.unlockedBounds,
    expanded.world.unlockedBounds,
  )
  assert.deepEqual(restored.state.resources, expanded.resources)
  assert.equal(restored.state.navigation.cells.length, 128 * 128)
})

test('Free road conversion is immediate and conservative; water cannot become free ground', () => {
  const state = village()
  const tile = state.world.tiles.find(
    (t) =>
      isLandUnlocked(state.world, t.x, t.y) &&
      t.terrainId === 'grass' &&
      !t.naturalObjectId &&
      !t.depositId &&
      !t.buildingId &&
      !Object.values(state.villagers).some(
        (v) => v.position.x === t.x && v.position.y === t.y,
      ),
  )
  const road = requestTerraform(state, 'build_dirt_road', tile)
  assert.ok(road.ok)
  assert.equal(
    road.state.world.tiles[tile.y * state.world.width + tile.x].terrainId,
    'dirt',
  )
  const ground = requestTerraform(road.state, 'level_ground', tile)
  assert.ok(ground.ok)
  assert.deepEqual(ground.state.resources, state.resources)
  assert.deepEqual(ground.state.terraformOrders, state.terraformOrders)
  const water = state.world.tiles.find(
    (t) => isLandUnlocked(state.world, t.x, t.y) && t.waterBody,
  )
  if (water)
    assert.equal(requestTerraform(state, 'level_ground', water).ok, false)
})

test('Vegetables grow in 60 fixed ticks regardless of legacy moisture, with no imaginary harvest', () => {
  let state = village()
  const id = Object.keys(state.buildings)[0]
  state = {
    ...state,
    buildings: {
      ...state.buildings,
      [id]: { ...state.buildings[id], definitionId: 'vegetable_garden' },
    },
  }
  state = ensureFarmForBuilding(state, id)
  const farm = Object.values(state.farms)[0]
  state = {
    ...state,
    farms: {
      [farm.id]: {
        ...farm,
        state: 'PLANTED',
        soilMoisture: 0,
        soilFertility: 0,
      },
    },
  }
  for (let i = 0; i < 61; i++)
    state = stepFarmingSystem(state, catalogs.crops, catalogs.resources).state
  assert.equal(state.farms[farm.id].state, 'READY_TO_HARVEST')
  assert.equal(state.farms[farm.id].totalHarvests, 0)
  assert.equal(
    state.inventories[farm.outputInventoryId].items.vegetables ?? 0,
    0,
  )
})
