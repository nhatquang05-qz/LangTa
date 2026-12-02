import type {
  GameCatalogs,
  UnlockCheckResult,
  UnlockCondition,
  VillageState,
} from '@langta/shared'

export function resolveUnlockCondition(
  state: Pick<VillageState, 'villageLevel' | 'unlockedTechnologies'>,
  condition: UnlockCondition,
  techCatalog?: readonly { id: string; name: string }[],
): UnlockCheckResult {
  const reasons: string[] = []
  if (condition.villageLevel > state.villageLevel) {
    reasons.push(
      `Cần Cấp làng ${condition.villageLevel} (hiện tại: ${state.villageLevel})`,
    )
  }
  for (const techId of condition.technologyIds) {
    if (!state.unlockedTechnologies.includes(techId)) {
      const name = techCatalog?.find((t) => t.id === techId)?.name ?? techId
      reasons.push(`Cần công nghệ: ${name}`)
    }
  }
  return { unlocked: reasons.length === 0, reasons }
}

export function isBuildingUnlocked(
  state: Pick<VillageState, 'villageLevel' | 'unlockedTechnologies'>,
  buildingId: string,
  catalogs: Pick<GameCatalogs, 'buildings'> &
    Partial<Pick<GameCatalogs, 'technologies'>>,
): UnlockCheckResult {
  const def = catalogs.buildings.find((b) => b.id === buildingId)
  if (!def) return { unlocked: false, reasons: ['Công trình không tồn tại.'] }
  return resolveUnlockCondition(state, def.unlock, catalogs.technologies)
}

export function isTechnologyUnlocked(
  state: Pick<VillageState, 'villageLevel' | 'unlockedTechnologies'>,
  technologyId: string,
  catalogs: Pick<GameCatalogs, 'technologies'>,
): UnlockCheckResult {
  const def = catalogs.technologies.find((t) => t.id === technologyId)
  if (!def) return { unlocked: false, reasons: ['Công nghệ không tồn tại.'] }
  return resolveUnlockCondition(state, def.unlock, catalogs.technologies)
}

export function isRecipeUnlocked(
  state: Pick<VillageState, 'villageLevel' | 'unlockedTechnologies'>,
  recipeId: string,
  catalogs: Pick<GameCatalogs, 'recipes'> &
    Partial<Pick<GameCatalogs, 'technologies'>>,
): UnlockCheckResult {
  const def = catalogs.recipes.find((r) => r.id === recipeId)
  if (!def) return { unlocked: false, reasons: ['Công thức không tồn tại.'] }
  return resolveUnlockCondition(state, def.unlock, catalogs.technologies)
}

export function isCropUnlocked(
  state: Pick<VillageState, 'villageLevel' | 'unlockedTechnologies'>,
  cropId: string,
  catalogs: Pick<GameCatalogs, 'crops'> &
    Partial<Pick<GameCatalogs, 'technologies'>>,
): UnlockCheckResult {
  const def = catalogs.crops.find((c) => c.id === cropId)
  if (!def) return { unlocked: false, reasons: ['Cây trồng không tồn tại.'] }
  return resolveUnlockCondition(state, def.unlock, catalogs.technologies)
}

export function isAnimalUnlocked(
  state: Pick<VillageState, 'villageLevel' | 'unlockedTechnologies'>,
  animalId: string,
  catalogs: Pick<GameCatalogs, 'animals'> &
    Partial<Pick<GameCatalogs, 'technologies'>>,
): UnlockCheckResult {
  const def = catalogs.animals.find((a) => a.id === animalId)
  if (!def) return { unlocked: false, reasons: ['Vật nuôi không tồn tại.'] }
  return resolveUnlockCondition(state, def.unlock, catalogs.technologies)
}

export function isOccupationUnlocked(
  state: Pick<VillageState, 'villageLevel' | 'unlockedTechnologies'>,
  occupationId: string,
  catalogs: Pick<GameCatalogs, 'occupations'> &
    Partial<Pick<GameCatalogs, 'technologies'>>,
): UnlockCheckResult {
  const def = catalogs.occupations.find((o) => o.id === occupationId)
  if (!def) return { unlocked: false, reasons: ['Nghề nghiệp không tồn tại.'] }
  return resolveUnlockCondition(state, def.unlock, catalogs.technologies)
}
