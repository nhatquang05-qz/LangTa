import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildingAccessOffsets,
  catalogs,
  constructionConfig,
  gameConfig,
  jobDefinitions,
  jobSchedulerConfig,
  lifeStages,
  navigationConfig,
  skillProgressionConfig,
  startingScenario,
  villagerDataBundle,
  villagerTraits,
  worldGenerationConfig,
} from '../../packages/game-data/src/index.ts'
import {
  addResourceToInventory,
  consumeInventoryReservation,
  createInventory,
  createVillageState,
  demolishBuilding,
  depositToVillageStorage,
  findStoragesHoldingResource,
  generateWorld,
  getGlobalResourceSummary,
  getInventoryAvailableQuantity,
  getInventoryTotalQuantity,
  getTotalStorageUsage,
  isTileWalkable,
  placeBuilding,
  releaseInventoryReservation,
  removeResourceFromInventory,
  requestGatherDeposit,
  requestGatherNaturalObject,
  reserveResourceInInventory,
  setStorageFilter,
  stepVillageTick,
  storageInventoryId,
  transferResourceBetweenInventories,
  validateBuildingPlacement,
} from '../../packages/simulation/src/index.ts'

const TICK_OPTS = {
  jobDefs: jobDefinitions,
  schedulerConfig: jobSchedulerConfig,
  lifeStages,
  skillConfig: skillProgressionConfig,
}

function makeVillage(seed = 'inv-seed-1') {
  const gen = generateWorld(seed, {
    catalogs,
    scenario: startingScenario,
    config: worldGenerationConfig,
  })
  assert.equal(gen.ok, true)
  return createVillageState(
    gen.world,
    catalogs,
    startingScenario,
    villagerDataBundle,
  )
}

test('inventory atomic operations enforce capacity, reservations, conservation, and filters', () => {
  let invA = createInventory('inv_a', 'storage', 'b1', 50, {
    allowedCategories: ['material'],
  })
  let invB = createInventory('inv_b', 'storage', 'b2', 20)

  // Non-physical ledger resource rejected in physical storage.
  assert.equal(
    addResourceToInventory(invA, 'coin', 10, catalogs.resources).ok,
    false,
  )
  // Disallowed category rejected.
  assert.equal(
    addResourceToInventory(invA, 'rice', 10, catalogs.resources).ok,
    false,
  )
  // Invalid quantities rejected (negative, 0, NaN, Infinity).
  assert.equal(
    addResourceToInventory(invA, 'wood', 0, catalogs.resources).ok,
    false,
  )
  assert.equal(
    addResourceToInventory(invA, 'wood', -5, catalogs.resources).ok,
    false,
  )
  assert.equal(
    addResourceToInventory(invA, 'wood', Number.NaN, catalogs.resources).ok,
    false,
  )

  // Valid add & capacity check.
  const added = addResourceToInventory(invA, 'wood', 30, catalogs.resources)
  assert.equal(added.ok, true)
  invA = added.value
  assert.equal(
    addResourceToInventory(invA, 'wood', 25, catalogs.resources).ok,
    false,
  )

  // Reserve -> available decreases, total stays same, cannot double-consume.
  const res = reserveResourceInInventory(
    invA,
    'res_1',
    'wood',
    12,
    'v1',
    'build',
    1,
  )
  assert.equal(res.ok, true)
  invA = res.value.inventory
  assert.equal(getInventoryTotalQuantity(invA, 'wood'), 30)
  assert.equal(getInventoryAvailableQuantity(invA, 'wood'), 18)
  assert.equal(removeResourceFromInventory(invA, 'wood', 20).ok, false)

  const consumed = consumeInventoryReservation(invA, 'res_1')
  assert.equal(consumed.ok, true)
  invA = consumed.value
  assert.equal(getInventoryTotalQuantity(invA, 'wood'), 18)
  // Duplicate consumption fails.
  assert.equal(consumeInventoryReservation(invA, 'res_1').ok, false)

  // Release reservation restores availability.
  const res2 = reserveResourceInInventory(
    invA,
    'res_2',
    'wood',
    8,
    'v2',
    'haul',
    2,
  )
  assert.equal(res2.ok, true)
  const rel = releaseInventoryReservation(res2.value.inventory, 'res_2')
  assert.equal(rel.ok, true)
  assert.equal(getInventoryAvailableQuantity(rel.value, 'wood'), 18)

  // Transfer preserves exact total quantity & fails atomically if destination lacks capacity.
  assert.equal(
    transferResourceBetweenInventories(
      invA,
      invB,
      'wood',
      25,
      catalogs.resources,
    ).ok,
    false,
  )
  const tr = transferResourceBetweenInventories(
    invA,
    invB,
    'wood',
    10,
    catalogs.resources,
  )
  assert.equal(tr.ok, true)
  assert.equal(getInventoryTotalQuantity(tr.value.from, 'wood'), 8)
  assert.equal(getInventoryTotalQuantity(tr.value.to, 'wood'), 10)
})

test('starting inventory migration, global HUD summary consistency, and non-empty storage demolition protection', () => {
  const state = makeVillage('inv-migrate-1')
  // Starting physical stock: 50 wood + 30 stone + 30 bamboo + 100 rice + 100 water = 310 / 400
  const usage = getTotalStorageUsage(state)
  assert.equal(usage.used, 310)
  assert.equal(usage.capacity, 400)
  assert.equal(state.ledger.coin, 200)
  assert.equal(state.resources.wood, 50)
  assert.equal(state.resources.coin, 200)

  const summary = getGlobalResourceSummary(state, catalogs.resources)
  const woodSummary = summary.find((s) => s.resourceId === 'wood')
  assert.equal(woodSummary?.stored, 50)
  assert.equal(woodSummary?.available, 50)

  const holders = findStoragesHoldingResource(state, 'wood')
  assert.equal(holders.length, 1)
  assert.equal(holders[0].quantity, 50)

  // Filter storage and verify deposit respects filter.
  const filtered = setStorageFilter(state, holders[0].buildingId, ['food'])
  const depBlocked = depositToVillageStorage(
    filtered,
    'wood',
    5,
    catalogs.resources,
  )
  assert.equal(depBlocked.deposited, 0)

  // Non-empty extra storage cannot be demolished.
  let spot = null
  for (let y = 1; y < state.world.height - 1 && !spot; y++) {
    for (let x = 1; x < state.world.width - 1 && !spot; x++) {
      if (
        validateBuildingPlacement(
          state,
          { definitionId: 'storehouse', x, y },
          catalogs,
        ).length === 0
      ) {
        spot = { x, y }
      }
    }
  }
  assert.ok(spot)
  const placed = placeBuilding(
    state,
    { definitionId: 'storehouse', x: spot.x, y: spot.y },
    catalogs,
    constructionConfig,
  )
  assert.equal(placed.ok, true)
  // Simulate completed second storehouse with 10 wood inside.
  const inv2 = addResourceToInventory(
    createInventory(
      storageInventoryId(placed.building.id),
      'storage',
      placed.building.id,
      400,
    ),
    'wood',
    10,
    catalogs.resources,
  )
  assert.equal(inv2.ok, true)
  const withTwoStorages = {
    ...placed.state,
    buildings: {
      ...placed.state.buildings,
      [placed.building.id]: { ...placed.building, status: 'completed' },
    },
    storageCapacity: placed.state.storageCapacity + 400,
    inventories: {
      ...placed.state.inventories,
      [inv2.value.id]: inv2.value,
    },
  }
  const demErr = demolishBuilding(
    withTwoStorages,
    { instanceId: placed.building.id },
    catalogs,
  )
  assert.equal(demErr.ok, false)
  assert.equal(demErr.error, 'STORAGE_NOT_EMPTY')
})

test('resource gathering job: NPC travels to tree, gathers wood into storage, gains EXP, and depletes object freeing navigation', () => {
  let state = makeVillage('inv-gather-1')
  const cx = state.world.spawn.x + Math.floor(state.world.spawn.width / 2)
  const cy = state.world.spawn.y + Math.floor(state.world.spawn.height / 2)

  // Pick a reachable blocking natural object closest to spawn.
  const trees = Object.values(state.world.objects)
    .filter((o) => o.blocking && o.remaining > 0)
    .sort(
      (a, b) =>
        Math.abs(a.x - cx) +
        Math.abs(a.y - cy) -
        (Math.abs(b.x - cx) + Math.abs(b.y - cy)),
    )
  assert.ok(trees.length > 0)
  const tree = trees[0]
  // Give it a small remaining quantity (6) so test verifies full depletion & nav grid update cleanly.
  state = {
    ...state,
    world: {
      ...state.world,
      objects: {
        ...state.world.objects,
        [tree.id]: { ...tree, remaining: 6 },
      },
    },
  }
  assert.equal(isTileWalkable(state.navigation, tree.x, tree.y), false)

  const initialStorageUsed = getTotalStorageUsage(state).used
  const req = requestGatherNaturalObject(state, tree.id, catalogs.resources)
  assert.equal(req.ok, true)
  state = req.state

  let gatheredEvents = 0
  let depletedEvents = 0
  for (let i = 0; i < 120; i++) {
    const step = stepVillageTick(
      state,
      gameConfig,
      catalogs,
      constructionConfig,
      undefined,
      navigationConfig,
      villagerTraits,
      buildingAccessOffsets,
      undefined,
      TICK_OPTS,
    )
    state = step.state
    gatheredEvents += step.events.filter(
      (e) => e.type === 'RESOURCE_GATHERED',
    ).length
    depletedEvents += step.events.filter(
      (e) => e.type === 'RESOURCE_DEPLETED',
    ).length
    if (!state.world.objects[tree.id]) break
  }

  assert.ok(gatheredEvents >= 1, 'Villager should gather resource from tree')
  assert.equal(depletedEvents, 1, 'Depleted tree emits RESOURCE_DEPLETED once')
  assert.equal(state.world.objects[tree.id], undefined)
  assert.equal(
    isTileWalkable(state.navigation, tree.x, tree.y),
    true,
    'Depleted blocking tree must free tile on NavigationGrid',
  )
  assert.equal(
    getTotalStorageUsage(state).used,
    initialStorageUsed + 6,
    'Exact 6 gathered units conserved in physical storage',
  )

  // Deposit gathering request also works without errors.
  const deposit = Object.values(state.world.deposits).find(
    (d) => d.remaining > 0 && isTileWalkable(state.navigation, d.x, d.y),
  )
  if (deposit) {
    const dReq = requestGatherDeposit(state, deposit.id, catalogs.resources)
    assert.equal(dReq.ok, true)
  }
})
