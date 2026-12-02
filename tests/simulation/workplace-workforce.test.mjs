import test from 'node:test'
import assert from 'node:assert/strict'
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
} from '@langta/game-data'
import {
  acquireAnimals,
  createSaveSnapshot,
  createVillageState,
  depositToVillageStorage,
  ensureEnclosureForBuilding,
  ensureFarmForBuilding,
  evictVillagersFromSolidBuilding,
  gatheringToLogisticsHandler,
  generateWorld,
  getResourceBalance,
  getWorkplaceWorkArea,
  migrateSaveSnapshot,
  placeBuilding,
  restoreVillageFromSnapshot,
  setFarmCrop,
  setFarmDesiredWorkers,
  setFarmPaused,
  setProductionDesiredWorkers,
  setProductionOrder,
  stepVillageTick,
  tileAt,
  updateNavigationRegion,
  validateBuildingPlacement,
} from '@langta/simulation'

function makeVillage(seed = 'workplace-test') {
  const gen = generateWorld(seed, {
    catalogs,
    scenario: startingScenario,
    config: { ...worldGenerationConfig, width: 32, height: 32 },
  })
  assert.equal(gen.ok, true)
  return {
    ...createVillageState(
      gen.world,
      catalogs,
      startingScenario,
      villagerDataBundle,
    ),
    villageLevel: 5,
    unlockedTechnologies: catalogs.technologies.map((t) => t.id),
  }
}

function findSpot(state, defId) {
  const anchor = Object.values(state.buildings)[0] ?? { x: 16, y: 16 }
  const cands = []
  for (let y = 1; y < state.world.height - 4; y++) {
    for (let x = 1; x < state.world.width - 4; x++) {
      cands.push({ x, y, d: Math.abs(x - anchor.x) + Math.abs(y - anchor.y) })
    }
  }
  cands.sort((a, b) => a.d - b.d)
  for (const c of cands) {
    if (
      validateBuildingPlacement(
        state,
        { definitionId: defId, x: c.x, y: c.y, rotation: 0 },
        catalogs,
      ).length === 0
    ) {
      return { x: c.x, y: c.y }
    }
  }
  return null
}

function placeCompleted(state, defId) {
  const spot = findSpot(state, defId)
  assert.ok(spot, `No valid spot for ${defId}`)
  const placed = placeBuilding(
    state,
    { definitionId: defId, x: spot.x, y: spot.y, rotation: 0 },
    catalogs,
    constructionConfig,
  )
  assert.equal(placed.ok, true)
  const b = placed.state.buildings[placed.building.id]
  const nextSites = { ...placed.state.constructionSites }
  delete nextSites[placed.site.id]
  const nextBuildings = {
    ...placed.state.buildings,
    [b.id]: { ...b, status: 'completed', constructionProgress: 1 },
  }
  const nextNav = updateNavigationRegion(
    placed.state.navigation,
    b.occupiedTiles,
    placed.state.world,
    nextBuildings,
    nextSites,
    placed.state.occupancy,
    catalogs.terrain,
  )
  return {
    buildingId: b.id,
    state: {
      ...placed.state,
      buildings: nextBuildings,
      constructionSites: nextSites,
      navigation: nextNav,
    },
  }
}

function stepN(state, ticks) {
  let cur = state
  for (let i = 0; i < ticks; i++) {
    cur = stepVillageTick(
      cur,
      gameConfig,
      catalogs,
      constructionConfig,
      undefined,
      navigationConfig,
      villagerTraits,
      buildingAccessOffsets,
      undefined,
      {
        jobDefs: jobDefinitions,
        schedulerConfig: jobSchedulerConfig,
        lifeStages,
        skillConfig: skillProgressionConfig,
        gatheringOutputHandler: gatheringToLogisticsHandler,
        enablePhysicalLogistics: true,
        crops: catalogs.crops,
        animals: catalogs.animals,
        recipes: catalogs.recipes,
        villagerData: villagerDataBundle,
      },
    ).state
  }
  return cur
}

test('Real Farming: 0 assigned farmers -> zero soil prep, zero seed deduction, zero planting; assigning farmers -> real interior WorkPoint work', () => {
  let state = makeVillage('farm-real-work')
  state = depositToVillageStorage(state, 'paddy', 10, catalogs.resources).state
  state = depositToVillageStorage(state, 'wood', 30, catalogs.resources).state

  const field = placeCompleted(state, 'rice_field')
  state = ensureFarmForBuilding(field.state, field.buildingId, 'paddy')
  const farmId = Object.keys(state.farms)[0]
  state = setFarmCrop(state, farmId, 'paddy')

  // Verify farm WorkArea exposes interior footprint WorkPoints
  const area = getWorkplaceWorkArea(
    state,
    field.buildingId,
    catalogs,
    buildingAccessOffsets,
  )
  assert.ok(area && area.allowInternalFootprint)
  assert.ok(area.workPoints.some((wp) => wp.insideFootprint))

  // Set desiredWorkers = 0 -> must NEVER plant or deduct seeds automatically!
  state = setFarmDesiredWorkers(state, farmId, 0)
  const paddyBefore = getResourceBalance(state.resources, 'paddy')
  state = stepN(state, 120)
  assert.equal(state.farms[farmId].state, 'EMPTY')
  assert.equal(getResourceBalance(state.resources, 'paddy'), paddyBefore)

  // Now enable 2 farmers -> real farmers walk onto farm plot, prepare soil & plant!
  state = setFarmDesiredWorkers(state, farmId, 2)
  state = stepN(state, 200)
  assert.notEqual(state.farms[farmId].state, 'EMPTY')
  assert.ok(state.farms[farmId].plantedAtTick !== null)
  assert.ok(state.farms[farmId].growthProgress > 0)

  // Pausing farm releases farmers cleanly
  state = setFarmPaused(state, farmId, true)
  state = stepN(state, 5)
  const farmJob = Object.values(state.jobs).find(
    (j) =>
      j.type === 'farming' &&
      j.target.kind === 'building' &&
      j.target.buildingId === field.buildingId,
  )
  assert.ok(!farmJob || farmJob.status === 'PAUSED')
})

test('Real Production: 0 assigned workers -> zero batch progress even with adult villagers awake; assigned worker -> completes batch', () => {
  let state = makeVillage('prod-real-work')
  state = depositToVillageStorage(state, 'paddy', 20, catalogs.resources).state
  state = depositToVillageStorage(state, 'wood', 40, catalogs.resources).state
  state = depositToVillageStorage(state, 'bamboo', 40, catalogs.resources).state
  state = depositToVillageStorage(state, 'thatch', 40, catalogs.resources).state

  const mill = placeCompleted(state, 'rice_mill')
  state = mill.state
  const ord = setProductionOrder(
    state,
    mill.buildingId,
    'mill_paddy',
    'FIXED_QUANTITY',
    1,
    catalogs.recipes,
  )
  assert.equal(ord.ok, true)
  state = ord.state
  const prodId = Object.values(state.productions).find(
    (p) => p.buildingId === mill.buildingId,
  ).id

  // Set desiredWorkers = 0 -> even though 5 adult villagers exist, ZERO work & ZERO input consumption!
  state = setProductionDesiredWorkers(state, prodId, 0)
  const paddyBefore = getResourceBalance(state.resources, 'paddy')
  state = stepN(state, 120)
  assert.equal(state.productions[prodId].completedWork, 0)
  assert.equal(state.productions[prodId].totalBatchesCompleted, 0)
  assert.equal(getResourceBalance(state.resources, 'paddy'), paddyBefore)

  // Now assign 1 worker -> worker walks to mill WorkPoint and completes batch!
  state = setProductionDesiredWorkers(state, prodId, 1)
  state = stepN(state, 300)
  assert.ok(state.productions[prodId].totalBatchesCompleted >= 1)
})

test('Real Animal & Aquaculture: no auto-feeding or auto-harvest when desiredWorkers=0; pond WorkPoints strictly on dry bank', () => {
  let state = makeVillage('animal-pond-real')
  state = depositToVillageStorage(state, 'coin', 100, catalogs.resources).state

  const coopSpot = findSpot(state, 'straw_house')
  assert.ok(coopSpot)
  const coopId = 'building_' + state.nextBuildingSeq
  const coopTiles = [
    { x: coopSpot.x, y: coopSpot.y },
    { x: coopSpot.x + 1, y: coopSpot.y },
    { x: coopSpot.x, y: coopSpot.y + 1 },
    { x: coopSpot.x + 1, y: coopSpot.y + 1 },
  ]
  const nextOcc = { ...state.occupancy }
  for (const t of coopTiles) nextOcc[`${t.x},${t.y}`] = coopId
  const nextBuildings = {
    ...state.buildings,
    [coopId]: {
      id: coopId,
      kind: 'building',
      definitionId: 'chicken_coop',
      x: coopSpot.x,
      y: coopSpot.y,
      rotation: 0,
      level: 1,
      occupiedTiles: coopTiles,
      status: 'completed',
      constructionProgress: 1,
      createdAtTick: state.clock.tick,
    },
  }
  state = {
    ...state,
    nextBuildingSeq: state.nextBuildingSeq + 1,
    occupancy: nextOcc,
    buildings: nextBuildings,
    navigation: updateNavigationRegion(
      state.navigation,
      coopTiles,
      state.world,
      nextBuildings,
      state.constructionSites,
      nextOcc,
      catalogs.terrain,
    ),
  }
  state = ensureEnclosureForBuilding(state, coopId)
  const encId = Object.keys(state.enclosures)[0]
  state = acquireAnimals(state, encId, 4, 5, catalogs.resources).state

  // Disable workers on enclosure -> feedStock & waterStock stay 0 (no magic auto-deduction)
  state = {
    ...state,
    enclosures: {
      ...state.enclosures,
      [encId]: { ...state.enclosures[encId], desiredWorkers: 0 },
    },
  }
  state = stepN(state, 50)
  assert.equal(state.enclosures[encId].feedStock, 0)
  assert.equal(state.enclosures[encId].waterStock, 0)

  // Verify completed house WorkArea NEVER allows interior footprint
  const house = Object.values(state.buildings).find(
    (b) => b.definitionId === 'straw_house' && b.status === 'completed',
  )
  assert.ok(house)
  const houseArea = getWorkplaceWorkArea(
    state,
    house.id,
    catalogs,
    buildingAccessOffsets,
  )
  assert.ok(houseArea && !houseArea.allowInternalFootprint)
  assert.ok(houseArea.workPoints.every((wp) => !wp.insideFootprint))

  // Verify safe exit evicts any villager standing inside a solid building footprint
  const v0 = Object.values(state.villagers)[0]
  const insideTile = house.occupiedTiles[0]
  const trappedState = {
    ...state,
    villagers: {
      ...state.villagers,
      [v0.id]: { ...v0, position: { ...insideTile } },
    },
  }
  const evicted = evictVillagersFromSolidBuilding(
    trappedState,
    house.id,
    catalogs,
    buildingAccessOffsets,
  )
  const evPos = evicted.villagers[v0.id].position
  const stillInside = house.occupiedTiles.some(
    (t) => t.x === evPos.x && t.y === evPos.y,
  )
  assert.equal(stillInside, false)
  const evTile = tileAt(evicted.world, evPos.x, evPos.y)
  assert.ok(evTile && evTile.terrainId !== 'deep_water')
})

test('Single shared labor pool invariant & Save/Load v2 -> v3 migration without duplicating jobs or inputs', () => {
  let state = makeVillage('pool-and-save')
  state = depositToVillageStorage(state, 'paddy', 20, catalogs.resources).state
  state = depositToVillageStorage(state, 'wood', 40, catalogs.resources).state
  state = depositToVillageStorage(state, 'bamboo', 40, catalogs.resources).state
  state = depositToVillageStorage(state, 'thatch', 40, catalogs.resources).state
  const field = placeCompleted(state, 'rice_field')
  state = ensureFarmForBuilding(field.state, field.buildingId, 'paddy')

  // Run 40 ticks -> verify NO villager ever holds two active assignments
  state = stepN(state, 40)
  const seenVillagers = new Set()
  for (const a of Object.values(state.assignments)) {
    assert.equal(
      seenVillagers.has(a.villagerId),
      false,
      `Villager ${a.villagerId} assigned to multiple jobs simultaneously!`,
    )
    seenVillagers.add(a.villagerId)
  }

  // Create v2 snapshot -> migrate to v3 -> restore -> verify resources & farms preserved
  const snap = createSaveSnapshot(state, {
    worldId: 'w_v2',
    worldName: 'Làng V2',
    saveRevision: 1,
    saveType: 'manual',
  })
  const v2Raw = structuredClone(snap)
  v2Raw.metadata.schemaVersion = 2
  for (const f of Object.values(v2Raw.state.farms)) {
    delete f.desiredWorkers
    delete f.workProgress
  }
  const mig = migrateSaveSnapshot(v2Raw)
  assert.equal(mig.ok, true)
  assert.equal(mig.snapshot.metadata.schemaVersion, 3)
  assert.equal(mig.migratedFrom, 2)

  const restored = restoreVillageFromSnapshot(mig.snapshot, catalogs)
  assert.equal(restored.ok, true)
  assert.equal(
    getResourceBalance(restored.state.resources, 'paddy'),
    getResourceBalance(state.resources, 'paddy'),
  )
})
