// Guard the public validation boundary before traversing user-edited catalog records.
type Shape =
  | 'text'
  | 'number'
  | 'boolean'
  | 'nullableNumber'
  | { [field: string]: Shape }
  | readonly [Shape]
const text = 'text',
  num = 'number',
  bool = 'boolean'
const list = (element: Shape): readonly [Shape] => [element]
const strings = list(text)
const amounts = list({ resourceId: text, amount: num })
const definition = {
  id: text,
  name: text,
  description: text,
  category: text,
  tier: text,
} as const
const gated = {
  ...definition,
  unlock: { villageLevel: num, technologyIds: strings },
} as const
const schemas: Record<string, Shape> = {
  data: {
    resources: list({
      ...definition,
      unit: text,
      storage: text,
      tradable: bool,
      shelfLifeDays: 'nullableNumber',
    }),
    buildings: list({
      ...gated,
      footprint: { width: num, height: num },
      constructionCost: amounts,
      constructionMinutes: num,
      workerCapacity: num,
      housingCapacity: num,
      storageCapacity: num,
      allowedTerrain: strings,
      recipeIds: strings,
      upgrades: strings,
      dailyMaintenance: amounts,
      pollution: num,
      culturalValue: num,
      assetKey: text,
    }),
    crops: list({
      ...gated,
      buildingId: text,
      growthStages: strings,
      growthDays: num,
      waterPerDay: num,
      suitableTerrain: strings,
      seasons: strings,
      harvest: amounts,
      seedCost: amounts,
      regrowthDays: 'nullableNumber',
    }),
    animals: list({
      ...gated,
      housingIds: strings,
      growthDays: num,
      dailyFeed: amounts,
      waterPerDay: num,
      outputs: amounts,
      harvestOutputs: amounts,
      productionIntervalDays: num,
      reproduction: { minimumAgeDays: num, intervalDays: num, offspring: num },
      health: num,
    }),
    occupations: list({
      ...gated,
      jobs: strings,
      skills: strings,
      baseProductivity: num,
    }),
    recipes: list({
      ...gated,
      inputs: amounts,
      outputs: amounts,
      productionMinutes: num,
      buildingId: text,
      occupationId: text,
      workers: num,
    }),
    terrain: list({
      ...definition,
      walkable: bool,
      buildable: bool,
      farmable: bool,
      diggable: bool,
      movementCost: num,
      deposits: strings,
      assetKey: text,
    }),
    technologies: list({
      ...gated,
      researchCost: amounts,
      effects: list({ catalog: text, id: text }),
    }),
    villageLevels: list({
      ...definition,
      level: num,
      requirements: {
        population: num,
        experience: num,
        happiness: num,
        foodReserve: num,
        wealth: num,
        buildings: strings,
        knowledge: num,
        culturalValue: num,
      },
      expansionTilesPerSide: num,
    }),
    villagers: list({
      ...definition,
      names: strings,
      traits: strings,
      ageRangeYears: list(num),
      defaultAgeYears: num,
      needs: {},
      skills: {},
      schedule: list({ startMinute: num, activity: text }),
    }),
  },
  scenario: {
    ...definition,
    villageLevel: num,
    world: { width: num, height: num, tileSizePx: num },
    population: num,
    villagerId: text,
    buildings: list({ buildingId: text, count: num }),
    resources: amounts,
    startDay: num,
    startMinute: num,
  },
  balance: {
    realMinutesPerGameDay: num,
    speeds: list(num),
    offlineProgression: bool,
    edibleResourceIds: strings,
  },
  clock: { tickDurationMs: num },
}
export function shapeErrors(input: Record<string, unknown>): string[] {
  const errors: string[] = []
  function inspect(shape: Shape, value: unknown, path: string) {
    if (typeof shape === 'string') {
      const valid =
        shape === 'text'
          ? typeof value === 'string' && value.trim().length > 0
          : shape === 'nullableNumber'
            ? value === null || typeof value === 'number'
            : typeof value === shape
      if (!valid) errors.push(path + ': expected ' + shape)
    } else if (Array.isArray(shape)) {
      if (!Array.isArray(value)) {
        errors.push(path + ': expected array')
        return
      }
      value.forEach((item, index) => {
        const label =
          typeof item === 'object' &&
          item !== null &&
          typeof item.id === 'string'
            ? '.' + item.id
            : '[' + index + ']'
        inspect(shape[0], item, path + label)
      })
    } else {
      if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        errors.push(path + ': expected record')
        return
      }
      for (const [key, field] of Object.entries(shape))
        inspect(
          field,
          (value as Record<string, unknown>)[key],
          path + '.' + key,
        )
    }
  }
  for (const [key, shape] of Object.entries(schemas))
    inspect(shape, input[key], key)
  return errors
}
