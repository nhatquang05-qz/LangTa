import type {
  BuildingDefinition,
  BuildingInstance,
  BuildingInstanceId,
  BuildingOccupancy,
  GameCatalogs,
  StartingScenario,
  VillagerAppearance,
  VillagerDataBundle,
  VillagerDomainEvent,
  VillagerGender,
  VillagerGenerationResult,
  VillagerInstance,
  VillagerSkill,
  VillagerSkillId,
  VillagerTraitDefinition,
  WorldState,
} from '@langta/shared'
import { createDefaultWorkerPreference } from '../jobs/stateMachine.ts'
import { createInitialMovementState } from '../navigation/commands.ts'
import { seededRandom, type Random } from '../world/random.ts'
import {
  ALL_VILLAGER_SKILL_IDS,
  areTraitsCompatible,
  getLifeStageFromAge,
} from './rules.ts'
import { findValidVillagerSpawnPositions } from './spawn.ts'

function pick<T>(items: readonly T[], random: Random): T {
  return items[Math.floor(random() * items.length)]
}

function generateVietnameseName(
  gender: VillagerGender,
  bundle: VillagerDataBundle,
  random: Random,
): string {
  const family = pick(bundle.names.familyNames, random)
  const middlePool =
    random() < 0.25
      ? bundle.names.neutralMiddleNames
      : gender === 'male'
        ? bundle.names.maleMiddleNames
        : bundle.names.femaleMiddleNames
  const givenPool =
    random() < 0.25
      ? bundle.names.neutralGivenNames
      : gender === 'male'
        ? bundle.names.maleGivenNames
        : bundle.names.femaleGivenNames
  return `${family} ${pick(middlePool, random)} ${pick(givenPool, random)}`
}

function pickCompatibleTraits(
  bundle: VillagerDataBundle,
  random: Random,
): string[] {
  const { minTraits, maxTraits } = bundle.generation
  const targetCount =
    minTraits + Math.floor(random() * (maxTraits - minTraits + 1))
  const chosen: string[] = []
  const pool: VillagerTraitDefinition[] = [...bundle.traits]

  for (let i = 0; i < targetCount && pool.length > 0; i++) {
    const candidates = pool.filter((t) =>
      areTraitsCompatible([...chosen, t.id], bundle.traits),
    )
    if (candidates.length === 0) break
    const totalWeight = candidates.reduce((sum, t) => sum + t.weight, 0)
    let roll = random() * totalWeight
    let selected = candidates[0]
    for (const c of candidates) {
      roll -= c.weight
      if (roll <= 0) {
        selected = c
        break
      }
    }
    chosen.push(selected.id)
    const idx = pool.findIndex((t) => t.id === selected.id)
    if (idx >= 0) pool.splice(idx, 1)
  }
  return chosen
}

function generateAppearance(
  bundle: VillagerDataBundle,
  random: Random,
): VillagerAppearance {
  const a = bundle.appearance
  const clothingStyle = pick(a.clothingStyles, random)
  const headwear = pick(a.headwear, random)
  return {
    bodyStyle: pick(a.bodyStyles, random),
    skinTone: pick(a.skinTones, random),
    hairStyle: pick(a.hairStyles, random),
    hairColor: pick(a.hairColors, random),
    clothingStyle,
    clothingColor: pick(a.clothingColors, random),
    headwear,
    accessory: pick(a.accessories, random),
    spriteKey: `villager_${clothingStyle}_${headwear}`,
  }
}

function createInitialSkills(
  defaultLevel: number,
): Record<VillagerSkillId, VillagerSkill> {
  const skills = {} as Record<VillagerSkillId, VillagerSkill>
  for (const skillId of ALL_VILLAGER_SKILL_IDS) {
    skills[skillId] = { skillId, level: defaultLevel, experience: 0 }
  }
  return skills
}

function assignHomesSequentially(
  buildings: Record<BuildingInstanceId, BuildingInstance>,
  buildingDefs: readonly BuildingDefinition[],
  count: number,
): (BuildingInstanceId | null)[] {
  const defMap = new Map(buildingDefs.map((b) => [b.id, b]))
  const homes = Object.values(buildings)
    .filter((b) => {
      if (b.status !== 'completed') return false
      return (defMap.get(b.definitionId)?.housingCapacity ?? 0) > 0
    })
    .sort((a, b) => a.id.localeCompare(b.id))

  const result: (BuildingInstanceId | null)[] = []
  let homeIndex = 0
  let usedInHome = 0
  for (let i = 0; i < count; i++) {
    while (homeIndex < homes.length) {
      const cap =
        defMap.get(homes[homeIndex].definitionId)?.housingCapacity ?? 0
      if (usedInHome < cap) break
      homeIndex++
      usedInHome = 0
    }
    if (homeIndex < homes.length) {
      result.push(homes[homeIndex].id)
      usedInHome++
    } else {
      result.push(null)
    }
  }
  return result
}

export function generateStartingVillagers(
  world: WorldState,
  buildings: Record<BuildingInstanceId, BuildingInstance>,
  occupancy: BuildingOccupancy,
  catalogs: Pick<
    GameCatalogs,
    'buildings' | 'terrain' | 'occupations' | 'villagers'
  >,
  scenario: StartingScenario,
  bundle: VillagerDataBundle,
): VillagerGenerationResult {
  // Independent seeded PRNG stream derived from world seed so villager config never alters world generation.
  const random = seededRandom(
    JSON.stringify(['villagers', world.version, world.seed]),
  )
  const spawnResult = findValidVillagerSpawnPositions(
    world,
    buildings,
    occupancy,
    scenario.population,
    catalogs,
  )
  if (!spawnResult.ok) {
    throw new Error(spawnResult.error)
  }

  const template =
    catalogs.villagers.find((v) => v.id === scenario.villagerId) ??
    catalogs.villagers[0]
  const homes = assignHomesSequentially(
    buildings,
    catalogs.buildings,
    scenario.population,
  )
  const usedNames = new Set<string>()
  const villagers: Record<string, VillagerInstance> = {}
  const events: VillagerDomainEvent[] = []
  const { minStartAge, maxStartAge, startingOccupations, defaultSkillLevel } =
    bundle.generation

  for (let i = 0; i < scenario.population; i++) {
    const id = 'villager_' + (i + 1)
    const gender: VillagerGender = random() < 0.5 ? 'male' : 'female'
    let fullName = generateVietnameseName(gender, bundle, random)
    for (let attempt = 0; attempt < 20 && usedNames.has(fullName); attempt++) {
      fullName = generateVietnameseName(gender, bundle, random)
    }
    usedNames.add(fullName)

    const age =
      minStartAge + Math.floor(random() * (maxStartAge - minStartAge + 1))
    const lifeStage = getLifeStageFromAge(age, bundle.lifeStages)
    const traits = pickCompatibleTraits(bundle, random)
    const occupationId =
      startingOccupations[i % startingOccupations.length] ?? 'farmer'
    const homeBuildingId = homes[i] ?? null
    const position = spawnResult.positions[i]

    const villager: VillagerInstance = {
      id,
      kind: 'resident',
      definitionId: template?.id ?? scenario.villagerId,
      fullName,
      gender,
      age,
      lifeStage,
      traits,
      occupationId,
      occupationLevel: 1,
      occupationExperience: 0,
      skills: createInitialSkills(defaultSkillLevel),
      needs: template
        ? { ...template.needs }
        : {
            hunger: 80,
            thirst: 80,
            energy: 90,
            health: 100,
            happiness: 65,
            hygiene: 75,
            social: 60,
          },
      position: { ...position },
      homeBuildingId,
      workplaceBuildingId: null,
      currentJobId: null,
      currentTaskId: null,
      currentAssignmentId: null,
      workPreference: createDefaultWorkerPreference(),
      state: 'IDLE',
      facing: 'south',
      movement: createInitialMovementState(position, 'south'),
      appearance: generateAppearance(bundle, random),
      relationships: [],
      createdAtTick: 0,
    }

    villagers[id] = villager
    events.push({
      type: 'VILLAGER_CREATED',
      villagerId: id,
      fullName,
      occupationId,
      homeBuildingId,
    })
  }

  return {
    ok: true,
    villagers,
    nextVillagerSeq: scenario.population + 1,
    events,
  }
}
