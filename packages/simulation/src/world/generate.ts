import type {
  RegionDefinition,
  WorldInputs,
  WorldSeed,
  WorldGenerationResult,
} from '@langta/shared'
import { normalizeSeed, seededRandom } from './random.ts'
import {
  initializeWorld,
  generateField,
  carveRiver,
  carvePonds,
  classifyLand,
  scatterMinerals,
} from './land.ts'
import { populateObjects, populateDeposits, prepareSpawn } from './features.ts'
import { validateWorld, validateWorldInputs } from './validation.ts'
import { worldStats } from './queries.ts'
export function generateWorld(
  seed: WorldSeed,
  input: WorldInputs,
): WorldGenerationResult {
  let key: string
  try {
    key = normalizeSeed(seed)
  } catch (error) {
    return {
      ok: false,
      attempts: 0,
      errors: [error instanceof Error ? error.message : String(error)],
    }
  }
  let errors = validateWorldInputs(input)
  if (errors.length) return { ok: false, attempts: 0, errors }
  const { config: c } = input
  for (let attempt = 1; attempt <= c.maxAttempts; attempt++) {
    const random = seededRandom(JSON.stringify([c.version, key, attempt]))
    const w = initializeWorld(key, attempt, input)
    generateField(w, 'elevation', c.noiseScale, random)
    generateField(w, 'moisture', c.noiseScale, random)
    carveRiver(w, input, random)
    if (carvePonds(w, input, random) !== c.pondCount) {
      errors = ['pond placement']
      continue
    }
    classifyLand(w, input)
    scatterMinerals(w, input, random)
    populateObjects(w, input, random)
    populateDeposits(w, input)
    if (!prepareSpawn(w, input)) {
      errors = ['no suitable starting area']
      continue
    }
    errors = validateWorld(w, input)
    if (!errors.length)
      return { ok: true, world: w, stats: worldStats(w, input) }
  }
  return { ok: false, attempts: c.maxAttempts, errors }
}

export function generateRegionalWorld(
  seed: WorldSeed,
  input: WorldInputs,
  region: RegionDefinition,
): WorldGenerationResult {
  const regionalSeed = `${String(seed)}::${region.id}`
  const adjustedConfig = {
    ...input.config,
    pondCount: Math.max(
      1,
      Math.round(input.config.pondCount * region.worldBias.pondDensity),
    ),
  }
  return generateWorld(regionalSeed, { ...input, config: adjustedConfig })
}
