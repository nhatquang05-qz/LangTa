export { gatheringConfig } from './inventory.ts'
export {
  expRewardsConfig,
  buildingUpgradeCatalog,
  achievementsCatalog,
  technologyModifiersCatalog,
  buildingPowerCatalog,
} from './progressionData.ts'
export { regionsCatalog, festivalsCatalog } from './cultureData.ts'
export {
  defaultWorkerPreference,
  jobDefinitions,
  jobSchedulerConfig,
  taskDefinitions,
} from './jobs.ts'
export { buildingAccessOffsets, navigationConfig } from './navigation.ts'
export {
  vietnameseNames,
  lifeStages,
  villagerTraits,
  skillProgressionConfig,
  villagerSkills,
  needThresholds,
  villagerAppearanceCatalog,
  villagerGenerationConfig,
  villagerDataBundle,
} from './villagers.ts'
export { constructionConfig } from './construction.ts'
export { worldGenerationConfig, landExpansionConfig } from './world.ts'
import type { GameCatalogs, GameConfig } from '@langta/shared'
import { resources } from './resources.ts'
import { createBuildings } from './buildings.ts'
import { animals, crops } from './agriculture.ts'
import { occupations, recipes } from './production.ts'
import { terrainTypes } from './terrain.ts'
import { technologies, villageLevels } from './progression.ts'
import { villagers } from './scenario.ts'
import { createRegistries } from './registry.ts'
export { balance, startingScenario } from './scenario.ts'
export { createRegistries, createRegistry } from './registry.ts'
export { validateGameData } from './validation.ts'
export const gameConfig: GameConfig = Object.freeze({ tickDurationMs: 1000 })
export const catalogs = {
  resources,
  buildings: createBuildings(recipes),
  animals,
  crops,
  occupations,
  professions: occupations,
  recipes,
  terrain: terrainTypes,
  technologies,
  villageLevels,
  villagers,
} satisfies GameCatalogs & { professions: typeof occupations }
export const registry = createRegistries(catalogs)
