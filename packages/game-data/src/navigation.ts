import type { NavigationConfig, TilePosition } from '@langta/shared'

export const navigationConfig: NavigationConfig = Object.freeze({
  allowDiagonal: false,
  preventCornerCutting: true,
  maxSearchNodes: 4096,
  // Logical tiles per simulation tick (1 tick = 1s at 1x).
  // At 0.5 tiles/tick on grass (cost 1), a 10-tile walk takes 20 ticks (20s at 1x, 2s at 10x).
  baseMovementSpeed: 0.5,
  minMovementSpeed: 0.08,
  maxMovementSpeed: 2.5,
  repathCooldownTicks: 2,
  maxRepathAttempts: 4,
  maxBlockedTicksBeforeFail: 12,
  maxPathRequestsPerTick: 24,
  enablePathCache: true,
  maxPathCacheEntries: 256,
  // Extension point for future Road System (Phase 4+).
  roadSpeedMultiplier: 1,
})

// Optional explicit entrance offsets in unrotated local building coordinates.
// Buildings not listed here automatically derive valid walkable perimeter access points.
export const buildingAccessOffsets: Readonly<
  Record<string, readonly TilePosition[]>
> = Object.freeze({
  straw_house: [
    { x: 0, y: 2 },
    { x: 1, y: 2 },
  ],
  three_bay_house: [
    { x: 1, y: 2 },
    { x: 2, y: 2 },
  ],
  storehouse: [
    { x: 1, y: 2 },
    { x: 0, y: 2 },
  ],
  kitchen: [{ x: 0, y: 2 }],
  well: [
    { x: 0, y: 1 },
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: -1 },
  ],
})
