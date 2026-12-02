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
  cancelTransportRequest,
  createVillageState,
  gatheringToLogisticsHandler,
  generateWorld,
  getInventoryUsedCapacity,
  getLogisticsSummary,
  getTotalStorageUsage,
  placeBuilding,
  requestGatherNaturalObject,
  stepVillageTick,
  validateBuildingPlacement,
} from '../../packages/simulation/src/index.ts'

const LOGISTICS_TICK_OPTS = {
  jobDefs: jobDefinitions,
  schedulerConfig: jobSchedulerConfig,
  lifeStages,
  skillConfig: skillProgressionConfig,
  gatheringOutputHandler: gatheringToLogisticsHandler,
  enablePhysicalLogistics: true,
}

const PHYSICAL_CONSTRUCTION_CFG = {
  ...constructionConfig,
  instantMaterialDelivery: false,
}

function makeVillage(seed = 'log-seed-1') {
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

function totalPhysicalAcrossAllInventories(state, resourceId) {
  let sum = 0
  for (const inv of Object.values(state.inventories)) {
    sum += inv.items[resourceId] ?? 0
  }
  return sum
}

test('Scenario A full physical logistics integration: gather tree -> drop -> haul to storage -> place building -> haul to site -> build -> complete', () => {
  let state = makeVillage('log-e2e-1')
  const cx = state.world.spawn.x + Math.floor(state.world.spawn.width / 2)
  const cy = state.world.spawn.y + Math.floor(state.world.spawn.height / 2)

  // 1. Gather a nearby tree (remaining = 4) using physical logistics (creates drop + transport request).
  const tree = Object.values(state.world.objects)
    .filter((o) => o.blocking && o.remaining > 0)
    .sort(
      (a, b) =>
        Math.abs(a.x - cx) +
        Math.abs(a.y - cy) -
        (Math.abs(b.x - cx) + Math.abs(b.y - cy)),
    )[0]
  assert.ok(tree)
  state = {
    ...state,
    world: {
      ...state.world,
      objects: { ...state.world.objects, [tree.id]: { ...tree, remaining: 4 } },
    },
  }

  const initialUsed = getTotalStorageUsage(state).used
  const gReq = requestGatherNaturalObject(state, tree.id, catalogs.resources)
  assert.equal(gReq.ok, true)
  state = gReq.state

  let sawTransportPickup = false
  let sawTransportDeliver = false
  for (let i = 0; i < 160; i++) {
    const step = stepVillageTick(
      state,
      gameConfig,
      catalogs,
      PHYSICAL_CONSTRUCTION_CFG,
      undefined,
      navigationConfig,
      villagerTraits,
      buildingAccessOffsets,
      undefined,
      LOGISTICS_TICK_OPTS,
    )
    state = step.state
    if (step.events.some((e) => e.type === 'TRANSPORT_PICKED_UP')) {
      sawTransportPickup = true
    }
    if (step.events.some((e) => e.type === 'TRANSPORT_DELIVERED')) {
      sawTransportDeliver = true
    }
    if (getTotalStorageUsage(state).used >= initialUsed + 4) break
  }

  assert.equal(
    sawTransportPickup,
    true,
    'Transporter must physically pick up gathered drop',
  )
  assert.equal(
    sawTransportDeliver,
    true,
    'Transporter must physically deliver gathered wood to storage',
  )
  assert.equal(getTotalStorageUsage(state).used, initialUsed + 4)

  // 2. Place a well with instantMaterialDelivery: false -> materials are NOT delivered until transporters haul them!
  let spot = null
  let bestD = Infinity
  for (let y = 1; y < state.world.height - 1; y++) {
    for (let x = 1; x < state.world.width - 1; x++) {
      const d = Math.abs(x - cx) + Math.abs(y - cy)
      if (d >= bestD) continue
      if (
        validateBuildingPlacement(
          state,
          { definitionId: 'well', x, y },
          catalogs,
        ).length === 0
      ) {
        spot = { x, y }
        bestD = d
      }
    }
  }
  assert.ok(spot)

  const placed = placeBuilding(
    state,
    { definitionId: 'well', x: spot.x, y: spot.y },
    catalogs,
    PHYSICAL_CONSTRUCTION_CFG,
  )
  assert.equal(placed.ok, true)
  assert.equal(placed.site.status, 'WAITING_MATERIALS')
  assert.equal(placed.site.materials[0].delivered, 0)
  state = placed.state

  // Run ticks: transporters haul 8 stone + 2 bamboo to site -> builders build -> well completes!
  for (let i = 0; i < 240; i++) {
    const step = stepVillageTick(
      state,
      gameConfig,
      catalogs,
      PHYSICAL_CONSTRUCTION_CFG,
      undefined,
      navigationConfig,
      villagerTraits,
      buildingAccessOffsets,
      undefined,
      LOGISTICS_TICK_OPTS,
    )
    state = step.state
    if (state.buildings[placed.building.id]?.status === 'completed') break
  }

  assert.equal(
    state.buildings[placed.building.id]?.status,
    'completed',
    'Well must complete via physical material hauling + real villager construction',
  )
  const summary = getLogisticsSummary(state)
  assert.ok(summary.completed >= 2)
})

test('cancelling active transport while carrying cargo recovers cargo cleanly as ResourceDrop with 100% conservation', () => {
  let state = makeVillage('log-cancel-1')
  const cx = state.world.spawn.x + Math.floor(state.world.spawn.width / 2)
  const cy = state.world.spawn.y + Math.floor(state.world.spawn.height / 2)

  let spot = null
  let bestD = Infinity
  for (let y = 1; y < state.world.height - 1; y++) {
    for (let x = 1; x < state.world.width - 1; x++) {
      const d = Math.abs(x - cx) + Math.abs(y - cy)
      if (d >= bestD || d < 4) continue
      if (
        validateBuildingPlacement(
          state,
          { definitionId: 'well', x, y },
          catalogs,
        ).length === 0
      ) {
        spot = { x, y }
        bestD = d
      }
    }
  }
  assert.ok(spot)

  const totalStoneBefore = totalPhysicalAcrossAllInventories(state, 'stone')
  const placed = placeBuilding(
    state,
    { definitionId: 'well', x: spot.x, y: spot.y },
    catalogs,
    PHYSICAL_CONSTRUCTION_CFG,
  )
  assert.equal(placed.ok, true)
  state = placed.state

  // Tick until a transporter picks up stone and is MOVING_TO_DESTINATION.
  let activeTrId = null
  for (let i = 0; i < 60; i++) {
    state = stepVillageTick(
      state,
      gameConfig,
      catalogs,
      PHYSICAL_CONSTRUCTION_CFG,
      undefined,
      navigationConfig,
      villagerTraits,
      buildingAccessOffsets,
      undefined,
      LOGISTICS_TICK_OPTS,
    ).state
    const moving = Object.values(state.transportRequests).find(
      (tr) =>
        tr.status === 'MOVING_TO_DESTINATION' && tr.resourceId === 'stone',
    )
    if (moving) {
      activeTrId = moving.id
      break
    }
  }
  assert.ok(activeTrId, 'Transporter should pick up stone')

  const cancelled = cancelTransportRequest(
    state,
    activeTrId,
    'Test cancel mid-transit',
    catalogs.resources,
  )
  state = cancelled.state

  // Exact stone conservation across storage + drops + cargo!
  const totalStoneAfter = totalPhysicalAcrossAllInventories(state, 'stone')
  assert.equal(totalStoneAfter, totalStoneBefore)
  // Villager cargo is empty, drop exists.
  const anyDrop = Object.values(state.resourceDrops).some(
    (d) => getInventoryUsedCapacity(state.inventories[d.inventoryId]) > 0,
  )
  assert.equal(anyDrop, true)
})
