import type { GatheringConfig } from '@langta/shared'

export const gatheringConfig: GatheringConfig = Object.freeze({
  workPerAction: Object.freeze({
    wood: 6,
    firewood: 5,
    bamboo: 5,
    stone: 8,
    clay: 6,
    sand: 5,
    iron_ore: 10,
    water: 4,
  }),
  yieldPerAction: Object.freeze({
    wood: 4,
    firewood: 4,
    bamboo: 4,
    stone: 3,
    clay: 4,
    sand: 4,
    iron_ore: 2,
    water: 5,
  }),
  defaultWorkPerAction: 6,
  defaultYieldPerAction: 3,
  // Manual gathering works at 1.0x (no tool deadlock); possessing a tool grants +25% speed.
  toolBonusMultiplier: 1.25,
  expPerGatherAction: 6,
  villagerCargoCapacity: 10,
  carryingSpeedPenaltyMax: 0.2,
})
