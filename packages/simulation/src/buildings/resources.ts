import type { ResourceAmount, ResourceBalances } from '@langta/shared'

export function createResourceBalances(
  initial: readonly ResourceAmount[],
): ResourceBalances {
  const balances: ResourceBalances = {}
  for (const entry of initial) {
    if (!Number.isFinite(entry.amount) || entry.amount < 0) {
      throw new RangeError(
        'Invalid initial resource amount: ' + entry.resourceId,
      )
    }
    balances[entry.resourceId] =
      (balances[entry.resourceId] ?? 0) + entry.amount
  }
  return balances
}

export function getResourceBalance(
  balances: ResourceBalances,
  resourceId: string,
): number {
  return balances[resourceId] ?? 0
}

export function getMissingResources(
  balances: ResourceBalances,
  cost: readonly ResourceAmount[],
): { resourceId: string; required: number; available: number }[] {
  const missing: {
    resourceId: string
    required: number
    available: number
  }[] = []
  for (const item of cost) {
    const available = getResourceBalance(balances, item.resourceId)
    if (available < item.amount) {
      missing.push({
        resourceId: item.resourceId,
        required: item.amount,
        available,
      })
    }
  }
  return missing
}

export function hasAffordableCost(
  balances: ResourceBalances,
  cost: readonly ResourceAmount[],
): boolean {
  return getMissingResources(balances, cost).length === 0
}

export function deductResources(
  balances: ResourceBalances,
  cost: readonly ResourceAmount[],
): ResourceBalances {
  const next: ResourceBalances = { ...balances }
  for (const item of cost) {
    if (!Number.isFinite(item.amount) || item.amount < 0) {
      throw new RangeError('Invalid cost amount for ' + item.resourceId)
    }
    const current = next[item.resourceId] ?? 0
    if (current < item.amount) {
      throw new RangeError('Insufficient balance for ' + item.resourceId)
    }
    next[item.resourceId] = current - item.amount
  }
  return next
}
