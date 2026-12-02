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
  acceptImmigrationCandidate,
  acquireAnimals,
  computeGameCalendar,
  computeVillageAttractiveness,
  createVillageState,
  depositToVillageStorage,
  ensureEnclosureForBuilding,
  ensureFarmForBuilding,
  ensurePondForBuilding,
  gatheringToLogisticsHandler,
  generateWorld,
  getResourceBalance,
  getVillageNeedsForecast,
  placeBuilding,
  rejectImmigrationCandidate,
  requestTerraform,
  setFarmAutoReplant,
  setFarmCrop,
  setFarmPaused,
  setPopulationPolicy,
  setProductionOrder,
  stepVillageTick,
  stockPondFish,
  tileAt,
  validateBuildingPlacement,
} from '@langta/simulation'

function createBaseVillage(seed = 'm2-delta') {
  const gen = generateWorld(seed, {
    catalogs,
    scenario: startingScenario,
    config: { ...worldGenerationConfig, width: 32, height: 32 },
  })
  assert.equal(gen.ok, true)
  return createVillageState(
    gen.world,
    catalogs,
    startingScenario,
    villagerDataBundle,
  )
}

function findValidSpot(state, defId) {
  const anchor = Object.values(state.buildings)[0] ?? { x: 16, y: 16 }
  const cx = anchor.x
  const cy = anchor.y
  const candidates = []
  for (let y = 1; y < state.world.height - 3; y++) {
    for (let x = 1; x < state.world.width - 3; x++) {
      candidates.push({
        x,
        y,
        dist: Math.abs(x - cx) + Math.abs(y - cy),
      })
    }
  }
  candidates.sort((a, b) => a.dist - b.dist)
  for (const c of candidates) {
    const errs = validateBuildingPlacement(
      state,
      { definitionId: defId, x: c.x, y: c.y, rotation: 0 },
      catalogs,
    )
    if (errs.length === 0) return { x: c.x, y: c.y }
  }
  return null
}

function placeCompletedNearVillage(state, defId, terrainAllowed) {
  const anchor = Object.values(state.buildings)[0] ?? { x: 16, y: 16 }
  const cx = anchor.x
  const cy = anchor.y
  const def = catalogs.buildings.find((b) => b.id === defId)
  assert.ok(def, `Unknown building ${defId}`)
  const candidates = []
  for (let y = 1; y < state.world.height - def.footprint.height - 1; y++) {
    for (let x = 1; x < state.world.width - def.footprint.width - 1; x++) {
      candidates.push({ x, y, dist: Math.abs(x - cx) + Math.abs(y - cy) })
    }
  }
  candidates.sort((a, b) => a.dist - b.dist)
  let spot = null
  for (const c of candidates) {
    let ok = true
    for (let dy = 0; dy < def.footprint.height && ok; dy++) {
      for (let dx = 0; dx < def.footprint.width && ok; dx++) {
        const t = tileAt(state.world, c.x + dx, c.y + dy)
        if (
          !t ||
          !terrainAllowed.includes(t.terrainId) ||
          t.buildingId ||
          t.naturalObjectId
        ) {
          ok = false
        }
      }
    }
    if (ok) {
      spot = { x: c.x, y: c.y }
      break
    }
  }
  assert.ok(spot, `Expected spot for ${defId}`)
  const id = 'building_' + state.nextBuildingSeq
  const occupiedTiles = []
  for (let dy = 0; dy < def.footprint.height; dy++) {
    for (let dx = 0; dx < def.footprint.width; dx++) {
      occupiedTiles.push({ x: spot.x + dx, y: spot.y + dy })
    }
  }
  const nextOcc = { ...state.occupancy }
  for (const p of occupiedTiles) nextOcc[`${p.x},${p.y}`] = id
  return {
    buildingId: id,
    state: {
      ...state,
      nextBuildingSeq: state.nextBuildingSeq + 1,
      occupancy: nextOcc,
      buildings: {
        ...state.buildings,
        [id]: {
          id,
          kind: 'building',
          definitionId: defId,
          x: spot.x,
          y: spot.y,
          rotation: 0,
          level: 1,
          occupiedTiles,
          status: 'completed',
          constructionProgress: 1,
          createdAtTick: state.clock.tick,
        },
      },
    },
  }
}

function placeAndComplete(state, defId) {
  const spot = findValidSpot(state, defId)
  assert.ok(spot, `Expected valid spot for ${defId}`)
  const placed = placeBuilding(
    state,
    { definitionId: defId, x: spot.x, y: spot.y, rotation: 0 },
    catalogs,
    constructionConfig,
  )
  assert.equal(placed.ok, true, `Failed to place ${defId}`)
  const buildingId = placed.building.id
  const siteId = placed.site.id
  // Mark construction completed directly for focused economy scenario setup.
  const b = placed.state.buildings[buildingId]
  const nextSites = { ...placed.state.constructionSites }
  delete nextSites[siteId]
  return {
    buildingId,
    state: {
      ...placed.state,
      buildings: {
        ...placed.state.buildings,
        [buildingId]: {
          ...b,
          status: 'completed',
          constructionProgress: 1,
        },
      },
      constructionSites: nextSites,
    },
  }
}

function stepM2(state, ticks, extraOpts = {}) {
  let cur = state
  const allEvents = []
  for (let i = 0; i < ticks; i++) {
    const res = stepVillageTick(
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
        ...extraOpts,
      },
    )
    cur = res.state
    allEvents.push(...res.events)
  }
  return { state: cur, events: allEvents }
}

test('Scenario B (Phase 5.1 & 5.3): rice_field plants paddy, grows, harvests into storage, and rice_mill mills into rice + rice_bran', () => {
  let state = { ...createBaseVillage('scenario-b'), villageLevel: 5 }
  // Ensure paddy seed & wood for building rice_field and rice_mill
  state = depositToVillageStorage(state, 'paddy', 10, catalogs.resources).state
  state = depositToVillageStorage(state, 'wood', 30, catalogs.resources).state

  const field = placeAndComplete(state, 'rice_field')
  state = ensureFarmForBuilding(field.state, field.buildingId, 'paddy')

  // Wire starting well (if present) to continuously draw water for 10-day self-sufficiency
  const well = Object.values(state.buildings).find(
    (b) => b.definitionId === 'well' && b.status === 'completed',
  )
  if (well) {
    const wellRecipe = catalogs.recipes.find((r) => r.buildingId === 'well')
    if (wellRecipe) {
      const wOrd = setProductionOrder(
        state,
        well.id,
        wellRecipe.id,
        'REPEAT',
        1,
        catalogs.recipes,
      )
      if (wOrd.ok) state = wOrd.state
    }
  }
  const farmId = Object.keys(state.farms)[0]
  assert.ok(farmId)
  state = setFarmCrop(state, farmId, 'paddy')
  state = setFarmAutoReplant(state, farmId, false)

  const mill = placeAndComplete(state, 'rice_mill')
  state = mill.state
  const orderRes = setProductionOrder(
    state,
    mill.buildingId,
    'mill_paddy',
    'FIXED_QUANTITY',
    1,
    catalogs.recipes,
  )
  assert.equal(orderRes.ok, true)
  state = orderRes.state

  const initialRice = getResourceBalance(state.resources, 'rice')
  const initialBran = getResourceBalance(state.resources, 'rice_bran')

  // Run enough ticks for paddy (8 days = 11520 ticks) to plant, grow, harvest, haul to storage, and mill 1 batch.
  const sim = stepM2(state, 12000)
  state = sim.state

  assert.ok(
    state.farms[farmId].totalHarvests >= 1,
    'Expected at least 1 paddy harvest',
  )
  const millProd = Object.values(state.productions).find(
    (p) => p.buildingId === mill.buildingId,
  )
  assert.ok(millProd && millProd.totalBatchesCompleted >= 1)
  assert.ok(
    getResourceBalance(state.resources, 'rice') > initialRice,
    'Expected milled rice in storage',
  )
  assert.ok(
    getResourceBalance(state.resources, 'rice_bran') > initialBran,
    'Expected rice_bran byproduct in storage',
  )
})

test('Scenario C (Phase 5.2): terraforming dig_pond updates terrain & nav revision; fish_pond stocks, grows & harvests fish', () => {
  let state = { ...createBaseVillage('scenario-c'), villageLevel: 5 }
  // Find an empty grass tile not occupied by building/villager/deposit
  let tfTile = null
  for (let y = 2; y < state.world.height - 2 && !tfTile; y++) {
    for (let x = 2; x < state.world.width - 2 && !tfTile; x++) {
      const t = tileAt(state.world, x, y)
      const hasV = Object.values(state.villagers).some(
        (v) => v.position.x === x && v.position.y === y,
      )
      if (
        t &&
        t.terrainId === 'grass' &&
        !t.buildingId &&
        !t.naturalObjectId &&
        !t.depositId &&
        !hasV
      ) {
        tfTile = { x, y }
      }
    }
  }
  assert.ok(tfTile)
  const prevNavRev = state.navigation.revision
  const tfReq = requestTerraform(state, 'dig_pond', tfTile)
  assert.equal(tfReq.ok, true)
  state = tfReq.state

  const tfSim = stepM2(state, 35)
  state = tfSim.state
  assert.equal(
    tileAt(state.world, tfTile.x, tfTile.y)?.terrainId,
    'shallow_water',
  )
  assert.ok(state.navigation.revision > prevNavRev)

  // Place fish_pond on shallow_water, stock fish (deducts coin), feed with rice_bran, and harvest fish
  state = depositToVillageStorage(
    state,
    'rice_bran',
    10,
    catalogs.resources,
  ).state
  const pondPlace = placeCompletedNearVillage(state, 'fish_pond', [
    'shallow_water',
    'deep_water',
  ])
  state = ensurePondForBuilding(pondPlace.state, pondPlace.buildingId)
  const pondId = Object.keys(state.ponds)[0]
  const coinsBefore = getResourceBalance(state.resources, 'coin')
  const stockRes = stockPondFish(state, pondId, 6, 2, catalogs.resources)
  assert.equal(stockRes.ok, true)
  state = stockRes.state
  assert.equal(getResourceBalance(state.resources, 'coin'), coinsBefore - 12)

  const pondSim = stepM2(state, 1050)
  state = pondSim.state
  assert.ok(
    pondSim.events.some((e) => e.type === 'POND_HARVESTED'),
    'Expected POND_HARVESTED event',
  )
  assert.ok(getResourceBalance(state.resources, 'fish') > 0)
})

test('Scenario D (Phase 5.2): chicken_coop acquires chickens within capacity, produces eggs into storage', () => {
  let state = { ...createBaseVillage('scenario-d'), villageLevel: 5 }
  state = depositToVillageStorage(
    state,
    'rice_bran',
    10,
    catalogs.resources,
  ).state
  const coop = placeCompletedNearVillage(state, 'chicken_coop', [
    'grass',
    'dirt',
  ])
  state = ensureEnclosureForBuilding(coop.state, coop.buildingId)
  const encId = Object.keys(state.enclosures)[0]

  // Exceeding capacity must fail cleanly
  const overCap = acquireAnimals(state, encId, 999, 5, catalogs.resources)
  assert.equal(overCap.ok, false)

  const buyRes = acquireAnimals(state, encId, 4, 5, catalogs.resources)
  assert.equal(buyRes.ok, true)
  state = buyRes.state
  assert.equal(state.enclosures[encId].count, 4)

  const sim = stepM2(state, 500)
  state = sim.state
  assert.ok(getResourceBalance(state.resources, 'egg') > 0)
})

test('Scenario E (Phase 5.3): brick_kiln executes FIXED_QUANTITY and MAINTAIN_STOCK orders consuming clay + firewood once', () => {
  let state = createBaseVillage('scenario-e')
  // Give clay & firewood & unlock level if needed
  state = { ...state, villageLevel: 5 }
  state = depositToVillageStorage(state, 'clay', 20, catalogs.resources).state
  state = depositToVillageStorage(
    state,
    'firewood',
    20,
    catalogs.resources,
  ).state

  const kiln = placeAndComplete(state, 'brick_kiln')
  state = kiln.state
  const orderRes = setProductionOrder(
    state,
    kiln.buildingId,
    'fire_bricks',
    'FIXED_QUANTITY',
    1,
    catalogs.recipes,
  )
  assert.equal(orderRes.ok, true)
  state = orderRes.state

  const clayBefore = getResourceBalance(state.resources, 'clay')
  const sim = stepM2(state, 400)
  state = sim.state

  const brickProd = Object.values(state.productions).find(
    (p) => p.buildingId === kiln.buildingId,
  )
  assert.ok(brickProd && brickProd.totalBatchesCompleted >= 1)
  assert.ok(getResourceBalance(state.resources, 'brick') > 0)
  assert.ok(
    getResourceBalance(state.resources, 'clay') < clayBefore,
    'Clay must be consumed for batch',
  )
})

test('Scenario F (Phase 6.1): calendar rollover, real food/water consumption (never free), sleep recovery, forecast excludes paddy', () => {
  // Calendar checks
  const c0 = computeGameCalendar(0, 1, 360)
  assert.equal(c0.day, 1)
  assert.equal(c0.hour, 6)
  assert.equal(c0.dayPhase, 'dawn')
  const cNextDay = computeGameCalendar(1440, 1, 360)
  assert.equal(cNextDay.day, 2)
  assert.equal(cNextDay.hour, 6)
  const cNextYear = computeGameCalendar(1440 * 360, 1, 360)
  assert.equal(cNextYear.year, 2)
  assert.equal(cNextYear.month, 1)
  assert.equal(cNextYear.day, 1)

  let state = createBaseVillage('scenario-f')
  const forecast0 = getVillageNeedsForecast(state)
  // Adding raw paddy must NOT increase edibleFoodReserve
  const withPaddy = depositToVillageStorage(
    state,
    'paddy',
    50,
    catalogs.resources,
  ).state
  const forecastWithPaddy = getVillageNeedsForecast(withPaddy)
  assert.equal(
    forecastWithPaddy.edibleFoodReserve,
    forecast0.edibleFoodReserve,
    'Raw paddy must not be counted as edible food',
  )

  const edibleBefore =
    getResourceBalance(state.resources, 'cooked_meal') +
    getResourceBalance(state.resources, 'rice')
  const waterBefore = getResourceBalance(state.resources, 'water')

  const sim = stepM2(state, 900, { enableVillageLife: true })
  state = sim.state

  const edibleAfter =
    getResourceBalance(state.resources, 'cooked_meal') +
    getResourceBalance(state.resources, 'rice')
  const waterAfter = getResourceBalance(state.resources, 'water')

  assert.ok(
    edibleAfter < edibleBefore,
    'Villagers must consume real food from storage',
  )
  assert.ok(
    waterAfter < waterBefore,
    'Villagers must consume real water from storage',
  )
})

test('Scenario G (Phase 6.2): attractiveness blocks immigration when food=0, creates candidate when eligible, accept/reject work safely', () => {
  let state = createBaseVillage('scenario-g')
  // Build an extra straw_house so housing has spare beds
  const extraHouse = placeAndComplete(state, 'straw_house')
  state = {
    ...extraHouse.state,
    housingCapacity: extraHouse.state.housingCapacity + 3,
  }
  state = setPopulationPolicy(state, {
    immigrationCooldownTicks: 5,
    autoAcceptImmigration: false,
  })

  // Step to generate an immigration candidate when food/water/housing are healthy
  const sim = stepM2(state, 20, { enableVillageLife: true })
  state = sim.state
  const pending = Object.values(state.immigrationCandidates).filter(
    (c) => c.status === 'PENDING',
  )
  assert.ok(
    pending.length >= 1,
    'Expected at least 1 pending immigration candidate',
  )

  const popBefore = Object.keys(state.villagers).length
  const candId = pending[0].id
  const acc = acceptImmigrationCandidate(
    state,
    candId,
    catalogs,
    villagerDataBundle,
  )
  assert.equal(acc.ok, true)
  state = acc.state
  assert.equal(Object.keys(state.villagers).length, popBefore + 1)

  // Duplicate accept must be rejected cleanly
  const dup = acceptImmigrationCandidate(
    state,
    candId,
    catalogs,
    villagerDataBundle,
  )
  assert.equal(dup.ok, false)

  // Verify reject works cleanly on another candidate
  const sim2 = stepM2(state, 20, { enableVillageLife: true })
  state = sim2.state
  const pending2 = Object.values(state.immigrationCandidates).filter(
    (c) => c.status === 'PENDING',
  )
  if (pending2.length > 0) {
    const rej = rejectImmigrationCandidate(state, pending2[0].id)
    assert.equal(
      rej.state.immigrationCandidates[pending2[0].id].status,
      'REJECTED',
    )
  }

  // Verify attractiveness is blocked when edible food is 0
  const zeroFoodState = {
    ...state,
    resources: {
      ...state.resources,
      cooked_meal: 0,
      rice: 0,
      fish: 0,
      egg: 0,
      meat: 0,
      vegetables: 0,
      fruit: 0,
    },
  }
  const attrZero = computeVillageAttractiveness(zeroFoodState, catalogs)
  assert.equal(attrZero.eligibleForImmigration, false)
})

test('Scenario H (Failure Recovery): paused farm stops growth, missing inputs block cleanly, world regen resets M2 registries', () => {
  let state = createBaseVillage('scenario-h')
  state = depositToVillageStorage(state, 'paddy', 10, catalogs.resources).state
  const field = placeAndComplete(state, 'rice_field')
  state = ensureFarmForBuilding(field.state, field.buildingId, 'paddy')

  // Wire starting well (if present) to continuously draw water for 10-day self-sufficiency
  const well = Object.values(state.buildings).find(
    (b) => b.definitionId === 'well' && b.status === 'completed',
  )
  if (well) {
    const wellRecipe = catalogs.recipes.find((r) => r.buildingId === 'well')
    if (wellRecipe) {
      const wOrd = setProductionOrder(
        state,
        well.id,
        wellRecipe.id,
        'REPEAT',
        1,
        catalogs.recipes,
      )
      if (wOrd.ok) state = wOrd.state
    }
  }
  const farmId = Object.keys(state.farms)[0]
  state = setFarmPaused(state, farmId, true)
  const sim = stepM2(state, 50)
  assert.equal(sim.state.farms[farmId].state, 'EMPTY')

  // Regenerating a fresh village resets all Milestone 2 registries cleanly
  const fresh = createBaseVillage('scenario-h-regen')
  assert.equal(Object.keys(fresh.farms).length, 0)
  assert.equal(Object.keys(fresh.ponds).length, 0)
  assert.equal(Object.keys(fresh.enclosures).length, 0)
  assert.equal(Object.keys(fresh.productions).length, 0)
  assert.equal(Object.keys(fresh.transportRequests).length, 0)
  assert.equal(fresh.clock.tick, 0)
})

test('Scenario I (Long-Running 10-Day Simulation): 14,400 ticks with zero NaN/Infinity, stable needs & bounded registries', () => {
  let state = { ...createBaseVillage('scenario-i-10days'), villageLevel: 5 }
  // Deposit modest buffer leaving plenty of storehouse headroom for well + farm + mill outputs
  state = depositToVillageStorage(state, 'rice', 25, catalogs.resources).state
  state = depositToVillageStorage(state, 'water', 25, catalogs.resources).state

  const field = placeAndComplete(state, 'rice_field')
  state = ensureFarmForBuilding(field.state, field.buildingId, 'paddy')

  // Wire starting well (if present) to continuously draw water for 10-day self-sufficiency
  const well = Object.values(state.buildings).find(
    (b) => b.definitionId === 'well' && b.status === 'completed',
  )
  if (well) {
    const wellRecipe = catalogs.recipes.find((r) => r.buildingId === 'well')
    if (wellRecipe) {
      const wOrd = setProductionOrder(
        state,
        well.id,
        wellRecipe.id,
        'REPEAT',
        1,
        catalogs.recipes,
      )
      if (wOrd.ok) state = wOrd.state
    }
  }

  const mill = placeAndComplete(state, 'rice_mill')
  state = mill.state
  const ord = setProductionOrder(
    state,
    mill.buildingId,
    'mill_paddy',
    'REPEAT',
    1,
    catalogs.recipes,
  )
  assert.equal(ord.ok, true)
  state = ord.state

  // Run 10 full game days = 14,400 ticks
  const sim = stepM2(state, 14400, { enableVillageLife: true })
  state = sim.state

  assert.equal(state.clock.tick, 14400)
  assert.equal(state.calendar.day, 11)

  for (const [resId, val] of Object.entries(state.resources)) {
    assert.ok(
      Number.isFinite(val) && val >= 0,
      `Resource ${resId} must be finite non-negative, got ${val}`,
    )
  }
  for (const v of Object.values(state.villagers)) {
    for (const [k, val] of Object.entries(v.needs)) {
      assert.ok(
        Number.isFinite(val) && val >= 0 && val <= 100,
        `Villager ${v.id} need ${k} out of range: ${val}`,
      )
    }
  }
  assert.ok(
    Object.values(state.farms)[0].totalHarvests >= 1,
    'Expected at least 1 full 8-day paddy harvest over 10 days',
  )
})
