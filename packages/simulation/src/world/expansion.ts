import type {
  WorldState,
  WorldBounds,
  VillageState,
  TerrainDefinition,
} from '@langta/shared'
import { buildNavigationGrid } from '../navigation/grid.ts'
import { simplifyTerrain } from './terrain.ts'

export function isLandUnlocked(
  world: WorldState,
  x: number,
  y: number,
): boolean {
  const b = world.unlockedBounds
  return (
    x >= 0 &&
    y >= 0 &&
    x < world.width &&
    y < world.height &&
    (!b || (x >= b.x && y >= b.y && x < b.x + b.width && y < b.y + b.height))
  )
}

export function initialLandBounds(
  world: WorldState,
  size: number,
): WorldBounds {
  const width = Math.min(size, world.width)
  const height = Math.min(size, world.height)
  return {
    x: Math.max(
      0,
      Math.min(
        world.width - width,
        world.spawn.x - Math.floor((width - world.spawn.width) / 2),
      ),
    ),
    y: Math.max(
      0,
      Math.min(
        world.height - height,
        world.spawn.y - Math.floor((height - world.spawn.height) / 2),
      ),
    ),
    width,
    height,
  }
}

export function initializeLandExpansion(
  world: WorldState,
  size: number,
): WorldState {
  const next = {
    ...simplifyTerrain(world),
    unlockedBounds: initialLandBounds(world, size),
    objects: {},
    deposits: {},
    dormantObjects: {},
    dormantDeposits: {},
  } as WorldState
  for (const obj of Object.values(world.objects))
    (isLandUnlocked(next, obj.x, obj.y) ? next.objects : next.dormantObjects!)[
      obj.id
    ] = obj
  for (const deposit of Object.values(world.deposits))
    (isLandUnlocked(next, deposit.x, deposit.y)
      ? next.deposits
      : next.dormantDeposits!)[deposit.id] = deposit
  return next
}

export function expandLand(
  state: VillageState,
  terrain: readonly TerrainDefinition[],
  step: number,
  requiredLevel: number,
): VillageState {
  const b = state.world.unlockedBounds
  if (!b || state.villageLevel < requiredLevel) return state
  const x = Math.max(0, b.x - step / 2)
  const y = Math.max(0, b.y - step / 2)
  const world = {
    ...state.world,
    landExpansions: (state.world.landExpansions ?? 0) + 1,
    unlockedBounds: {
      x,
      y,
      width: Math.min(state.world.width, b.x + b.width + step / 2) - x,
      height: Math.min(state.world.height, b.y + b.height + step / 2) - y,
    },
  }
  const activated: WorldState = {
    ...world,
    objects: { ...world.objects },
    deposits: { ...world.deposits },
    dormantObjects: { ...world.dormantObjects },
    dormantDeposits: { ...world.dormantDeposits },
  }
  for (const obj of Object.values(activated.dormantObjects!))
    if (isLandUnlocked(activated, obj.x, obj.y)) {
      activated.objects[obj.id] = obj
      delete activated.dormantObjects![obj.id]
    }
  for (const deposit of Object.values(activated.dormantDeposits!))
    if (isLandUnlocked(activated, deposit.x, deposit.y)) {
      activated.deposits[deposit.id] = deposit
      delete activated.dormantDeposits![deposit.id]
    }
  return {
    ...state,
    world: activated,
    navigation: buildNavigationGrid(
      activated,
      state.buildings,
      state.constructionSites,
      state.occupancy,
      terrain,
      state.navigation.revision + 1,
    ),
  }
}
