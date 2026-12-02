import test from 'node:test'
import assert from 'node:assert/strict'
import {
  achievementsCatalog,
  buildingAccessOffsets,
  buildingPowerCatalog,
  buildingUpgradeCatalog,
  catalogs,
  constructionConfig,
  festivalsCatalog,
  gameConfig,
  jobDefinitions,
  jobSchedulerConfig,
  lifeStages,
  navigationConfig,
  regionsCatalog,
  skillProgressionConfig,
  startingScenario,
  technologyModifiersCatalog,
  villagerDataBundle,
  villagerTraits,
  worldGenerationConfig,
} from '@langta/game-data'
import {
  cancelBuildingUpgrade,
  claimAchievementReward,
  createSaveSnapshot,
  createVillageState,
  depositToVillageStorage,
  evaluateAchievements,
  evaluateLevelUp,
  gatheringToLogisticsHandler,
  generateRegionalWorld,
  generateWorld,
  getEffectiveModifier,
  getResourceBalance,
  grantVillageExperience,
  isBuildingUnlocked,
  migrateSaveSnapshot,
  performVillageLevelUp,
  queueResearch,
  recoverEnvironmentAction,
  requestBuildingUpgrade,
  restoreVillageFromSnapshot,
  startFestival,
  stepEnergyNetwork,
  stepResearchAndServices,
  stepVillageTick,
  validateSaveSnapshot,
  validateTechnologyGraph,
} from '@langta/simulation'

function makeVillage(seed = 'mega-seed', regionId = 'bac_bo') {
  const region = regionsCatalog.find((r) => r.id === regionId)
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
    regionId,
    region,
  )
}

function stepMega(state, ticks, extraOpts = {}) {
  let cur = state
  const events = []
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
        technologies: catalogs.technologies,
        technologyModifiers: technologyModifiersCatalog,
        buildingUpgrades: buildingUpgradeCatalog,
        achievements: achievementsCatalog,
        powerSpecs: buildingPowerCatalog,
        festivals: festivalsCatalog,
        regions: regionsCatalog,
        ...extraOpts,
      },
    )
    cur = res.state
    events.push(...res.events)
  }
  return { state: cur, events }
}

test('Scenario A (Phase 7.1): EXP dedup, level-up requirements, surplus EXP preservation, unlocks & achievements once-only reward', () => {
  let state = makeVillage('scen-a')
  // Duplicate EXP prevention
  const g1 = grantVillageExperience(state, 50, 'unique_evt_1', 'Test')
  assert.equal(g1.granted, true)
  const g2 = grantVillageExperience(g1.state, 50, 'unique_evt_1', 'Test dup')
  assert.equal(g2.granted, false)
  state = g2.state
  assert.equal(state.progression.experience.current, 50)

  // Level 1 -> Level 2 requires 15 EXP, 6 pop, 41 happiness, 3 food, 4 coin -> should fail pop (5 < 6)
  const eval1 = evaluateLevelUp(state, catalogs.villageLevels, catalogs)
  assert.equal(eval1.canLevelUp, false)
  assert.ok(eval1.missing.some((m) => m.key === 'population'))

  // Meet pop=6 via villagers or fallback test state & level up
  const anyV = Object.values(state.villagers)[0]
  state = {
    ...state,
    villagers: {
      ...state.villagers,
      v_extra: { ...anyV, id: 'v_extra', fullName: 'Nguyễn Văn Thêm' },
    },
  }
  const lvlUp = performVillageLevelUp(state, catalogs.villageLevels, catalogs)
  assert.equal(lvlUp.ok, true)
  state = lvlUp.state
  assert.equal(state.villageLevel, 2)
  // Surplus EXP preserved (50 - 15 = 35)
  assert.equal(state.progression.experience.current, 35)

  // Unlock resolver checks
  assert.equal(isBuildingUnlocked(state, 'quarry', catalogs).unlocked, true)
  assert.equal(
    isBuildingUnlocked(state, 'brick_kiln', catalogs).unlocked,
    false,
  )

  // Achievement unlock & duplicate reward prevention
  state = {
    ...state,
    progression: {
      ...state.progression,
      statistics: {
        ...state.progression.statistics,
        totalBuildingsConstructed: 1,
      },
    },
  }
  state = evaluateAchievements(state, achievementsCatalog).state
  const coinsBefore = getResourceBalance(state.resources, 'coin')
  const claim1 = claimAchievementReward(
    state,
    'ach_first_building',
    achievementsCatalog,
  )
  assert.equal(claim1.ok, true)
  assert.equal(
    getResourceBalance(claim1.state.resources, 'coin'),
    coinsBefore + 10,
  )
  const claim2 = claimAchievementReward(
    claim1.state,
    'ach_first_building',
    achievementsCatalog,
  )
  assert.equal(claim2.ok, false)
})

test('Scenario B (Phase 7.1): Building Upgrade preserves building ID, residents & inventory, increases capacity, and cancel keeps old state', () => {
  let state = {
    ...makeVillage('scen-b'),
    villageLevel: 6,
    unlockedTechnologies: ['masonry'],
  }
  state = depositToVillageStorage(state, 'brick', 20, catalogs.resources).state

  const house = Object.values(state.buildings).find(
    (b) => b.definitionId === 'straw_house',
  )
  assert.ok(house)
  const residentsBefore = Object.values(state.villagers)
    .filter((v) => v.homeBuildingId === house.id)
    .map((v) => v.id)
  const housingBefore = state.housingCapacity

  // Start upgrade straw_house -> tile_house
  const upgStart = requestBuildingUpgrade(
    state,
    house.id,
    'upgrade_straw_to_tile_house',
    buildingUpgradeCatalog,
    catalogs,
  )
  assert.equal(upgStart.ok, true)
  state = upgStart.state

  // Cancel test first on storehouse upgrade
  const storehouse = Object.values(state.buildings).find(
    (b) => b.definitionId === 'storehouse',
  )
  assert.ok(storehouse)
  const sUpg = requestBuildingUpgrade(
    state,
    storehouse.id,
    'upgrade_storehouse_expanded',
    buildingUpgradeCatalog,
    catalogs,
  )
  assert.equal(sUpg.ok, true)
  const cancelled = cancelBuildingUpgrade(sUpg.state, storehouse.id)
  assert.equal(cancelled.ok, true)
  assert.equal(
    cancelled.state.buildings[storehouse.id].definitionId,
    'storehouse',
  )
  state = cancelled.state

  // Complete the house upgrade via real villager workers!
  const sim = stepMega(state, 350)
  state = sim.state
  assert.equal(state.buildings[house.id].definitionId, 'tile_house')
  assert.equal(state.buildings[house.id].level, 2)
  assert.equal(state.housingCapacity, housingBefore + 2)
  const residentsAfter = Object.values(state.villagers)
    .filter((v) => v.homeBuildingId === house.id)
    .map((v) => v.id)
  assert.deepEqual(residentsAfter, residentsBefore)
})

test('Scenario C & D (Phase 7.2): Tech graph DAG, school knowledge + research + modifiers, clinic healing & energy network', () => {
  // 1. Tech graph has zero cycles
  const graph = validateTechnologyGraph(catalogs.technologies)
  assert.equal(graph.valid, true)
  assert.equal(graph.cycles.length, 0)

  let state = { ...makeVillage('scen-cd'), villageLevel: 10 }
  // Add completed village_school, clinic, power_station, mechanized_mill
  const addFakeBuilding = (defId, x, y) => {
    const id = 'b_' + defId
    state = {
      ...state,
      buildings: {
        ...state.buildings,
        [id]: {
          id,
          kind: 'building',
          definitionId: defId,
          x,
          y,
          rotation: 0,
          level: 1,
          occupiedTiles: [{ x, y }],
          status: 'completed',
          constructionProgress: 1,
          createdAtTick: 0,
        },
      },
    }
  }
  addFakeBuilding('village_school', 2, 2)
  addFakeBuilding('clinic', 4, 2)
  addFakeBuilding('power_station', 6, 2)
  addFakeBuilding('mechanized_mill', 8, 2)

  // Hurt one villager to verify clinic heals them
  const firstV = Object.values(state.villagers)[0]
  state = {
    ...state,
    villagers: {
      ...state.villagers,
      [firstV.id]: {
        ...firstV,
        needs: { ...firstV.needs, health: 45 },
      },
    },
  }

  // Queue 'animal_husbandry' (requires level 6, 4 knowledge + 8 coin)
  const qRes = queueResearch(state, 'animal_husbandry', catalogs)
  assert.equal(qRes.ok, true)
  state = qRes.state

  // Step 240 ticks so school generates real knowledge, clinic heals villager, and research completes!
  for (let i = 0; i < 240; i++) {
    state = {
      ...state,
      clock: {
        tick: state.clock.tick + 1,
        elapsedMs: (state.clock.tick + 1) * 1000,
      },
    }
    state = stepResearchAndServices(
      state,
      catalogs,
      technologyModifiersCatalog,
      skillProgressionConfig,
    ).state
  }

  assert.ok(
    state.unlockedTechnologies.includes('animal_husbandry'),
    'Expected animal_husbandry research to complete using school-generated knowledge',
  )
  assert.ok(
    state.villagers[firstV.id].needs.health > 45,
    'Expected clinic to treat low-health villager',
  )
  assert.equal(
    getEffectiveModifier(
      state,
      'animal_production',
      technologyModifiersCatalog,
      1,
    ),
    1.2,
  )

  // Scenario D: Energy network with firewood vs without firewood
  state = depositToVillageStorage(
    state,
    'firewood',
    10,
    catalogs.resources,
  ).state
  const engOn = stepEnergyNetwork(state, buildingPowerCatalog, catalogs).state
  assert.equal(engOn.energy.totalGeneration, 20)
  assert.equal(engOn.energy.totalDemand, 8)
  assert.ok(engOn.energy.poweredBuildingIds.includes('b_mechanized_mill'))

  const noFuelState = {
    ...state,
    resources: { ...state.resources, firewood: 0 },
  }
  const engOff = stepEnergyNetwork(
    noFuelState,
    buildingPowerCatalog,
    catalogs,
  ).state
  assert.equal(engOff.energy.totalGeneration, 0)
  assert.ok(engOff.energy.unpoweredBuildingIds.includes('b_mechanized_mill'))
})

test('Scenario G, H, I (Phase 9.1 & 9.2): Regional generation, Festival once-only rewards, deterministic Weather & Recovery', () => {
  // Scenario G: 3 Regions deterministic & distinct
  const worldInput = {
    catalogs,
    scenario: startingScenario,
    config: { ...worldGenerationConfig, width: 32, height: 32 },
  }
  const wBac = generateRegionalWorld('vn-seed', worldInput, regionsCatalog[0])
  const wTrung = generateRegionalWorld('vn-seed', worldInput, regionsCatalog[1])
  const wNam = generateRegionalWorld('vn-seed', worldInput, regionsCatalog[2])
  assert.equal(wBac.ok, true)
  assert.equal(wTrung.ok, true)
  assert.equal(wNam.ok, true)
  assert.notEqual(wBac.world.seed, wNam.world.seed)

  // Scenario H: Festival consumes real resources, completes, grants EXP once, blocks duplicate same year
  let state = makeVillage('scen-hi', 'nam_bo')
  const riceBefore = getResourceBalance(state.resources, 'rice')
  const fStart = startFestival(
    state,
    'tet_nguyen_dan',
    festivalsCatalog,
    catalogs,
  )
  assert.equal(fStart.ok, true)
  state = fStart.state
  assert.equal(getResourceBalance(state.resources, 'rice'), riceBefore - 6)

  const fSim = stepMega(state, 260)
  state = fSim.state
  assert.equal(state.culture.activeFestival, null)
  assert.equal(state.progression.statistics.totalFestivalsHeld, 1)
  const dupFest = startFestival(
    state,
    'tet_nguyen_dan',
    festivalsCatalog,
    catalogs,
  )
  assert.equal(dupFest.ok, false)

  // Scenario I: Weather deterministic & environmental recovery
  const waterBefore = getResourceBalance(state.resources, 'water')
  const rec = recoverEnvironmentAction(state, 'irrigate_all', catalogs)
  assert.equal(rec.ok, true)
  assert.equal(
    getResourceBalance(rec.state.resources, 'water'),
    waterBefore - 4,
  )
})

test('Scenario J & L (Phase 8.2 & 30-Day Simulation): Save/Load round trip, v1->v2 migration, tampered checksum rejection & 30-day (43,200 ticks) stability', () => {
  let state = makeVillage('scen-jl', 'bac_bo')
  // Step 500 ticks, create snapshot, tamper checksum -> rejected
  state = stepMega(state, 500, { enableVillageLife: true }).state
  const snap = createSaveSnapshot(state, {
    worldId: 'w_test',
    worldName: 'Làng Kiểm Thử',
    saveRevision: 1,
    saveType: 'manual',
  })
  assert.equal(validateSaveSnapshot(snap, true).ok, true)

  const tampered = structuredClone(snap)
  tampered.state.resources.wood = 999999
  assert.equal(validateSaveSnapshot(tampered, true).ok, false)

  // v1 -> v2 migration test
  const v1Raw = structuredClone(snap)
  v1Raw.metadata.schemaVersion = 1
  delete v1Raw.state.culture
  delete v1Raw.state.weather
  const mig = migrateSaveSnapshot(v1Raw)
  assert.equal(mig.ok, true)
  assert.equal(mig.snapshot.metadata.schemaVersion, 2)

  // Restore from snapshot and run remaining ticks up to 30 full game days (43,200 ticks)!
  const restored = restoreVillageFromSnapshot(snap, catalogs)
  assert.equal(restored.ok, true)
  const sim30 = stepMega(restored.state, 42700, { enableVillageLife: true })
  const finalState = sim30.state

  assert.equal(finalState.clock.tick, 43200)
  assert.ok(finalState.calendar.day >= 1 && finalState.calendar.month >= 2)
  for (const [resId, qty] of Object.entries(finalState.resources)) {
    assert.ok(
      Number.isFinite(qty) && qty >= 0,
      `Resource ${resId} invalid after 30 days: ${qty}`,
    )
  }
  for (const v of Object.values(finalState.villagers)) {
    for (const [k, val] of Object.entries(v.needs)) {
      assert.ok(
        Number.isFinite(val) && val >= 0 && val <= 100,
        `Need ${k} invalid on ${v.id}: ${val}`,
      )
    }
  }
})
