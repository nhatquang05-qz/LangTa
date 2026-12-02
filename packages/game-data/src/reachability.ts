import type {
  GameCatalogs,
  StartingScenario,
  Unlockable,
  ResourceAmount,
} from '@langta/shared'

// Qualitative design check. An available resource can be obtained, irrespective of quantity.
export function checkSupplyPaths(
  data: GameCatalogs,
  scenario: StartingScenario,
): string[] {
  const known = new Set<string>()
  const add = (group: string, id: string) => known.add(group + '.' + id)
  const has = (group: string, id: string) => known.has(group + '.' + id)
  const supplied = (items: ResourceAmount[]) =>
    items.every((i) => has('resources', i.resourceId))
  const produce = (items: ResourceAmount[]) =>
    items.forEach((i) => add('resources', i.resourceId))
  produce(scenario.resources)
  scenario.buildings.forEach((b) => add('buildings', b.buildingId))
  for (const level of [...data.villageLevels].sort(
    (a, b) => a.level - b.level,
  )) {
    if (level.level < scenario.villageLevel) continue
    const blocked = level.requirements.buildings.filter(
      (id) => !has('buildings', id),
    )
    if (blocked.length)
      return [
        'villageLevels.' +
          level.id +
          '.requirements.buildings: unavailable before promotion: ' +
          blocked.join(', '),
      ]
    const inTier = (d: { tier: string }) =>
      level.tier === 'future' || d.tier === 'mvp'
    const unlocked = (d: Unlockable) =>
      inTier(d) &&
      d.unlock.villageLevel <= level.level &&
      d.unlock.technologyIds.every((id) => has('technologies', id))
    let previousSize: number
    const resourcesById = new Map(data.resources.map((r) => [r.id, r]))
    do {
      previousSize = known.size
      for (const d of data.terrain.filter(inTier))
        d.deposits.forEach((id) => {
          const deposit = resourcesById.get(id)
          if (deposit && inTier(deposit)) add('resources', id)
        })
      for (const d of data.resources.filter(inTier)) {
        if (
          d.supply?.kind === 'village_activity' ||
          (d.supply?.kind === 'trade' && has('buildings', d.supply.buildingId))
        )
          add('resources', d.id)
      }
      for (const d of data.technologies)
        if (unlocked(d) && supplied(d.researchCost)) add('technologies', d.id)
      for (const d of data.buildings)
        if (
          unlocked(d) &&
          supplied(d.constructionCost) &&
          supplied(d.dailyMaintenance)
        )
          add('buildings', d.id)
      for (const d of data.occupations)
        if (unlocked(d)) add('occupations', d.id)
      for (const d of data.crops)
        if (
          unlocked(d) &&
          has('buildings', d.buildingId) &&
          supplied(d.seedCost) &&
          (d.waterPerDay === 0 || has('resources', 'water'))
        ) {
          add('crops', d.id)
          produce(d.harvest)
        }
      for (const d of data.animals)
        if (
          unlocked(d) &&
          d.housingIds.some((id) => has('buildings', id)) &&
          supplied(d.dailyFeed) &&
          (d.waterPerDay === 0 || has('resources', 'water'))
        ) {
          add('animals', d.id)
          produce(d.outputs)
          produce(d.harvestOutputs)
        }
      for (const d of data.recipes)
        if (
          unlocked(d) &&
          has('buildings', d.buildingId) &&
          has('occupations', d.occupationId) &&
          supplied(d.inputs)
        ) {
          add('recipes', d.id)
          produce(d.outputs)
        }
    } while (known.size > previousSize)
    // Check the MVP independently, before future suppliers become available.
    const next = data.villageLevels.find(
      (entry) => entry.level === level.level + 1,
    )
    if (!next || next.tier !== level.tier) {
      const errors: string[] = []
      for (const [group, field] of [
        ['resources', 'supply'],
        ['buildings', 'constructionCost'],
        ['technologies', 'researchCost'],
        ['recipes', 'inputs'],
        ['animals', 'dailyFeed'],
        ['crops', 'seedCost'],
        ['occupations', 'unlock'],
      ] as const) {
        for (const d of data[group].filter(inTier))
          if (!has(group, d.id))
            errors.push(
              group +
                '.' +
                d.id +
                '.' +
                field +
                ': no supply or unlock path in ' +
                level.tier,
            )
      }
      if (errors.length) return errors
    }
  }
  return []
}
