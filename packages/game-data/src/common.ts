import type { ResourceAmount, UnlockCondition } from '@langta/shared'
export const amount = (resourceId: string, amount: number): ResourceAmount => ({
  resourceId,
  amount,
})
export const unlock = (
  villageLevel = 1,
  ...technologyIds: string[]
): UnlockCondition => ({ villageLevel, technologyIds })
