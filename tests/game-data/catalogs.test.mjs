import assert from 'node:assert/strict'
import test from 'node:test'
import {
  balance,
  catalogs,
  createRegistry,
  gameConfig,
  registry,
  startingScenario,
  validateGameData,
} from '@langta/game-data'

function invalid(change, match) {
  const args = structuredClone([
    catalogs,
    startingScenario,
    balance,
    gameConfig,
  ])
  change(...args)
  assert.match(validateGameData(...args).join('\n'), match)
}
test('complete default catalogs pass structural, reference and reachability checks', () => {
  assert.deepEqual(
    validateGameData(catalogs, startingScenario, balance, gameConfig),
    [],
  )
  assert.deepEqual(
    Object.fromEntries(
      Object.keys(registry).map((key) => [key, catalogs[key].length]),
    ),
    {
      resources: 39,
      buildings: 48,
      crops: 7,
      animals: 6,
      occupations: 16,
      recipes: 14,
      terrain: 10,
      technologies: 10,
      villageLevels: 50,
      villagers: 1,
    },
  )
})
test('registry looks up IDs and categories within each catalog and supports MVP selection', () => {
  assert.equal(registry.resources.get('rice').name, 'Gạo')
  assert.equal(registry.resources.get('knowledge').storage, 'ledger')
  assert.equal(registry.buildings.get('straw_house').housingCapacity, 3)
  assert.equal(registry.buildings.byCategory('housing').length, 4)
  assert.deepEqual(registry.resources.byCategory('missing'), [])
  assert.equal(registry.buildings.get('missing'), undefined)
  assert.equal(
    createRegistry(catalogs.buildings, 'mvp').get('power_station'),
    undefined,
  )
  assert.throws(
    () => createRegistry([catalogs.resources[0], catalogs.resources[0]]),
    /Duplicate/,
  )
})
test('IDs must be unique within a catalog and use snake_case', () => {
  invalid((d) => d.resources.push(d.resources[0]), /resources.wood.id/)
  invalid((d) => {
    d.buildings[0].id = 'BadHouse'
  }, /BadHouse.id/)
})
test('missing records and malformed nested fields produce diagnostics instead of throwing', () => {
  invalid((d) => {
    delete d.buildings[0].unlock
  }, /buildings.straw_house.unlock: expected record/)
  invalid((d) => {
    d.recipes[0].inputs = null
  }, /recipes.mill_paddy.inputs: expected array/)
  invalid((d) => {
    d.animals[0].reproduction = null
  }, /animals.chicken.reproduction: expected record/)
})
test('milling has two outputs and recipe references are reciprocal', () => {
  assert.deepEqual(registry.recipes.get('mill_paddy').outputs, [
    { resourceId: 'rice', amount: 4 },
    { resourceId: 'rice_bran', amount: 1 },
  ])
  assert.ok(
    registry.buildings.get('rice_mill').recipeIds.includes('mill_paddy'),
  )
  invalid((d) => {
    d.recipes[0].inputs[0].resourceId = 'unknown'
  }, /mill_paddy.inputs\[0\].resourceId/)
  invalid((d) => {
    d.recipes[0].occupationId = 'missing'
  }, /mill_paddy.occupationId/)
  invalid((d) => {
    d.buildings.find((b) => b.id === 'rice_mill').recipeIds = []
  }, /mill_paddy.buildingId/)
})
test('costs, yields, durations, dimensions and capacities reject out-of-range values', () => {
  invalid((d) => {
    d.recipes[0].outputs[0].amount = -1
  }, /outputs\[0\].amount/)
  invalid((d) => {
    d.recipes[0].productionMinutes = 0
  }, /productionMinutes/)
  invalid((d) => {
    d.recipes[0].workers = 4
  }, /mill_paddy.workers/)
  invalid((d) => {
    d.buildings[0].constructionCost[0].amount = NaN
  }, /constructionCost\[0\].amount/)
  invalid((d) => {
    d.buildings[0].footprint.height = 0
  }, /footprint.height/)
  invalid((d) => {
    d.buildings[0].housingCapacity = 0
  }, /housingCapacity/)
  invalid((d) => {
    d.buildings[0].workerCapacity = -1
  }, /workerCapacity/)
})
test('cycles in prerequisites and building upgrades identify the field and cycle', () => {
  invalid((d) => {
    d.technologies.find((t) => t.id === 'crop_rotation').unlock.technologyIds =
      ['irrigation']
  }, /unlock.technologyIds: dependency cycle/)
  invalid((d) => {
    d.buildings.find((b) => b.id === 'tile_house').upgrades = ['straw_house']
  }, /upgrades: dependency cycle/)
})
test('unknown gates, broken effects and future-only MVP prerequisites fail', () => {
  invalid((d) => {
    d.buildings[0].unlock.villageLevel = 51
  }, /straw_house.unlock.villageLevel/)
  invalid((d) => {
    d.buildings[0].unlock.technologyIds = ['mist']
  }, /unknown technologies ID mist/)
  invalid((d) => {
    d.technologies[0].effects[0].id = 'unknown'
  }, /crop_rotation.effects/)
  invalid((d) => {
    d.buildings[0].constructionCost[0].resourceId = 'iron'
  }, /MVP depends on future iron/)
})
test('progression covers six stages and rejects a missing or unreachable level', () => {
  assert.deepEqual(
    [1, 6, 11, 21, 31, 41, 50].map(
      (n) => registry.villageLevels.get('village_level_' + n).category,
    ),
    [
      'hamlet',
      'settlement',
      'village',
      'craft_village',
      'model_village',
      'town',
      'town',
    ],
  )
  invalid((d) => d.villageLevels.splice(19, 1), /missing 20/)
  invalid((d) => {
    d.villageLevels[1].requirements.buildings = ['rice_mill']
  }, /dependency cycle/)
})
test('an otherwise valid producer cannot supply its own prerequisite', () => {
  invalid((d) => {
    d.buildings.find((b) => b.id === 'carpentry_shop').constructionCost = [
      { resourceId: 'plank', amount: 1 },
    ]
  }, /carpentry_shop.constructionCost: no supply/)
})
test('founding stock fits the warehouse and population fits six beds', () => {
  assert.equal(startingScenario.population, 5)
  assert.deepEqual(startingScenario.world, {
    width: 32,
    height: 32,
    tileSizePx: 32,
  })
  assert.equal(startingScenario.startDay, 1)
  assert.equal(startingScenario.startMinute, 360)
  assert.deepEqual(
    Object.fromEntries(
      startingScenario.resources.map((r) => [r.resourceId, r.amount]),
    ),
    { wood: 50, stone: 30, bamboo: 30, rice: 100, water: 100, coin: 200 },
  )
  invalid((_, s) => {
    s.population = 7
  }, /scenario.population: exceeds housing/)
  invalid((d) => {
    d.buildings.find((b) => b.id === 'storehouse').storageCapacity = 309
  }, /exceeds physical storage/)
  invalid((_, s) => {
    s.resources = s.resources.filter((r) => r.resourceId !== 'rice')
  }, /missing edible food/)
  invalid((d) => {
    d.resources.find((r) => r.id === 'coin').storage = 'warehouse'
  }, /coin.storage/)
})
test('clock units and supported speed multipliers are explicit', () => {
  assert.equal(gameConfig.tickDurationMs, 1000)
  assert.equal(balance.realMinutesPerGameDay, 24)
  assert.equal(
    (balance.realMinutesPerGameDay * 60 * 1000) / gameConfig.tickDurationMs,
    1440,
  )
  assert.deepEqual(balance.speeds, [0, 1, 2, 5, 10])
  assert.equal(balance.offlineProgression, false)
  invalid((_d, _s, b) => {
    b.realMinutesPerGameDay = 0
  }, /realMinutesPerGameDay/)
  invalid((_d, _s, b) => {
    b.speeds = [1, 2]
  }, /balance.speeds/)
})
test('crops, animals, terrain, villagers and schedules have valid references and defaults', () => {
  invalid((d) => {
    d.crops[0].suitableTerrain = ['deep_water']
  }, /not farmable/)
  invalid((d) => {
    d.animals[0].housingIds = ['missing']
  }, /housingIds/)
  invalid((d) => {
    d.terrain[0].deposits = ['missing']
  }, /grass.deposits/)
  invalid((d) => {
    d.villagers[0].needs.thirst = 101
  }, /needs.thirst/)
  invalid((d) => {
    d.villagers[0].schedule[1].startMinute = 0
  }, /schedule\[1\].startMinute/)
})
test('review guards catch duplicate list entries, unsupplied maintenance and livestock terrain', () => {
  assert.deepEqual(registry.buildings.get('chicken_coop').allowedTerrain, [
    'grass',
    'dirt',
  ])
  assert.deepEqual(registry.crops.get('sugarcane').unlock.technologyIds, [
    'crop_rotation',
  ])
  invalid((d) => {
    d.buildings[0].allowedTerrain = ['grass', 'grass']
  }, /straw_house.allowedTerrain: duplicate/)
  invalid((d) => {
    d.crops[0].seasons = ['spring', 'spring']
  }, /paddy.seasons: duplicate/)
  invalid((d) => {
    d.buildings.find((b) => b.id === 'carpentry_shop').dailyMaintenance = [
      { resourceId: 'plank', amount: 1 },
    ]
  }, /carpentry_shop.constructionCost: no supply/)
})
