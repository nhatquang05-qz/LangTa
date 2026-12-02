import type { ContentTier, Definition, GameCatalogs } from '@langta/shared'
export function createRegistry<T extends Definition>(
  entries: readonly T[],
  tier?: ContentTier,
) {
  const byId = new Map<string, T>()
  const categories = new Map<string, T[]>()
  for (const entry of entries) {
    if (tier && entry.tier !== tier) continue
    if (byId.has(entry.id)) throw Error('Duplicate definition: ' + entry.id)
    byId.set(entry.id, entry)
    const group = categories.get(entry.category) ?? []
    group.push(entry)
    categories.set(entry.category, group)
  }
  return {
    get: (id: string) => byId.get(id),
    byCategory: (category: string): readonly T[] =>
      categories.get(category) ?? [],
  }
}
export function createRegistries(data: GameCatalogs) {
  return {
    resources: createRegistry(data.resources),
    buildings: createRegistry(data.buildings),
    crops: createRegistry(data.crops),
    animals: createRegistry(data.animals),
    occupations: createRegistry(data.occupations),
    recipes: createRegistry(data.recipes),
    terrain: createRegistry(data.terrain),
    technologies: createRegistry(data.technologies),
    villageLevels: createRegistry(data.villageLevels),
    villagers: createRegistry(data.villagers),
  }
}
