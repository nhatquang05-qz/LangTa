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
  advanceSimulationTime,
  assignConstructionWorkers,
  autoAssignConstructionWorkforce,
  calculateCancellationRefund,
  cancelConstruction,
  canTransitionConstructionStatus,
  createVillageState,
  estimateRemainingTicks,
  generateWorld,
  getActiveConstructionSites,
  getAvailableWorkforce,
  getBuildingAtTile,
  getConstructionSiteById,
  getConstructionSummary,
  getResourceBalance,
  getTotalAssignedWorkforce,
  pauseConstruction,
  placeBuilding,
  resumeConstruction,
  setConstructionPriority,
  setGamePaused,
  setGameSpeed,
  stepVillageTick,
  tileAt,
  validateBuildingPlacement,
} from '@langta/simulation'

function makeVillage(seed = 'const-seed') {
  const result = generateWorld(seed, {
    catalogs,
    scenario: startingScenario,
    config: worldGenerationConfig,
  })
  assert.ok(result.ok)
  return createVillageState(result.world, catalogs, startingScenario)
}

function findValidSpot(state, definitionId) {
  for (let y = 0; y < state.world.height; y++) {
    for (let x = 0; x < state.world.width; x++) {
      const errors = validateBuildingPlacement(
        state,
        { definitionId, x, y },
        catalogs,
      )
      if (errors.length === 0) return { x, y }
    }
  }
  return null
}

test('construction state machine enforces valid transitions and blocks invalid ones', () => {
  assert.equal(
    canTransitionConstructionStatus('PLANNED', 'WAITING_MATERIALS'),
    true,
  )
  assert.equal(
    canTransitionConstructionStatus('WAITING_WORKERS', 'UNDER_CONSTRUCTION'),
    true,
  )
  assert.equal(
    canTransitionConstructionStatus('UNDER_CONSTRUCTION', 'PAUSED'),
    true,
  )
  assert.equal(
    canTransitionConstructionStatus('PAUSED', 'WAITING_WORKERS'),
    true,
  )
  assert.equal(
    canTransitionConstructionStatus('UNDER_CONSTRUCTION', 'COMPLETED'),
    true,
  )
  assert.equal(
    canTransitionConstructionStatus('COMPLETED', 'UNDER_CONSTRUCTION'),
    false,
  )
  assert.equal(
    canTransitionConstructionStatus('CANCELLED', 'UNDER_CONSTRUCTION'),
    false,
  )
  assert.equal(canTransitionConstructionStatus('CANCELLED', 'PAUSED'), false)
})

test('placement reserves and delivers materials once, occupies tiles, and delays housing/storage activation until completion', () => {
  const v0 = makeVillage('const-complete')
  const spot = findValidSpot(v0, 'straw_house')
  assert.ok(spot)
  const placed = placeBuilding(
    v0,
    { definitionId: 'straw_house', x: spot.x, y: spot.y },
    catalogs,
    constructionConfig,
  )
  assert.equal(placed.ok, true)
  assert.equal(placed.building.status, 'under_construction')
  assert.equal(placed.site.status, 'WAITING_WORKERS')
  assert.equal(placed.state.housingCapacity, 6)
  assert.equal(getResourceBalance(placed.state.resources, 'wood'), 40)
  assert.equal(getResourceBalance(placed.state.resources, 'bamboo'), 26)
  // Cannot place overlapping building on active construction site
  const overlap = placeBuilding(
    placed.state,
    { definitionId: 'well', x: spot.x, y: spot.y },
    catalogs,
    constructionConfig,
  )
  assert.equal(overlap.ok, false)
  assert.ok(overlap.errors.some((e) => e.code === 'OCCUPIED_TILE'))

  // With 0 workers, ticking does not advance progress
  const idleTick = stepVillageTick(
    placed.state,
    gameConfig,
    catalogs,
    constructionConfig,
  )
  assert.equal(
    getConstructionSiteById(idleTick.state, placed.site.id)?.completedWork,
    0,
  )

  // Assign 2 workers -> UNDER_CONSTRUCTION -> completes in 60 ticks (120 work / 2)
  const assigned = assignConstructionWorkers(placed.state, placed.site.id, 2)
  assert.equal(assigned.ok, true)
  assert.equal(assigned.site.status, 'UNDER_CONSTRUCTION')
  assert.equal(estimateRemainingTicks(assigned.site, constructionConfig), 60)

  let current = assigned.state
  let completedEvents = 0
  for (let i = 0; i < 65; i++) {
    const step = stepVillageTick(
      current,
      gameConfig,
      catalogs,
      constructionConfig,
    )
    current = step.state
    completedEvents += step.events.filter(
      (e) => e.type === 'BUILDING_COMPLETED',
    ).length
  }

  // Completed exactly once, no extra deduction, housing activated, workers released
  assert.equal(completedEvents, 1)
  assert.equal(current.buildings[placed.building.id]?.status, 'completed')
  assert.equal(current.buildings[placed.building.id]?.constructionProgress, 1)
  assert.equal(current.constructionSites[placed.site.id]?.status, 'COMPLETED')
  assert.equal(current.housingCapacity, 9)
  assert.equal(getTotalAssignedWorkforce(current), 0)
  assert.equal(getResourceBalance(current.resources, 'wood'), 40)

  // Completed site cannot accept workers or be cancelled
  assert.equal(assignConstructionWorkers(current, placed.site.id, 1).ok, false)
  assert.equal(
    cancelConstruction(current, placed.site.id, constructionConfig).ok,
    false,
  )
})

test('storage capacity activates only when storehouse construction completes', () => {
  const v0 = makeVillage('const-storage')
  const spot = findValidSpot(v0, 'storehouse')
  assert.ok(spot)
  const placed = placeBuilding(
    v0,
    { definitionId: 'storehouse', x: spot.x, y: spot.y },
    catalogs,
    constructionConfig,
  )
  assert.equal(placed.ok, true)
  assert.equal(placed.state.storageCapacity, 400)
  const assigned = assignConstructionWorkers(placed.state, placed.site.id, 1)
  assert.equal(assigned.ok, true)
  let s = assigned.state
  for (let i = 0; i < 120; i++) {
    s = stepVillageTick(s, gameConfig, catalogs, constructionConfig).state
  }
  assert.equal(s.storageCapacity, 800)
})

test('workforce pool limits, worker capacity, priority sorting and auto-assignment', () => {
  let state = makeVillage('const-pool')
  const spots = []
  for (let i = 0; i < 3; i++) {
    const spot = findValidSpot(state, 'well')
    assert.ok(spot)
    const res = placeBuilding(
      state,
      { definitionId: 'well', x: spot.x, y: spot.y },
      catalogs,
      constructionConfig,
    )
    assert.equal(res.ok, true)
    spots.push(res.site.id)
    state = res.state
  }

  // Exceeding site worker capacity fails
  const overCap = assignConstructionWorkers(state, spots[0], 99)
  assert.equal(overCap.ok, false)
  assert.equal(overCap.error.code, 'EXCEEDS_WORKER_CAPACITY')

  // Raise third site to URGENT -> should sort first and receive workers first in auto-assign
  const prio = setConstructionPriority(state, spots[2], 'URGENT')
  assert.equal(prio.ok, true)
  state = prio.state
  const ordered = getActiveConstructionSites(state)
  assert.equal(ordered[0].id, spots[2])

  const auto = autoAssignConstructionWorkforce(state)
  state = auto.state
  // Pool is 5 workers across 3 sites with capacity 2 each -> 2 + 2 + 1 = 5
  assert.equal(getTotalAssignedWorkforce(state), 5)
  assert.equal(getAvailableWorkforce(state), 0)
  assert.equal(state.constructionSites[spots[2]].assignedWorkers, 2)
  assert.equal(state.constructionSites[spots[0]].assignedWorkers, 2)
  assert.equal(state.constructionSites[spots[1]].assignedWorkers, 1)

  // Cannot exceed workforce pool on third site
  const overPool = assignConstructionWorkers(state, spots[1], 2)
  assert.equal(overPool.ok, false)
  assert.equal(overPool.error.code, 'INSUFFICIENT_WORKFORCE_POOL')

  const summary = getConstructionSummary(state)
  assert.equal(summary.activeSites, 3)
  assert.equal(summary.underConstruction, 3)
  assert.equal(summary.assignedWorkforce, 5)
  assert.equal(summary.availableWorkforce, 0)
})

test('pause and resume preserve progress and occupancy while releasing workers without re-deducting resources', () => {
  const v0 = makeVillage('const-pause')
  const spot = findValidSpot(v0, 'straw_house')
  assert.ok(spot)
  const placed = placeBuilding(
    v0,
    { definitionId: 'straw_house', x: spot.x, y: spot.y },
    catalogs,
    constructionConfig,
  )
  assert.equal(placed.ok, true)
  let s = assignConstructionWorkers(placed.state, placed.site.id, 2).state
  for (let i = 0; i < 10; i++) {
    s = stepVillageTick(s, gameConfig, catalogs, constructionConfig).state
  }
  assert.equal(s.constructionSites[placed.site.id].completedWork, 20)
  const woodBeforePause = getResourceBalance(s.resources, 'wood')

  const paused = pauseConstruction(s, placed.site.id)
  assert.equal(paused.ok, true)
  assert.equal(paused.site.status, 'PAUSED')
  assert.equal(paused.site.assignedWorkers, 0)
  assert.equal(paused.site.completedWork, 20)
  assert.equal(
    getBuildingAtTile(paused.state, spot.x, spot.y)?.id,
    placed.building.id,
  )

  // Ticking while site is paused does not advance work
  const afterTick = stepVillageTick(
    paused.state,
    gameConfig,
    catalogs,
    constructionConfig,
  ).state
  assert.equal(afterTick.constructionSites[placed.site.id].completedWork, 20)

  // Resume restores WAITING_WORKERS with same progress and no extra resource deduction
  const resumed = resumeConstruction(afterTick, placed.site.id)
  assert.equal(resumed.ok, true)
  assert.equal(resumed.site.status, 'WAITING_WORKERS')
  assert.equal(resumed.site.completedWork, 20)
  assert.equal(
    getResourceBalance(resumed.state.resources, 'wood'),
    woodBeforePause,
  )
})

test('cancellation refunds unused materials proportionally, frees occupancy, and prevents double refund', () => {
  // Exact balance policy check: 40 wood @ 25% progress -> 10 consumed, 30 refunded
  const sampleRefund = calculateCancellationRefund(
    {
      id: 'site_x',
      buildingId: 'building_x',
      definitionId: 'straw_house',
      status: 'UNDER_CONSTRUCTION',
      priority: 'NORMAL',
      materials: [
        {
          resourceId: 'wood',
          required: 40,
          reserved: 40,
          delivered: 40,
          consumed: 0,
        },
      ],
      requiredWork: 100,
      completedWork: 25,
      workerCapacity: 2,
      assignedWorkers: 1,
      paused: false,
      createdAtTick: 0,
      startedAtTick: 0,
      completedAtTick: null,
      cancellationReason: null,
    },
    constructionConfig,
  )
  assert.deepEqual(sampleRefund.consumed, { wood: 10 })
  assert.deepEqual(sampleRefund.refunded, { wood: 30 })

  const v0 = makeVillage('const-cancel')
  const spot = findValidSpot(v0, 'straw_house')
  assert.ok(spot)
  const placed = placeBuilding(
    v0,
    { definitionId: 'straw_house', x: spot.x, y: spot.y },
    catalogs,
    constructionConfig,
  )
  assert.equal(placed.ok, true)
  // Advance 30 work / 120 = 25% -> wood cost 10 -> floor(2.5)=2 consumed, 8 refunded; bamboo cost 4 -> floor(1)=1 consumed, 3 refunded
  let s = assignConstructionWorkers(placed.state, placed.site.id, 2).state
  for (let i = 0; i < 15; i++) {
    s = stepVillageTick(s, gameConfig, catalogs, constructionConfig).state
  }
  assert.equal(s.constructionSites[placed.site.id].completedWork, 30)

  const cancelled = cancelConstruction(s, placed.site.id, constructionConfig)
  assert.equal(cancelled.ok, true)
  assert.deepEqual(cancelled.refunded, { wood: 8, bamboo: 3 })
  assert.equal(getResourceBalance(cancelled.state.resources, 'wood'), 40 + 8)
  assert.equal(getResourceBalance(cancelled.state.resources, 'bamboo'), 26 + 3)
  assert.equal(getTotalAssignedWorkforce(cancelled.state), 0)
  assert.equal(getBuildingAtTile(cancelled.state, spot.x, spot.y), undefined)
  assert.equal(
    tileAt(cancelled.state.world, spot.x, spot.y)?.buildingId,
    undefined,
  )

  // Duplicate cancellation is rejected and never refunds twice
  const again = cancelConstruction(
    cancelled.state,
    placed.site.id,
    constructionConfig,
  )
  assert.equal(again.ok, false)
  assert.equal(again.error.code, 'ALREADY_CANCELLED')
})

test('fixed timestep, game speed, catch-up cap, game pause and determinism', () => {
  const runScenario = () => {
    const v0 = makeVillage('const-det')
    const spot = findValidSpot(v0, 'well')
    const placed = placeBuilding(
      v0,
      { definitionId: 'well', x: spot.x, y: spot.y },
      catalogs,
      constructionConfig,
    )
    const assigned = assignConstructionWorkers(placed.state, placed.site.id, 2)
    const fast = setGameSpeed(assigned.state, 5, constructionConfig)
    // 1000ms real at 5x -> 5 ticks -> 10 work units
    const step = advanceSimulationTime(
      fast,
      1000,
      0,
      gameConfig,
      catalogs,
      constructionConfig,
    )
    assert.equal(step.ticksExecuted, 5)
    assert.equal(step.state.constructionSites[placed.site.id].completedWork, 10)

    // Catch-up cap prevents browser freeze on huge deltaMs (e.g. 60 seconds)
    const capped = advanceSimulationTime(
      step.state,
      60000,
      0,
      gameConfig,
      catalogs,
      constructionConfig,
    )
    assert.equal(
      capped.ticksExecuted,
      constructionConfig.maxCatchUpTicksPerFrame,
    )

    // Pausing game halts simulation without altering site status
    const pausedGame = setGamePaused(capped.state, true)
    const noStep = advanceSimulationTime(
      pausedGame,
      5000,
      0,
      gameConfig,
      catalogs,
      constructionConfig,
    )
    assert.equal(noStep.ticksExecuted, 0)
    assert.equal(
      noStep.state.constructionSites[placed.site.id].status,
      'UNDER_CONSTRUCTION',
    )
    return noStep.state
  }

  assert.deepEqual(runScenario(), runScenario())
})
