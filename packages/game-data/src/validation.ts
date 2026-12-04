import { checkSupplyPaths } from './reachability.ts'
import { shapeErrors } from './shapes.ts'
import type {
  GameCatalogs,
  GameBalanceConfig,
  StartingScenario,
  ResourceAmount,
  Definition,
  Unlockable,
  UnlockTarget,
  GameConfig,
} from '@langta/shared'

const catalogNames = [
  'resources',
  'buildings',
  'crops',
  'animals',
  'occupations',
  'recipes',
  'terrain',
  'technologies',
  'villageLevels',
  'villagers',
] as const
const unlockTargets: UnlockTarget[] = [
  'buildings',
  'crops',
  'animals',
  'occupations',
  'recipes',
]
const skillNames = [
  'farming',
  'fishing',
  'construction',
  'crafting',
  'cooking',
  'animal_care',
  'gathering',
  'logistics',
  'trading',
  'research',
] as const
const needNames = [
  'hunger',
  'thirst',
  'energy',
  'health',
  'happiness',
  'hygiene',
  'social',
] as const
type Catalog = keyof GameCatalogs
const node = (catalog: Catalog, id: string) => catalog + '.' + id

// Edges point from a definition to a prerequisite. Include the source field in diagnostics.
function checkCycles(
  edges: Map<string, { to: string; field: string }[]>,
  errors: string[],
) {
  const done = new Set<string>()
  const active = new Set<string>()
  const path: string[] = []
  function visit(id: string) {
    if (done.has(id)) return
    active.add(id)
    path.push(id)
    for (const { to, field } of edges.get(id) ?? []) {
      if (active.has(to))
        errors.push(
          field +
            ': dependency cycle ' +
            [...path.slice(path.indexOf(to)), to].join(' -> '),
        )
      else visit(to)
    }
    active.delete(id)
    path.pop()
    done.add(id)
  }
  for (const id of edges.keys()) visit(id)
}

export function validateGameData(
  data: GameCatalogs,
  scenario: StartingScenario,
  balance: GameBalanceConfig,
  clock: GameConfig,
): string[] {
  const errors = shapeErrors({ data, scenario, balance, clock })
  if (errors.length) return errors
  const fail = (field: string, reason: string) => {
    errors.push(field + ': ' + reason)
  }
  const range = (
    field: string,
    value: number,
    min: number,
    max = Infinity,
    integer = true,
  ) => {
    if (
      !Number.isFinite(value) ||
      (integer && !Number.isSafeInteger(value)) ||
      value < min ||
      value > max
    )
      fail(field, 'invalid value ' + value)
  }
  const nonempty = (field: string, values: readonly unknown[]) => {
    if (!values?.length) fail(field, 'expected at least one entry')
  }
  const unique = (field: string, values: readonly unknown[]) => {
    if (new Set(values).size !== values.length) fail(field, 'duplicate entry')
  }
  const idPattern = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/
  function metadata(path: string, d: Definition) {
    if (!idPattern.test(d.id)) fail(path + '.id', 'expected snake_case')
    for (const key of ['name', 'description', 'category'] as const)
      if (!d[key]?.trim()) fail(path + '.' + key, 'required')
    if (!['mvp', 'future'].includes(d.tier))
      fail(path + '.tier', 'unknown content tier')
  }
  const indexed = new Map<string, Definition>()
  for (const group of catalogNames) {
    nonempty(group, data[group])
    for (const d of data[group]) {
      const path = node(group, d.id)
      metadata(path, d)
      if (indexed.has(path)) fail(path + '.id', 'duplicate')
      indexed.set(path, d)
    }
  }
  function ref(field: string, group: Catalog, id: string, owner?: Definition) {
    const target = indexed.get(node(group, id))
    if (!target) fail(field, 'unknown ' + group + ' ID ' + id)
    else if (owner?.tier === 'mvp' && target.tier === 'future')
      fail(field, 'MVP depends on future ' + id)
    return target
  }
  function amounts(
    field: string,
    items: ResourceAmount[],
    owner?: Definition,
    required = false,
  ) {
    if (required) nonempty(field, items)
    unique(
      field,
      items.map((i) => i.resourceId),
    )
    items.forEach((item, index) => {
      const path = field + '[' + index + ']'
      ref(path + '.resourceId', 'resources', item.resourceId, owner)
      range(path + '.amount', item.amount, 1)
    })
  }
  const dependencies = new Map<string, { to: string; field: string }[]>()
  const upgrades = new Map<string, { to: string; field: string }[]>()
  function edge(
    graph: typeof dependencies,
    from: string,
    to: string,
    field: string,
  ) {
    const list = graph.get(from) ?? []
    list.push({ to, field })
    graph.set(from, list)
  }
  function prerequisite(
    path: string,
    field: string,
    owner: Definition,
    group: Catalog,
    id: string,
  ) {
    ref(path + '.' + field, group, id, owner)
    edge(dependencies, path, node(group, id), path + '.' + field)
  }
  const levels = new Map(data.villageLevels.map((l) => [l.level, l]))
  function levelRequirement(
    path: string,
    field: string,
    owner: Definition,
    value: number,
  ) {
    range(path + '.' + field, value, 1, 50)
    const level = levels.get(value)
    if (level) prerequisite(path, field, owner, 'villageLevels', level.id)
    else fail(path + '.' + field, 'missing village level ' + value)
  }
  for (const group of [...unlockTargets, 'technologies'] as const) {
    for (const d of data[group]) {
      const path = node(group, d.id)
      levelRequirement(path, 'unlock.villageLevel', d, d.unlock.villageLevel)
      unique(path + '.unlock.technologyIds', d.unlock.technologyIds)
      for (const id of d.unlock.technologyIds) {
        prerequisite(path, 'unlock.technologyIds', d, 'technologies', id)
        if (
          group !== 'technologies' &&
          !data.technologies
            .find((t) => t.id === id)
            ?.effects.some((e) => e.catalog === group && e.id === d.id)
        )
          fail(
            path + '.unlock.technologyIds',
            'missing reciprocal effect on ' + id,
          )
      }
    }
  }
  for (const d of data.resources) {
    const p = node('resources', d.id)
    if (
      d.supply !== undefined &&
      !['trade', 'village_activity'].includes(d.supply?.kind)
    )
      fail(p + '.supply.kind', 'unknown supply source')
    if (d.supply?.kind === 'trade')
      ref(p + '.supply.buildingId', 'buildings', d.supply.buildingId, d)
    if (typeof d.tradable !== 'boolean')
      fail(p + '.tradable', 'expected boolean')
    if (!d.unit?.trim()) fail(p + '.unit', 'required')
    if (!['warehouse', 'ledger'].includes(d.storage))
      fail(p + '.storage', 'unknown storage')
    if (['coin', 'knowledge'].includes(d.id) && d.storage !== 'ledger')
      fail(p + '.storage', 'expected ledger')
    if (d.shelfLifeDays !== null)
      range(p + '.shelfLifeDays', d.shelfLifeDays, 1)
  }
  for (const d of data.buildings) {
    const p = node('buildings', d.id)
    range(p + '.footprint.width', d.footprint.width, 1)
    range(p + '.footprint.height', d.footprint.height, 1)
    for (const key of [
      'workerCapacity',
      'housingCapacity',
      'storageCapacity',
      'pollution',
      'culturalValue',
    ] as const)
      range(p + '.' + key, d[key], 0)
    if (d.category === 'housing')
      range(p + '.housingCapacity', d.housingCapacity, 1)
    range(p + '.constructionMinutes', d.constructionMinutes, 1)
    amounts(p + '.constructionCost', d.constructionCost, d)
    amounts(p + '.dailyMaintenance', d.dailyMaintenance, d)
    nonempty(p + '.allowedTerrain', d.allowedTerrain)
    unique(p + '.allowedTerrain', d.allowedTerrain)
    for (const id of d.allowedTerrain) {
      ref(p + '.allowedTerrain', 'terrain', id, d)
      if (data.terrain.find((t) => t.id === id)?.buildable === false)
        fail(p + '.allowedTerrain', 'unbuildable terrain ' + id)
    }
    unique(p + '.recipeIds', d.recipeIds)
    for (const id of d.recipeIds) {
      ref(p + '.recipeIds', 'recipes', id)
      if (data.recipes.find((r) => r.id === id)?.buildingId !== d.id)
        fail(p + '.recipeIds', 'recipe assigned to another building ' + id)
    }
    unique(p + '.upgrades', d.upgrades)
    for (const id of d.upgrades) {
      ref(p + '.upgrades', 'buildings', id)
      edge(upgrades, p, node('buildings', id), p + '.upgrades')
    }
    if (!idPattern.test(d.assetKey)) fail(p + '.assetKey', 'invalid asset key')
  }
  for (const d of data.recipes) {
    const p = node('recipes', d.id)
    amounts(p + '.inputs', d.inputs, d, true)
    amounts(p + '.outputs', d.outputs, d, true)
    range(p + '.productionMinutes', d.productionMinutes, 1)
    prerequisite(p, 'buildingId', d, 'buildings', d.buildingId)
    prerequisite(p, 'occupationId', d, 'occupations', d.occupationId)
    const b = data.buildings.find((b) => b.id === d.buildingId)
    range(p + '.workers', d.workers, 1, b?.workerCapacity)
    if (b && !b.recipeIds.includes(d.id))
      fail(p + '.buildingId', 'missing reciprocal recipeIds entry')
  }
  for (const d of data.terrain) {
    const p = node('terrain', d.id)
    range(p + '.movementCost', d.movementCost, 1)
    if (!idPattern.test(d.assetKey)) fail(p + '.assetKey', 'invalid asset key')
    unique(p + '.deposits', d.deposits)
    d.deposits.forEach((id) => ref(p + '.deposits', 'resources', id))
  }
  for (const d of data.crops) {
    const p = node('crops', d.id)
    prerequisite(p, 'buildingId', d, 'buildings', d.buildingId)
    nonempty(p + '.growthStages', d.growthStages)
    nonempty(p + '.seasons', d.seasons)
    unique(p + '.seasons', d.seasons)
    nonempty(p + '.suitableTerrain', d.suitableTerrain)
    unique(p + '.suitableTerrain', d.suitableTerrain)
    if (
      d.seasons.some(
        (s) => !['spring', 'summer', 'autumn', 'winter'].includes(s),
      )
    )
      fail(p + '.seasons', 'unknown season')
    for (const id of d.suitableTerrain) {
      ref(p + '.suitableTerrain', 'terrain', id, d)
      if (data.terrain.find((t) => t.id === id)?.farmable === false)
        fail(p + '.suitableTerrain', 'not farmable ' + id)
    }
    range(p + '.growthDays', d.growthDays, 1)
    if (d.growthTicks !== undefined) range(p + '.growthTicks', d.growthTicks, 1)
    range(p + '.waterPerDay', d.waterPerDay, 0)
    if (d.regrowthDays !== null) range(p + '.regrowthDays', d.regrowthDays, 1)
    amounts(p + '.harvest', d.harvest, d, true)
    amounts(p + '.seedCost', d.seedCost, d)
  }
  for (const d of data.animals) {
    const p = node('animals', d.id)
    nonempty(p + '.housingIds', d.housingIds)
    unique(p + '.housingIds', d.housingIds)
    for (const id of d.housingIds)
      prerequisite(p, 'housingIds', d, 'buildings', id)
    for (const key of [
      'growthDays',
      'waterPerDay',
      'productionIntervalDays',
    ] as const)
      range(p + '.' + key, d[key], 1)
    range(p + '.health', d.health, 1, 100)
    for (const key of ['minimumAgeDays', 'intervalDays', 'offspring'] as const)
      range(
        p + '.reproduction.' + key,
        d.reproduction[key],
        key === 'minimumAgeDays' ? d.growthDays : 1,
      )
    amounts(p + '.dailyFeed', d.dailyFeed, d, true)
    amounts(p + '.outputs', d.outputs, d, true)
    amounts(p + '.harvestOutputs', d.harvestOutputs, d)
  }
  for (const d of data.occupations) {
    const p = node('occupations', d.id)
    nonempty(p + '.jobs', d.jobs)
    unique(p + '.jobs', d.jobs)
    nonempty(p + '.skills', d.skills)
    unique(p + '.skills', d.skills)
    if (d.skills.some((s) => !skillNames.includes(s)))
      fail(p + '.skills', 'unknown skill')
    range(
      p + '.baseProductivity',
      d.baseProductivity,
      Number.MIN_VALUE,
      Infinity,
      false,
    )
  }
  for (const d of data.technologies) {
    const p = node('technologies', d.id)
    amounts(p + '.researchCost', d.researchCost, d, true)
    nonempty(p + '.effects', d.effects)
    for (const e of d.effects) {
      if (!unlockTargets.includes(e.catalog)) {
        fail(p + '.effects', 'unknown target catalog')
        continue
      }
      const target = ref(p + '.effects', e.catalog, e.id) as
        Unlockable | undefined
      if (target && !target.unlock.technologyIds.includes(d.id))
        fail(p + '.effects', 'target does not require this technology: ' + e.id)
    }
  }
  if (data.villageLevels.length !== 50)
    fail('villageLevels.length', 'expected 50')
  for (let i = 1; i <= 50; i++)
    if (!levels.has(i)) fail('villageLevels.level', 'missing ' + i)
  for (const d of data.villageLevels) {
    const p = node('villageLevels', d.id)
    range(p + '.level', d.level, 1, 50)
    if (d.level > 1) levelRequirement(p, 'level', d, d.level - 1)
    range(p + '.expansionTilesPerSide', d.expansionTilesPerSide, 0)
    for (const key of [
      'population',
      'experience',
      'happiness',
      'foodReserve',
      'wealth',
      'knowledge',
      'culturalValue',
    ] as const)
      range(
        p + '.requirements.' + key,
        d.requirements[key],
        0,
        key === 'happiness' ? 100 : Infinity,
      )
    unique(p + '.requirements.buildings', d.requirements.buildings)
    for (const id of d.requirements.buildings)
      prerequisite(p, 'requirements.buildings', d, 'buildings', id)
  }
  checkCycles(dependencies, errors)
  checkCycles(upgrades, errors)
  for (const d of data.villagers) {
    const p = node('villagers', d.id)
    if (d.ageRangeYears.length !== 2)
      fail(p + '.ageRangeYears', 'expected two bounds')
    nonempty(p + '.names', d.names)
    nonempty(p + '.traits', d.traits)
    range(p + '.ageRangeYears.min', d.ageRangeYears[0], 0)
    range(p + '.ageRangeYears.max', d.ageRangeYears[1], d.ageRangeYears[0])
    range(p + '.defaultAgeYears', d.defaultAgeYears, ...d.ageRangeYears)
    for (const k of needNames) range(p + '.needs.' + k, d.needs[k], 0, 100)
    for (const k of skillNames) range(p + '.skills.' + k, d.skills[k], 0, 100)
    nonempty(p + '.schedule', d.schedule)
    d.schedule.forEach((slot, i) => {
      range(
        p + '.schedule[' + i + '].startMinute',
        slot.startMinute,
        i === 0 ? 0 : d.schedule[i - 1].startMinute + 1,
        i === 0 ? 0 : 1439,
      )
      if (!slot.activity.trim())
        fail(p + '.schedule[' + i + '].activity', 'required')
    })
  }
  metadata('scenario', scenario)
  ref('scenario.villagerId', 'villagers', scenario.villagerId, scenario)
  levelRequirement('scenario', 'villageLevel', scenario, scenario.villageLevel)
  for (const key of ['width', 'height', 'tileSizePx'] as const)
    range('scenario.world.' + key, scenario.world[key], 1)
  range('scenario.population', scenario.population, 1)
  range('scenario.startDay', scenario.startDay, 1)
  range('scenario.startMinute', scenario.startMinute, 0, 1439)
  let housing = 0,
    storage = 0
  unique(
    'scenario.buildings',
    scenario.buildings.map((b) => b.buildingId),
  )
  for (const [index, entry] of scenario.buildings.entries()) {
    const path = 'scenario.buildings[' + index + ']'
    ref(path + '.buildingId', 'buildings', entry.buildingId, scenario)
    range(path + '.count', entry.count, 1)
    const b = data.buildings.find((b) => b.id === entry.buildingId)
    if (!b) continue
    if (
      b.unlock.villageLevel > scenario.villageLevel ||
      b.unlock.technologyIds.length
    )
      fail(path + '.buildingId', 'locked at start')
    housing += b.housingCapacity * entry.count
    storage += b.storageCapacity * entry.count
  }
  if (scenario.population > housing)
    fail('scenario.population', 'exceeds housing capacity ' + housing)
  amounts('scenario.resources', scenario.resources, scenario, true)
  const physical = scenario.resources.reduce(
    (total, item) =>
      total +
      (data.resources.find((r) => r.id === item.resourceId)?.storage ===
      'warehouse'
        ? item.amount
        : 0),
    0,
  )
  if (physical > storage)
    fail('scenario.resources', 'exceeds physical storage capacity ' + storage)
  nonempty('balance.edibleResourceIds', balance.edibleResourceIds)
  for (const id of balance.edibleResourceIds)
    ref('balance.edibleResourceIds', 'resources', id)
  if (
    !scenario.resources.some(
      (r) => balance.edibleResourceIds.includes(r.resourceId) && r.amount > 0,
    )
  )
    fail('scenario.resources', 'missing edible food')
  if (!scenario.resources.some((r) => r.resourceId === 'water' && r.amount > 0))
    fail('scenario.resources', 'missing drinking water')
  range('clock.tickDurationMs', clock.tickDurationMs, 1)
  range('balance.realMinutesPerGameDay', balance.realMinutesPerGameDay, 1)
  nonempty('balance.speeds', balance.speeds)
  unique('balance.speeds', balance.speeds)
  balance.speeds.forEach((v) => range('balance.speeds', v, 0))
  if (!balance.speeds.includes(0) || !balance.speeds.includes(1))
    fail('balance.speeds', 'pause and normal speed required')
  if (typeof balance.offlineProgression !== 'boolean')
    fail('balance.offlineProgression', 'expected boolean')
  return errors.length ? errors : checkSupplyPaths(data, scenario)
}
