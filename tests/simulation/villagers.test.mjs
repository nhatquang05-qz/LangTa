import assert from 'node:assert/strict'
import test from 'node:test'
import {
  catalogs,
  constructionConfig,
  gameConfig,
  lifeStages,
  needThresholds,
  skillProgressionConfig,
  startingScenario,
  villagerDataBundle,
  villagerTraits,
  worldGenerationConfig,
} from '@langta/game-data'
import {
  areTraitsCompatible,
  assignVillagerHome,
  calculateSkillEfficiency,
  canTransitionVillagerState,
  changeVillagerOccupation,
  clampNeedValue,
  computeEffectiveTraitModifiers,
  createVillageState,
  demolishBuilding,
  findValidVillagerSpawnPositions,
  generateWorld,
  getAllVillagers,
  getAvailableHousingCapacity,
  getAverageHappiness,
  getBuildingsByDefinition,
  getHomeResidents,
  getHousedPopulation,
  getLifeStageFromAge,
  getNeedWarningLevel,
  getPopulationSummary,
  getTotalPopulation,
  getVillagerById,
  getVillagersByOccupation,
  getWorkingAgePopulation,
  grantVillagerSkillExperience,
  isOccupationEligible,
  isWorkingEligible,
  placeBuilding,
  setVillagerState,
  stepVillageTick,
  tileAt,
  unassignVillagerHome,
  updateVillagerNeed,
  validateBuildingPlacement,
  validateTraitCatalog,
} from '@langta/simulation'

function makeVillage(
  seed = 'song-hong',
  size = 32,
  scenario = startingScenario,
) {
  const w = generateWorld(seed, {
    catalogs,
    scenario,
    config: { ...worldGenerationConfig, width: size, height: size },
  })
  assert.ok(w.ok)
  return createVillageState(w.world, catalogs, scenario, villagerDataBundle)
}

test('villager generation is deterministic, independent of world gen, and produces valid Vietnamese identities across 25 seeds', () => {
  const a1 = makeVillage('song-hong')
  const a2 = makeVillage('song-hong')
  const b = makeVillage('song-da')
  assert.deepEqual(a1.villagers, a2.villagers)
  assert.notDeepEqual(a1.villagers, b.villagers)

  // Changing villager name catalog does not alter world tiles
  const altBundle = {
    ...villagerDataBundle,
    names: {
      ...villagerDataBundle.names,
      familyNames: ['Nguyễn'],
    },
  }
  const w1 = generateWorld('song-hong', {
    catalogs,
    scenario: startingScenario,
    config: worldGenerationConfig,
  })
  assert.ok(w1.ok)
  const vAlt = createVillageState(
    w1.world,
    catalogs,
    startingScenario,
    altBundle,
  )
  assert.deepEqual(
    vAlt.world.tiles.map((t) => t.terrainId),
    a1.world.tiles.map((t) => t.terrainId),
  )

  for (let i = 0; i < 25; i++) {
    const state = makeVillage('vseed-' + i)
    const villagers = getAllVillagers(state)
    assert.equal(villagers.length, 5)
    assert.equal(getTotalPopulation(state), 5)
    assert.equal(getWorkingAgePopulation(state, lifeStages), 5)
    assert.equal(state.workforcePool, 5)
    assert.equal(getHousedPopulation(state), 5)
    assert.equal(getAvailableHousingCapacity(state), 1)

    const ids = new Set()
    const tiles = new Set()
    for (const v of villagers) {
      assert.ok(!ids.has(v.id))
      ids.add(v.id)
      assert.equal(v.fullName.split(' ').length, 3)
      assert.ok(v.age >= 18 && v.age <= 50)
      assert.equal(v.lifeStage, 'adult')
      assert.equal(v.state, 'IDLE')
      assert.ok(v.traits.length >= 1 && v.traits.length <= 3)
      assert.equal(areTraitsCompatible(v.traits, villagerTraits), true)
      assert.ok(v.homeBuildingId !== null)
      const tile = tileAt(state.world, v.position.x, v.position.y)
      assert.ok(tile && !tile.waterBody && !tile.buildingId)
      const key = `${v.position.x},${v.position.y}`
      assert.ok(!tiles.has(key), 'distinct spawn tiles')
      tiles.add(key)
    }
  }
})

test('life stages, traits catalog validation, incompatibility and effective modifiers work accurately', () => {
  assert.deepEqual(validateTraitCatalog(villagerTraits), [])
  assert.equal(getLifeStageFromAge(5, lifeStages), 'child')
  assert.equal(getLifeStageFromAge(15, lifeStages), 'teenager')
  assert.equal(getLifeStageFromAge(30, lifeStages), 'adult')
  assert.equal(getLifeStageFromAge(65, lifeStages), 'elder')
  assert.equal(isWorkingEligible(10, lifeStages), false)
  assert.equal(isWorkingEligible(25, lifeStages), true)
  assert.equal(isOccupationEligible(65, lifeStages), false)

  assert.equal(
    areTraitsCompatible(['hardworking', 'lazy'], villagerTraits),
    false,
  )
  assert.equal(
    areTraitsCompatible(['hardworking', 'hardworking'], villagerTraits),
    false,
  )
  assert.equal(
    areTraitsCompatible(['hardworking', 'careful'], villagerTraits),
    true,
  )

  const mods = computeEffectiveTraitModifiers(
    ['hardworking', 'skilled_hands'],
    villagerTraits,
  )
  assert.ok(Math.abs(mods.workEfficiency - 0.2) < 1e-9)
  assert.ok(Math.abs(mods.craftingEfficiency - 0.15) < 1e-9)
})

test('skills, experience gain, level up, max clamp, needs clamping and warning levels', () => {
  const v0 = makeVillage('skill-test')
  const snapshot = structuredClone(v0)
  const id = getAllVillagers(v0)[0].id

  const gained = grantVillagerSkillExperience(
    v0,
    id,
    'farming',
    100,
    skillProgressionConfig,
  )
  assert.equal(gained.ok, true)
  // Original state immutable
  assert.deepEqual(v0, snapshot)
  assert.ok(gained.villager.skills.farming.level >= 2)
  assert.ok(
    gained.events.some((e) => e.type === 'VILLAGER_SKILL_EXPERIENCE_GAINED'),
  )
  assert.ok(gained.events.some((e) => e.type === 'VILLAGER_SKILL_LEVEL_UP'))
  assert.ok(calculateSkillEfficiency(5, skillProgressionConfig) > 1)

  // Huge EXP clamps cleanly at maxLevel (10)
  const maxed = grantVillagerSkillExperience(
    gained.state,
    id,
    'farming',
    999999,
    skillProgressionConfig,
  )
  assert.equal(maxed.ok, true)
  assert.equal(maxed.villager.skills.farming.level, 10)
  assert.equal(maxed.villager.skills.farming.experience, 0)

  // Needs clamping and warning thresholds
  assert.equal(clampNeedValue(-50, needThresholds), 0)
  assert.equal(clampNeedValue(150, needThresholds), 100)
  assert.equal(getNeedWarningLevel(15, needThresholds), 'critical')
  assert.equal(getNeedWarningLevel(35, needThresholds), 'low')
  assert.equal(getNeedWarningLevel(55, needThresholds), 'normal')
  assert.equal(getNeedWarningLevel(85, needThresholds), 'good')

  const hurt = updateVillagerNeed(
    maxed.state,
    id,
    'health',
    -200,
    needThresholds,
  )
  assert.equal(hurt.ok, true)
  assert.equal(hurt.villager.needs.health, 0)
  assert.ok(hurt.events.some((e) => e.type === 'VILLAGER_NEED_CHANGED'))
})

test('occupation changes validate unlocks, preserve skills, and state machine validates transitions', () => {
  const v0 = makeVillage('occ-test')
  const id = getAllVillagers(v0)[0].id
  const skilled = grantVillagerSkillExperience(
    v0,
    id,
    'farming',
    120,
    skillProgressionConfig,
  ).state
  const levelBefore = getVillagerById(skilled, id).skills.farming.level

  const changed = changeVillagerOccupation(
    skilled,
    id,
    'builder',
    catalogs,
    lifeStages,
  )
  assert.equal(changed.ok, true)
  assert.equal(changed.villager.occupationId, 'builder')
  // Skills from old occupation are preserved
  assert.equal(changed.villager.skills.farming.level, levelBefore)
  assert.ok(
    getVillagersByOccupation(changed.state, 'builder').some((v) => v.id === id),
  )

  // Rejects unknown, locked MVP (level 2 carpenter), and future (merchant)
  assert.equal(
    changeVillagerOccupation(skilled, id, 'unknown', catalogs, lifeStages).ok,
    false,
  )
  assert.equal(
    changeVillagerOccupation(skilled, id, 'carpenter', catalogs, lifeStages)
      .error,
    'OCCUPATION_LOCKED',
  )
  assert.equal(
    changeVillagerOccupation(skilled, id, 'merchant', catalogs, lifeStages)
      .error,
    'OCCUPATION_UNSUPPORTED',
  )

  // State machine transitions
  assert.equal(canTransitionVillagerState('IDLE', 'WAITING'), true)
  assert.equal(canTransitionVillagerState('UNAVAILABLE', 'WORKING'), false)
  const waitRes = setVillagerState(changed.state, id, 'WAITING')
  assert.equal(waitRes.ok, true)
  assert.equal(waitRes.villager.state, 'WAITING')
})

test('housing assignment enforces capacity, rejects unfinished homes, and cleans up on demolition', () => {
  const v0 = makeVillage('house-test')
  const houses = getBuildingsByDefinition(v0, 'straw_house').sort((a, b) =>
    a.id.localeCompare(b.id),
  )
  assert.equal(houses.length, 2)
  assert.equal(getHomeResidents(v0, houses[0].id).length, 3)
  assert.equal(getHomeResidents(v0, houses[1].id).length, 2)

  // House 0 is full (3/3), assigning another villager fails
  const residentInHouse1 = getHomeResidents(v0, houses[1].id)[0]
  const fullErr = assignVillagerHome(
    v0,
    residentInHouse1.id,
    houses[0].id,
    catalogs,
  )
  assert.equal(fullErr.ok, false)
  assert.equal(fullErr.error, 'HOME_FULL')

  // Unassign then reassign back to house 1
  const unRes = unassignVillagerHome(v0, residentInHouse1.id)
  assert.equal(unRes.ok, true)
  assert.equal(unRes.villager.homeBuildingId, null)
  const reRes = assignVillagerHome(
    unRes.state,
    residentInHouse1.id,
    houses[1].id,
    catalogs,
  )
  assert.equal(reRes.ok, true)
  assert.equal(reRes.villager.homeBuildingId, houses[1].id)

  // Place a 3rd straw_house (unfinished) near spawn -> cannot assign villager until completed!
  const cx = v0.world.spawn.x + Math.floor(v0.world.spawn.width / 2)
  const cy = v0.world.spawn.y + Math.floor(v0.world.spawn.height / 2)
  let spot = null
  let bestDist = Infinity
  for (let y = 0; y < v0.world.height; y++) {
    for (let x = 0; x < v0.world.width; x++) {
      const d = Math.abs(x - cx) + Math.abs(y - cy)
      if (d >= bestDist) continue
      if (
        validateBuildingPlacement(
          reRes.state,
          { definitionId: 'straw_house', x, y },
          catalogs,
        ).length === 0
      ) {
        spot = { x, y }
        bestDist = d
      }
    }
  }
  assert.ok(spot)
  const placed = placeBuilding(
    reRes.state,
    { definitionId: 'straw_house', x: spot.x, y: spot.y },
    catalogs,
    constructionConfig,
  )
  assert.equal(placed.ok, true)
  const unfinishedErr = assignVillagerHome(
    placed.state,
    residentInHouse1.id,
    placed.building.id,
    catalogs,
  )
  assert.equal(unfinishedErr.ok, false)
  assert.equal(unfinishedErr.error, 'HOME_NOT_COMPLETED')

  // Complete 3rd house with real villager construction work, move resident into it, then demolish it -> never dangling!
  let built = placed.state
  for (let i = 0; i < 200; i++) {
    built = stepVillageTick(
      built,
      gameConfig,
      catalogs,
      constructionConfig,
    ).state
    if (built.buildings[placed.building.id]?.status === 'completed') break
  }
  const moved = assignVillagerHome(
    built,
    residentInHouse1.id,
    placed.building.id,
    catalogs,
  )
  assert.equal(moved.ok, true)
  const demolished = demolishBuilding(
    moved.state,
    { instanceId: placed.building.id },
    catalogs,
  )
  assert.equal(demolished.ok, true)
  const afterResident = getVillagerById(demolished.state, residentInHouse1.id)
  assert.notEqual(afterResident.homeBuildingId, placed.building.id)
  assert.ok(
    afterResident.homeBuildingId === null ||
      Boolean(demolished.state.buildings[afterResident.homeBuildingId]),
  )
})

test('registry scales cleanly to 5, 50, 100 and 500 villagers with valid spawn positions', () => {
  const baseWorld = generateWorld('scale-seed', {
    catalogs,
    scenario: startingScenario,
    config: { ...worldGenerationConfig, width: 64, height: 64 },
  })
  assert.ok(baseWorld.ok)

  for (const count of [5, 50, 100, 500]) {
    const state = createVillageState(
      baseWorld.world,
      catalogs,
      { ...startingScenario, population: count },
      villagerDataBundle,
    )
    const summary = getPopulationSummary(state, lifeStages)
    assert.equal(summary.total, count)
    assert.equal(summary.workingAge, count)
    assert.equal(getAverageHappiness(state), 65)
    assert.equal(state.workforcePool, count)
  }

  // Verify spawn error when requesting impossible count
  const tinyFail = findValidVillagerSpawnPositions(
    baseWorld.world,
    {},
    {},
    10000,
    catalogs,
  )
  assert.equal(tinyFail.ok, false)
})
