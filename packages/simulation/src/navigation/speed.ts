import type {
  FacingDirection,
  MovementSpeed,
  NavigationCell,
  NavigationConfig,
  VillagerInstance,
  VillagerTraitDefinition,
} from '@langta/shared'
import { computeEffectiveTraitModifiers } from '../villagers/rules.ts'
import { FALLBACK_NAVIGATION_CONFIG } from './grid.ts'

const FACING_EPSILON = 1e-4

export function computeEffectiveMovementSpeed(
  villager: Pick<VillagerInstance, 'traits' | 'movement'>,
  cell: NavigationCell | undefined,
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  config: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
): MovementSpeed {
  const base =
    Number.isFinite(config.baseMovementSpeed) && config.baseMovementSpeed > 0
      ? config.baseMovementSpeed
      : villager.movement.baseSpeed

  // Single consistent terrain model: movementCost C -> speed multiplier 1 / C.
  // Traversing a tile of cost C takes C / (base * traitMultiplier * roadMultiplier) ticks,
  // which aligns directly with A* traversal cost.
  const cost =
    cell && Number.isFinite(cell.movementCost) && cell.movementCost > 0
      ? cell.movementCost
      : 1
  const terrainMultiplier = 1 / cost

  const traitMods =
    traitCatalog.length > 0
      ? computeEffectiveTraitModifiers(villager.traits, traitCatalog)
      : null
  const traitMultiplier = Math.max(0.25, 1 + (traitMods?.movementSpeed ?? 0))

  const roadMultiplier =
    Number.isFinite(config.roadSpeedMultiplier) &&
    config.roadSpeedMultiplier > 0
      ? config.roadSpeedMultiplier
      : 1

  const raw = base * terrainMultiplier * traitMultiplier * roadMultiplier
  const effective = Number.isFinite(raw)
    ? Math.max(config.minMovementSpeed, Math.min(config.maxMovementSpeed, raw))
    : config.minMovementSpeed

  return {
    base,
    terrainMultiplier,
    traitMultiplier,
    roadMultiplier,
    effective,
  }
}

export function resolveFacingDirection(
  dx: number,
  dy: number,
  previous: FacingDirection,
): FacingDirection {
  const absX = Math.abs(dx)
  const absY = Math.abs(dy)
  if (absX < FACING_EPSILON && absY < FACING_EPSILON) {
    return previous
  }
  if (absX > absY) {
    return dx > 0 ? 'EAST' : 'WEST'
  }
  return dy > 0 ? 'SOUTH' : 'NORTH'
}
