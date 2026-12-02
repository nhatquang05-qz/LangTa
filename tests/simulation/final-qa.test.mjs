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
  buyFromLocalMerchant,
  claimLocalQuestReward,
  createVillageState,
  evaluateLocalQuests,
  evaluateTutorialSteps,
  gatheringToLogisticsHandler,
  generateWorld,
  getLocalMerchantOffers,
  getResourceBalance,
  sellToLocalMerchant,
  stepVillageTick,
} from '@langta/simulation'

function makeVillage(seed = 'qa-100') {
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
    'bac_bo',
    regionsCatalog[0],
  )
}

test('Phase 10.2.6 & 11.4: Local NPC Merchant prevents arbitrage & Local Quests/Tutorial reflect real simulation state', () => {
  let state = makeVillage('qa-merchant-quests')
  const offers = getLocalMerchantOffers(state, catalogs)
  for (const o of offers) {
    assert.ok(
      o.buyPrice > o.sellPrice,
      `Anti-arbitrage check failed for ${o.resourceId}: buy=${o.buyPrice}, sell=${o.sellPrice}`,
    )
  }

  const coins0 = getResourceBalance(state.resources, 'coin')
  const bought = buyFromLocalMerchant(state, 'wood', 5, catalogs)
  assert.equal(bought.ok, true)
  const sold = sellToLocalMerchant(bought.state, 'wood', 5, catalogs)
  assert.equal(sold.ok, true)
  assert.ok(
    getResourceBalance(sold.state.resources, 'coin') < coins0,
    'Buy then sell must strictly lose coin (no arbitrage)',
  )

  // Tutorial step 1 requires real tick >= 5 (not just UI click)
  assert.equal(evaluateTutorialSteps(state, 0)[0].completed, false)

  // Quests claim once-only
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
  const q1 = evaluateLocalQuests(state).find((q) => q.questId === 'q_ch1_build')
  assert.equal(q1?.completed, true)
  const claim1 = claimLocalQuestReward(state, 'q_ch1_build')
  assert.equal(claim1.ok, true)
  const claim2 = claimLocalQuestReward(claim1.state, 'q_ch1_build')
  assert.equal(claim2.ok, false)
})

test('Phase 11.7.5: 100-Day Headless Simulation (144,000 ticks) stability & zero NaN/Infinity', () => {
  let state = makeVillage('qa-100-days')
  const opts = {
    jobDefs: jobDefinitions,
    schedulerConfig: jobSchedulerConfig,
    lifeStages,
    skillConfig: skillProgressionConfig,
    gatheringOutputHandler: gatheringToLogisticsHandler,
    enablePhysicalLogistics: true,
    enableVillageLife: true,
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
  }

  const startMs = performance.now()
  for (let i = 0; i < 144_000; i++) {
    state = stepVillageTick(
      state,
      gameConfig,
      catalogs,
      constructionConfig,
      undefined,
      navigationConfig,
      villagerTraits,
      buildingAccessOffsets,
      undefined,
      opts,
    ).state
  }
  const elapsedMs = performance.now() - startMs

  assert.equal(state.clock.tick, 144_000)
  assert.ok(
    state.calendar.month >= 4,
    'Expected calendar to advance past 3 months (100 days)',
  )
  for (const [resId, qty] of Object.entries(state.resources)) {
    assert.ok(
      Number.isFinite(qty) && qty >= 0,
      `Invalid resource ${resId}: ${qty}`,
    )
  }
  for (const v of Object.values(state.villagers)) {
    for (const [k, val] of Object.entries(v.needs)) {
      assert.ok(
        Number.isFinite(val) && val >= 0 && val <= 100,
        `Invalid need ${k}: ${val}`,
      )
    }
  }
  assert.ok(
    elapsedMs < 30_000,
    `100-day sim should complete cleanly, took ${elapsedMs.toFixed(1)}ms`,
  )
})
