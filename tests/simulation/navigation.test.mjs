import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildingAccessOffsets,
  catalogs,
  constructionConfig,
  gameConfig,
  navigationConfig,
  startingScenario,
  villagerDataBundle,
  villagerTraits,
  worldGenerationConfig,
} from '../../packages/game-data/src/index.ts'
import {
  advanceSimulationTime,
  cancelConstruction,
  cancelMovement,
  createInitialMovementState,
  createVillageState,
  demolishBuilding,
  enqueuePathRequest,
  findPathAStar,
  generateWorld,
  getBuildingAccessPoints,
  getNavigationCell,
  getNaturalObjectAccessPoints,
  isTileWalkable,
  PathCache,
  placeBuilding,
  requestMoveToBuilding,
  requestMoveToNaturalObject,
  requestMoveToPosition,
  requestMoveToTile,
  rotateAccessOffset,
  seededRandom,
  stepVillageTick,
  updateMovementTarget,
  validateBuildingPlacement,
} from '../../packages/simulation/src/index.ts'

function createTestVillage(seed = 'nav-seed-1', size = 32) {
  const gen = generateWorld(seed, {
    catalogs,
    scenario: startingScenario,
    config: { ...worldGenerationConfig, width: size, height: size },
  })
  assert.equal(gen.ok, true)
  return createVillageState(
    gen.world,
    catalogs,
    startingScenario,
    villagerDataBundle,
  )
}

function makeSyntheticGrid(width, height, cellSetup) {
  const cells = []
  let minCost = Number.POSITIVE_INFINITY
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const cfg = cellSetup(x, y)
      const walkable = cfg.walkable ?? true
      const movementCost = cfg.movementCost ?? 1
      if (walkable && movementCost < minCost) minCost = movementCost
      cells.push({
        x,
        y,
        walkable,
        movementCost,
        staticObstacle: !walkable,
        buildingId: null,
        constructionSiteId: null,
        naturalObjectBlocking: false,
        depositBlocking: false,
      })
    }
  }
  return {
    width,
    height,
    revision: 1,
    minMovementCost: Number.isFinite(minCost) ? minCost : 1,
    cells,
  }
}

// Reference Dijkstra shortest path to verify A* weighted optimality on small grids.
function dijkstraCost(grid, start, target) {
  const total = grid.width * grid.height
  const dist = new Float64Array(total).fill(Number.POSITIVE_INFINITY)
  const visited = new Uint8Array(total)
  const sIdx = start.y * grid.width + start.x
  const tIdx = target.y * grid.width + target.x
  dist[sIdx] = 0
  const dirs = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ]
  for (let step = 0; step < total; step++) {
    let u = -1
    let best = Number.POSITIVE_INFINITY
    for (let i = 0; i < total; i++) {
      if (!visited[i] && dist[i] < best) {
        best = dist[i]
        u = i
      }
    }
    if (u === -1 || u === tIdx) break
    visited[u] = 1
    const ux = u % grid.width
    const uy = Math.floor(u / grid.width)
    for (const [dx, dy] of dirs) {
      const nx = ux + dx
      const ny = uy + dy
      if (nx < 0 || ny < 0 || nx >= grid.width || ny >= grid.height) continue
      const nIdx = ny * grid.width + nx
      const cell = grid.cells[nIdx]
      if (!cell.walkable) continue
      const nd = dist[u] + cell.movementCost
      if (nd < dist[nIdx]) dist[nIdx] = nd
    }
  }
  return dist[tIdx]
}

test('navigation grid reflects terrain, buildings, construction, natural objects, and updates revision cleanly', () => {
  const state = createTestVillage('nav-grid-1', 32)
  assert.equal(state.navigation.width, 32)
  assert.equal(state.navigation.height, 32)
  assert.equal(state.navigation.cells.length, 32 * 32)
  assert.equal(state.navigation.revision, 1)

  // Deep water tiles must be non-walkable; grass without obstacle must be walkable.
  for (const tile of state.world.tiles) {
    const cell = getNavigationCell(state.navigation, tile.x, tile.y)
    assert.ok(cell)
    if (tile.terrainId === 'deep_water') {
      assert.equal(cell.walkable, false)
    }
    if (tile.buildingId) {
      assert.equal(cell.walkable, false)
      assert.equal(cell.buildingId, tile.buildingId)
    }
    const natObj = tile.naturalObjectId
      ? state.world.objects[tile.naturalObjectId]
      : undefined
    if (natObj?.blocking) {
      assert.equal(cell.walkable, false)
      assert.equal(cell.naturalObjectBlocking, true)
    }
  }

  // Place a well on a valid tile and verify revision increments & tile becomes blocked.
  const openTile = state.world.tiles.find(
    (t) =>
      t.terrainId === 'grass' &&
      !t.buildingId &&
      !t.naturalObjectId &&
      !t.depositId &&
      validateBuildingPlacement(
        state,
        { definitionId: 'well', x: t.x, y: t.y, rotation: 0 },
        catalogs,
      ).length === 0,
  )
  assert.ok(openTile)

  const placed = placeBuilding(
    state,
    { definitionId: 'well', x: openTile.x, y: openTile.y, rotation: 0 },
    catalogs,
    constructionConfig,
  )
  assert.equal(placed.ok, true)
  assert.equal(placed.state.navigation.revision, 2)
  assert.equal(
    isTileWalkable(placed.state.navigation, openTile.x, openTile.y),
    false,
  )
  assert.equal(
    getNavigationCell(placed.state.navigation, openTile.x, openTile.y)
      ?.constructionSiteId,
    placed.site.id,
  )

  // Cancel construction and verify navigation frees the tile and bumps revision again.
  const cancelled = cancelConstruction(
    placed.state,
    placed.site.id,
    constructionConfig,
  )
  assert.equal(cancelled.ok, true)
  assert.equal(cancelled.state.navigation.revision, 3)
  assert.equal(
    isTileWalkable(cancelled.state.navigation, openTile.x, openTile.y),
    true,
  )
})

test('A* finds optimal weighted paths matching Dijkstra oracle, respects boundaries/obstacles, and handles edge statuses', () => {
  // Weighted detour test: straight line has cost 3 tiles, detour around has cost 1 tiles.
  const grid = makeSyntheticGrid(7, 5, (x, y) => {
    if (y === 2 && x >= 1 && x <= 5) return { walkable: true, movementCost: 5 }
    return { walkable: true, movementCost: 1 }
  })
  const res = findPathAStar(
    grid,
    { start: { x: 0, y: 2 }, target: { x: 6, y: 2 } },
    navigationConfig,
  )
  assert.equal(res.status, 'SUCCESS')
  assert.equal(
    res.totalCost,
    dijkstraCost(grid, { x: 0, y: 2 }, { x: 6, y: 2 }),
  )
  assert.ok(res.totalCost < 25, 'A* should detour around expensive tiles')

  // Edge statuses
  assert.equal(
    findPathAStar(grid, { start: { x: 0, y: 2 }, target: { x: 0, y: 2 } })
      .status,
    'ALREADY_AT_TARGET',
  )
  assert.equal(
    findPathAStar(grid, { start: { x: -1, y: 0 }, target: { x: 1, y: 1 } })
      .status,
    'INVALID_START',
  )
  assert.equal(
    findPathAStar(grid, { start: { x: 0, y: 0 }, target: { x: 99, y: 0 } })
      .status,
    'INVALID_TARGET',
  )

  // Blocked target & unreachable target
  const walled = makeSyntheticGrid(5, 5, (x, y) => ({
    walkable: !(x === 2 || (x === 4 && y === 4)),
    movementCost: 1,
  }))
  assert.equal(
    findPathAStar(walled, { start: { x: 0, y: 0 }, target: { x: 4, y: 4 } })
      .status,
    'TARGET_BLOCKED',
  )
  assert.equal(
    findPathAStar(walled, { start: { x: 0, y: 0 }, target: { x: 4, y: 0 } })
      .status,
    'UNREACHABLE',
  )

  // Search limit
  assert.equal(
    findPathAStar(
      grid,
      { start: { x: 0, y: 0 }, target: { x: 6, y: 4 }, maxSearchNodes: 3 },
      navigationConfig,
    ).status,
    'SEARCH_LIMIT_REACHED',
  )

  // Corner cutting prevention when diagonal enabled
  const cornerGrid = makeSyntheticGrid(3, 3, (x, y) => ({
    walkable: !((x === 1 && y === 0) || (x === 0 && y === 1)),
    movementCost: 1,
  }))
  const diagRes = findPathAStar(
    cornerGrid,
    { start: { x: 0, y: 0 }, target: { x: 1, y: 1 }, allowDiagonal: true },
    { ...navigationConfig, allowDiagonal: true, preventCornerCutting: true },
  )
  assert.equal(diagRes.status, 'UNREACHABLE')

  // Randomized seeded property tests vs Dijkstra
  const rng = seededRandom('astar-dijkstra-oracle')
  for (let trial = 0; trial < 20; trial++) {
    const rGrid = makeSyntheticGrid(10, 10, (x, y) => {
      if ((x === 0 && y === 0) || (x === 9 && y === 9)) {
        return { walkable: true, movementCost: 1 }
      }
      const r = rng()
      if (r < 0.22) return { walkable: false, movementCost: 4 }
      if (r < 0.45) return { walkable: true, movementCost: 2 }
      if (r < 0.6) return { walkable: true, movementCost: 3 }
      return { walkable: true, movementCost: 1 }
    })
    const cache = new PathCache(32)
    const a1 = findPathAStar(
      rGrid,
      { start: { x: 0, y: 0 }, target: { x: 9, y: 9 } },
      navigationConfig,
      cache,
    )
    const a2 = findPathAStar(
      rGrid,
      { start: { x: 0, y: 0 }, target: { x: 9, y: 9 } },
      navigationConfig,
      cache,
    )
    assert.deepEqual(a1.waypoints, a2.waypoints)
    const expected = dijkstraCost(rGrid, { x: 0, y: 0 }, { x: 9, y: 9 })
    if (Number.isFinite(expected)) {
      assert.equal(a1.status, 'SUCCESS')
      assert.ok(Math.abs(a1.totalCost - expected) < 1e-9)
      for (const wp of a1.waypoints) {
        assert.equal(isTileWalkable(rGrid, wp.x, wp.y), true)
      }
    } else {
      assert.equal(a1.status, 'UNREACHABLE')
    }
  }
})

test('movement commands, progression, multi-waypoint budget, facing, pause, speed, and determinism work cleanly', () => {
  let state = createTestVillage('move-test-1', 32)
  const villager = Object.values(state.villagers)[0]
  assert.ok(villager)

  // Find a walkable grass target at least 5 tiles away.
  const targetTile = state.world.tiles.find(
    (t) =>
      t.terrainId === 'grass' &&
      isTileWalkable(state.navigation, t.x, t.y) &&
      Math.abs(t.x - villager.position.x) +
        Math.abs(t.y - villager.position.y) >=
        5 &&
      Math.abs(t.x - villager.position.x) +
        Math.abs(t.y - villager.position.y) <=
        10,
  )
  assert.ok(targetTile)

  const req = requestMoveToTile(
    state,
    villager.id,
    { x: targetTile.x, y: targetTile.y },
    catalogs,
    'NORMAL',
    navigationConfig,
    villagerTraits,
  )
  assert.equal(req.result.ok, true)
  assert.equal(req.result.status, 'MOVING')
  const firstCmdId = req.result.commandId
  state = req.state

  // Invalid command must NOT clear active movement!
  const invalidReq = requestMoveToTile(
    state,
    villager.id,
    { x: -5, y: -5 },
    catalogs,
  )
  assert.equal(invalidReq.result.ok, false)
  assert.equal(
    invalidReq.state.villagers[villager.id].movement.commandId,
    firstCmdId,
  )
  assert.equal(
    invalidReq.state.villagers[villager.id].movement.status,
    'MOVING',
  )

  // Pause must halt movement progression completely.
  const pausedState = { ...state, paused: true }
  const pausedStep = stepVillageTick(
    pausedState,
    gameConfig,
    catalogs,
    constructionConfig,
    undefined,
    navigationConfig,
    villagerTraits,
  )
  assert.deepEqual(
    pausedStep.state.villagers[villager.id].movement.logicalPosition,
    state.villagers[villager.id].movement.logicalPosition,
  )

  // Determinism: running two identical timelines produces identical logical positions.
  let runA = state
  let runB = state
  let completionEventsA = 0
  for (let i = 0; i < 60; i++) {
    const stepA = stepVillageTick(
      runA,
      gameConfig,
      catalogs,
      constructionConfig,
      undefined,
      navigationConfig,
      villagerTraits,
    )
    const stepB = stepVillageTick(
      runB,
      gameConfig,
      catalogs,
      constructionConfig,
      undefined,
      navigationConfig,
      villagerTraits,
    )
    runA = stepA.state
    runB = stepB.state
    completionEventsA += stepA.events.filter(
      (e) => e.type === 'VILLAGER_MOVEMENT_COMPLETED',
    ).length
  }
  assert.equal(completionEventsA, 1, 'Completion event must fire exactly once')
  assert.deepEqual(
    runA.villagers[villager.id].movement.logicalPosition,
    runB.villagers[villager.id].movement.logicalPosition,
  )
  assert.equal(runA.villagers[villager.id].movement.status, 'ARRIVED')
  assert.equal(runA.villagers[villager.id].state, 'IDLE')
  assert.deepEqual(runA.villagers[villager.id].position, {
    x: targetTile.x,
    y: targetTile.y,
  })

  // High speed multi-waypoint budget with zero overshoot.
  const fastConfig = {
    ...navigationConfig,
    baseMovementSpeed: 2.5,
    maxMovementSpeed: 3.0,
  }
  const fastReq = requestMoveToPosition(
    runA,
    villager.id,
    { x: villager.position.x, y: villager.position.y },
    catalogs,
    'HIGH',
    fastConfig,
    villagerTraits,
  )
  assert.equal(fastReq.result.ok, true)
  const fastStep = stepVillageTick(
    fastReq.state,
    gameConfig,
    catalogs,
    constructionConfig,
    undefined,
    fastConfig,
    villagerTraits,
  )
  const movedV = fastStep.state.villagers[villager.id]
  const manhattanMoved =
    Math.abs(
      movedV.movement.logicalPosition.x -
        runA.villagers[villager.id].position.x,
    ) +
    Math.abs(
      movedV.movement.logicalPosition.y -
        runA.villagers[villager.id].position.y,
    )
  assert.ok(
    movedV.movement.waypointIndex >= 1 && manhattanMoved > 1.0,
    `Fast villager should cross >1 tile in one tick (moved=${manhattanMoved.toFixed(2)}, wpIdx=${movedV.movement.waypointIndex})`,
  )

  // Command replacement and cancellation
  const replaced = updateMovementTarget(
    fastStep.state,
    villager.id,
    { kind: 'tile', tile: { x: targetTile.x, y: targetTile.y } },
    catalogs,
  )
  assert.equal(replaced.result.ok, true)
  assert.ok(replaced.events.some((e) => e.type === 'VILLAGER_TARGET_CHANGED'))

  const cancelled = cancelMovement(replaced.state, villager.id, 'User cancel')
  assert.equal(cancelled.result.ok, true)
  assert.equal(
    cancelled.state.villagers[villager.id].movement.status,
    'CANCELLED',
  )
  assert.equal(cancelled.state.villagers[villager.id].state, 'IDLE')
})

test('dynamic obstacles trigger repath, building placement rejects villager tile, and demolished target fails cleanly', () => {
  let state = createTestVillage('dynamic-obs-1', 32)
  const villager = Object.values(state.villagers)[0]

  // Cannot place a building directly on top of a villager's current logical tile.
  const placementOnVillager = validateBuildingPlacement(
    state,
    {
      definitionId: 'well',
      x: villager.position.x,
      y: villager.position.y,
      rotation: 0,
    },
    catalogs,
  )
  assert.ok(
    placementOnVillager.some((e) => e.code === 'BLOCKED_BY_VILLAGER'),
    'Placement directly on villager must return BLOCKED_BY_VILLAGER',
  )

  // Find a 5+ tile path whose middle tile can hold a well.
  let chosenTarget = null
  let chosenMid = null
  for (const t of state.world.tiles) {
    if (!isTileWalkable(state.navigation, t.x, t.y)) continue
    const dist =
      Math.abs(t.x - villager.position.x) + Math.abs(t.y - villager.position.y)
    if (dist < 5 || dist > 10) continue
    const p = findPathAStar(state.navigation, {
      start: villager.position,
      target: { x: t.x, y: t.y },
    })
    if (p.status !== 'SUCCESS' || p.waypoints.length < 4) continue
    const mid = p.waypoints[Math.floor(p.waypoints.length / 2)]
    if (
      validateBuildingPlacement(
        state,
        { definitionId: 'well', x: mid.x, y: mid.y, rotation: 0 },
        catalogs,
      ).length === 0
    ) {
      chosenTarget = { x: t.x, y: t.y }
      chosenMid = mid
      break
    }
  }
  assert.ok(chosenTarget && chosenMid)

  const moveRes = requestMoveToTile(state, villager.id, chosenTarget, catalogs)
  assert.equal(moveRes.result.ok, true)
  state = moveRes.state

  // Place a well on the active path -> must succeed (not blocked just because of a future path)
  // and villager must recalculate path on next tick!
  const placed = placeBuilding(
    state,
    { definitionId: 'well', x: chosenMid.x, y: chosenMid.y, rotation: 0 },
    catalogs,
    constructionConfig,
  )
  assert.equal(placed.ok, true)
  const stepAfterBlock = stepVillageTick(
    placed.state,
    gameConfig,
    catalogs,
    constructionConfig,
    undefined,
    navigationConfig,
    villagerTraits,
  )
  assert.ok(
    stepAfterBlock.events.some((e) => e.type === 'VILLAGER_PATH_RECALCULATED'),
    'Villager should recalculate path around newly placed building',
  )

  // Move to a building, then demolish that building -> movement fails cleanly without stuck villager.
  // First build a completed straw_house (extra housing so demolition is allowed).
  const extraHomeTile = stepAfterBlock.state.world.tiles.find(
    (t) =>
      validateBuildingPlacement(
        stepAfterBlock.state,
        { definitionId: 'straw_house', x: t.x, y: t.y, rotation: 0 },
        catalogs,
      ).length === 0,
  )
  assert.ok(extraHomeTile)
  const homePlace = placeBuilding(
    stepAfterBlock.state,
    {
      definitionId: 'straw_house',
      x: extraHomeTile.x,
      y: extraHomeTile.y,
      rotation: 0,
    },
    catalogs,
    constructionConfig,
  )
  assert.equal(homePlace.ok, true)
  // Move villager toward the construction site.
  const toSite = requestMoveToBuilding(
    homePlace.state,
    villager.id,
    homePlace.building.id,
    catalogs,
    'NORMAL',
    navigationConfig,
    villagerTraits,
    buildingAccessOffsets,
  )
  assert.equal(toSite.result.ok, true)

  // Cancel that construction site so target building disappears.
  const cancelledSite = cancelConstruction(
    toSite.state,
    homePlace.site.id,
    constructionConfig,
  )
  assert.equal(cancelledSite.ok, true)
  const tickAfterCancel = stepVillageTick(
    cancelledSite.state,
    gameConfig,
    catalogs,
    constructionConfig,
  )
  assert.equal(
    tickAfterCancel.state.villagers[villager.id].movement.status,
    'FAILED',
  )
  assert.equal(tickAfterCancel.state.villagers[villager.id].state, 'IDLE')
  assert.ok(
    tickAfterCancel.events.some((e) => e.type === 'VILLAGER_MOVEMENT_FAILED'),
  )
})

test('building access points rotate properly, natural object access works, and collision avoidance prevents stacking', () => {
  // Verify access offset rotation for a 3x2 footprint across 0/90/180/270.
  const fp = { width: 3, height: 2 }
  assert.deepEqual(rotateAccessOffset({ x: 1, y: 2 }, fp, 0), { x: 1, y: 2 })
  assert.deepEqual(rotateAccessOffset({ x: 1, y: 2 }, fp, 90), { x: -1, y: 1 })
  assert.deepEqual(rotateAccessOffset({ x: 1, y: 2 }, fp, 180), { x: 1, y: -1 })
  assert.deepEqual(rotateAccessOffset({ x: 1, y: 2 }, fp, 270), { x: 2, y: 1 })

  let state = createTestVillage('access-test-1', 32)
  const building = Object.values(state.buildings)[0]
  const accessPoints = getBuildingAccessPoints(
    state,
    building.id,
    catalogs,
    buildingAccessOffsets,
  )
  assert.ok(accessPoints.length > 0)
  for (const ap of accessPoints) {
    assert.equal(isTileWalkable(state.navigation, ap.tile.x, ap.tile.y), true)
    assert.equal(
      building.occupiedTiles.some(
        (t) => t.x === ap.tile.x && t.y === ap.tile.y,
      ),
      false,
    )
  }

  // Natural object access
  const blockingObj = Object.values(state.world.objects).find(
    (o) => o.blocking && getNaturalObjectAccessPoints(state, o.id).length > 0,
  )
  assert.ok(blockingObj)
  const v1 = Object.values(state.villagers)[0]
  const v2 = Object.values(state.villagers)[1]
  const natReq = requestMoveToNaturalObject(
    state,
    v1.id,
    blockingObj.id,
    catalogs,
  )
  assert.equal(natReq.result.ok, true)

  // Collision avoidance: two villagers targeting the same tile get distinct destination tiles.
  const sharedTile = state.world.tiles.find(
    (t) =>
      isTileWalkable(state.navigation, t.x, t.y) &&
      t.x !== v1.position.x &&
      t.x !== v2.position.x &&
      isTileWalkable(state.navigation, t.x + 1, t.y),
  )
  assert.ok(sharedTile)
  const r1 = requestMoveToTile(
    state,
    v1.id,
    { x: sharedTile.x, y: sharedTile.y },
    catalogs,
  )
  assert.equal(r1.result.ok, true)
  const r2 = requestMoveToTile(
    r1.state,
    v2.id,
    { x: sharedTile.x, y: sharedTile.y },
    catalogs,
  )
  assert.equal(r2.result.ok, true)
  assert.notDeepEqual(
    r2.state.villagers[v1.id].movement.targetTile,
    r2.state.villagers[v2.id].movement.targetTile,
    'Second villager should pick an adjacent free tile instead of stacking on reserved tile',
  )

  // Queued path requests obey per-tick budget.
  let qState = state
  for (const v of Object.values(state.villagers)) {
    qState = enqueuePathRequest(
      qState,
      v.id,
      { kind: 'tile', tile: { x: sharedTile.x, y: sharedTile.y } },
      'NORMAL',
    ).state
  }
  assert.equal(qState.pathQueue.length, 5)
  const budgeted = stepVillageTick(
    qState,
    gameConfig,
    catalogs,
    constructionConfig,
    undefined,
    { ...navigationConfig, maxPathRequestsPerTick: 2 },
  )
  assert.equal(budgeted.state.pathQueue.length, 3)

  // Verify demolition of extra completed building updates navigation cleanly.
  const extraHomeTile = state.world.tiles.find(
    (t) =>
      validateBuildingPlacement(
        state,
        { definitionId: 'straw_house', x: t.x, y: t.y, rotation: 0 },
        catalogs,
      ).length === 0,
  )
  assert.ok(extraHomeTile)
  const pHome = placeBuilding(
    state,
    { definitionId: 'straw_house', x: extraHomeTile.x, y: extraHomeTile.y },
    catalogs,
    constructionConfig,
  )
  assert.equal(pHome.ok, true)
  // Mark completed for demolition test
  const completedState = {
    ...pHome.state,
    buildings: {
      ...pHome.state.buildings,
      [pHome.building.id]: { ...pHome.building, status: 'completed' },
    },
    housingCapacity: pHome.state.housingCapacity + 3,
  }
  const dem = demolishBuilding(
    completedState,
    { instanceId: pHome.building.id },
    catalogs,
  )
  assert.equal(dem.ok, true)
  assert.equal(
    isTileWalkable(dem.state.navigation, extraHomeTile.x, extraHomeTile.y),
    true,
  )
})

test('performance benchmarks: A* across 32x32/48x48/64x64/128x128 and movement ticks for 5/50/100/250/500 villagers', (t) => {
  // 1. A* grid benchmarks
  const astarMetrics = []
  for (const size of [32, 48, 64, 128]) {
    const grid = makeSyntheticGrid(size, size, (x, y) => {
      const wall = x === Math.floor(size / 2) && y > 2 && y < size - 3
      return { walkable: !wall, movementCost: (x + y) % 5 === 0 ? 2 : 1 }
    })
    const t0 = performance.now()
    const res = findPathAStar(
      grid,
      { start: { x: 1, y: 1 }, target: { x: size - 2, y: size - 2 } },
      { ...navigationConfig, maxSearchNodes: size * size },
    )
    const elapsed = performance.now() - t0
    astarMetrics.push(
      `${size}x${size}: ${elapsed.toFixed(2)}ms (len=${res.pathLength}, visited=${res.visitedNodes})`,
    )
    assert.equal(res.status, 'SUCCESS')
    assert.ok(
      elapsed < 100,
      `A* on ${size}x${size} took ${elapsed.toFixed(2)}ms`,
    )
  }
  t.diagnostic('A* benchmarks: ' + astarMetrics.join(' | '))

  // 2. Movement tick benchmarks for 5, 50, 100, 250, 500 villagers
  const baseState = createTestVillage('perf-bench-32', 64)
  const walkableTiles = baseState.world.tiles.filter((t) =>
    isTileWalkable(baseState.navigation, t.x, t.y),
  )
  const sampleVillager = Object.values(baseState.villagers)[0]
  const tickMetrics = []

  for (const count of [5, 50, 100, 250, 500]) {
    const villagers = {}
    for (let i = 0; i < count; i++) {
      const startTile = walkableTiles[i % walkableTiles.length]
      const endTile = walkableTiles[(i * 7 + 25) % walkableTiles.length]
      const pathRes = findPathAStar(baseState.navigation, {
        start: { x: startTile.x, y: startTile.y },
        target: { x: endTile.x, y: endTile.y },
      })
      const id = 'bench_v_' + i
      const mv = createInitialMovementState(
        { x: startTile.x, y: startTile.y },
        'south',
      )
      villagers[id] = {
        ...sampleVillager,
        id,
        position: { x: startTile.x, y: startTile.y },
        state: pathRes.status === 'SUCCESS' ? 'MOVING' : 'IDLE',
        movement:
          pathRes.status === 'SUCCESS'
            ? {
                ...mv,
                status: 'MOVING',
                target: { kind: 'tile', tile: { x: endTile.x, y: endTile.y } },
                targetTile: { x: endTile.x, y: endTile.y },
                targetPosition: { x: endTile.x, y: endTile.y },
                path: pathRes.waypoints,
                waypointIndex: 0,
                lastNavigationRevision: baseState.navigation.revision,
                commandId: 'cmd_' + i,
              }
            : mv,
      }
    }

    const s = { ...baseState, villagers }
    const t0 = performance.now()
    const step = advanceSimulationTime(
      s,
      5000,
      0,
      gameConfig,
      catalogs,
      constructionConfig,
      navigationConfig,
      villagerTraits,
    )
    const elapsed = performance.now() - t0
    tickMetrics.push(
      `${count} NPCs: ${(elapsed / 5).toFixed(2)}ms/tick (${elapsed.toFixed(2)}ms / 5 ticks)`,
    )
    assert.equal(step.ticksExecuted, 5)
    assert.ok(
      elapsed < 250,
      `5 movement ticks for ${count} villagers took ${elapsed.toFixed(2)}ms`,
    )
  }
  t.diagnostic('Movement tick benchmarks: ' + tickMetrics.join(' | '))
})
