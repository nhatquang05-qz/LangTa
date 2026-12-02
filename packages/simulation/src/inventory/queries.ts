import type {
  BuildingInstanceId,
  Inventory,
  InventoryDomainEvent,
  InventoryError,
  ResourceAmount,
  ResourceBalances,
  ResourceBalanceSummary,
  ResourceDefinition,
  ResourceLedger,
  VillageState,
} from '@langta/shared'
import {
  addLedgerResource,
  addResourceToInventory,
  canInventoryAccept,
  getInventoryAvailableQuantity,
  getInventoryRemainingCapacity,
  getInventoryReservedQuantity,
  getInventoryTotalQuantity,
  getInventoryUsedCapacity,
  removeLedgerResource,
  removeResourceFromInventory,
} from './operations.ts'

export function storageInventoryId(buildingId: BuildingInstanceId): string {
  return 'inv_storage_' + buildingId
}

export function villagerInventoryId(villagerId: string): string {
  return 'inv_villager_' + villagerId
}

export function siteInventoryId(siteId: string): string {
  return 'inv_site_' + siteId
}

export function getStorageInventories(
  state: Pick<VillageState, 'inventories' | 'buildings'>,
): Inventory[] {
  return Object.values(state.inventories)
    .filter((inv) => {
      if (inv.ownerKind !== 'storage') return false
      const b = state.buildings[inv.ownerId]
      return Boolean(b && b.status === 'completed')
    })
    .sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))
}

export function isLedgerResource(
  resourceId: string,
  resourceCatalog?: readonly ResourceDefinition[],
): boolean {
  if (resourceCatalog) {
    return (
      resourceCatalog.find((r) => r.id === resourceId)?.storage === 'ledger'
    )
  }
  return resourceId === 'coin' || resourceId === 'knowledge'
}

// Single authoritative calculation of global available balances from physical storage inventories + ledger.
export function computeGlobalResourceBalances(
  inventories: Record<string, Inventory>,
  ledger: ResourceLedger,
  buildings?: VillageState['buildings'],
): ResourceBalances {
  const balances: ResourceBalances = {}
  for (const [id, qty] of Object.entries(ledger)) {
    if (qty > 0) balances[id] = qty
  }
  for (const inv of Object.values(inventories)) {
    if (inv.ownerKind !== 'storage') continue
    if (buildings && buildings[inv.ownerId]?.status !== 'completed') continue
    for (const resourceId of Object.keys(inv.items)) {
      const avail = getInventoryAvailableQuantity(inv, resourceId)
      if (avail > 0) {
        balances[resourceId] = (balances[resourceId] ?? 0) + avail
      }
    }
  }
  return balances
}

export function getGlobalResourceSummary(
  state: Pick<VillageState, 'inventories' | 'ledger' | 'buildings'>,
  resourceCatalog: readonly ResourceDefinition[],
): ResourceBalanceSummary[] {
  const summaryMap = new Map<string, ResourceBalanceSummary>()
  for (const def of resourceCatalog) {
    summaryMap.set(def.id, {
      resourceId: def.id,
      total: 0,
      available: 0,
      reserved: 0,
      inTransit: 0,
      stored: 0,
      isLedger: def.storage === 'ledger',
    })
  }

  for (const [id, qty] of Object.entries(state.ledger)) {
    const entry = summaryMap.get(id)
    if (entry) {
      entry.total += qty
      entry.available += qty
    }
  }

  for (const inv of Object.values(state.inventories)) {
    const isActiveStorage =
      inv.ownerKind === 'storage' &&
      state.buildings[inv.ownerId]?.status === 'completed'
    const isTransit = inv.ownerKind === 'villager'
    for (const [resId, qty] of Object.entries(inv.items)) {
      const entry = summaryMap.get(resId)
      if (!entry || qty <= 0) continue
      if (isActiveStorage) {
        const reserved = getInventoryReservedQuantity(inv, resId)
        const avail = Math.max(0, qty - reserved)
        entry.stored += qty
        entry.reserved += reserved
        entry.available += avail
        entry.total += qty
      } else if (isTransit) {
        entry.inTransit += qty
        entry.total += qty
      }
    }
  }

  return Array.from(summaryMap.values())
}

export function findStorageForResource(
  state: Pick<VillageState, 'inventories' | 'buildings'>,
  resourceId: string,
  quantity: number,
  resourceCatalog?: readonly ResourceDefinition[],
): Inventory | undefined {
  const storages = getStorageInventories(state)
  for (const inv of storages) {
    if (canInventoryAccept(inv, resourceId, quantity, resourceCatalog).ok) {
      return inv
    }
  }
  return undefined
}

export function getTotalStorageUsage(
  state: Pick<VillageState, 'inventories' | 'buildings'>,
): { used: number; capacity: number; remaining: number } {
  let used = 0
  let capacity = 0
  for (const inv of getStorageInventories(state)) {
    used += getInventoryUsedCapacity(inv)
    capacity += inv.capacity
  }
  return { used, capacity, remaining: Math.max(0, capacity - used) }
}

export function isStorageBuildingEmpty(
  state: Pick<VillageState, 'inventories'>,
  buildingId: BuildingInstanceId,
): boolean {
  const inv = state.inventories[storageInventoryId(buildingId)]
  if (!inv) return true
  if (getInventoryUsedCapacity(inv) > 0) return false
  if (Object.keys(inv.reservations).length > 0) return false
  return true
}

export function depositToVillageStorage(
  state: VillageState,
  resourceId: string,
  quantity: number,
  resourceCatalog?: readonly ResourceDefinition[],
): {
  ok: boolean
  deposited: number
  state: VillageState
  events: InventoryDomainEvent[]
} {
  if (quantity <= 0 || !Number.isFinite(quantity)) {
    return { ok: false, deposited: 0, state, events: [] }
  }
  if (isLedgerResource(resourceId, resourceCatalog)) {
    const nextLedger = addLedgerResource(state.ledger, resourceId, quantity)
    return {
      ok: true,
      deposited: quantity,
      state: {
        ...state,
        ledger: nextLedger,
        resources: computeGlobalResourceBalances(
          state.inventories,
          nextLedger,
          state.buildings,
        ),
      },
      events: [],
    }
  }

  let remaining = Math.floor(quantity)
  let nextInventories = state.inventories
  let copied = false
  const events: InventoryDomainEvent[] = []
  const storages = getStorageInventories(state)

  for (const storage of storages) {
    if (remaining <= 0) break
    const space = getInventoryRemainingCapacity(storage)
    if (space <= 0) continue
    const toAdd = Math.min(remaining, space)
    const res = addResourceToInventory(
      storage,
      resourceId,
      toAdd,
      resourceCatalog,
    )
    if (res.ok) {
      if (!copied) {
        nextInventories = { ...state.inventories }
        copied = true
      }
      nextInventories[storage.id] = res.value
      events.push(...res.events)
      remaining -= toAdd
    }
  }

  const deposited = Math.floor(quantity) - remaining
  if (remaining > 0) {
    events.push({
      type: 'STORAGE_FULL_WARNING',
      resourceId,
      quantity: remaining,
    })
  }
  if (deposited <= 0) {
    return { ok: false, deposited: 0, state, events }
  }

  return {
    ok: remaining === 0,
    deposited,
    state: {
      ...state,
      inventories: nextInventories,
      resources: computeGlobalResourceBalances(
        nextInventories,
        state.ledger,
        state.buildings,
      ),
    },
    events,
  }
}

export function deductVillageResources(
  state: VillageState,
  costs: readonly ResourceAmount[],
  resourceCatalog?: readonly ResourceDefinition[],
):
  | { ok: true; state: VillageState; events: InventoryDomainEvent[] }
  | { ok: false; error: InventoryError } {
  const nextInventories = { ...state.inventories }
  let nextLedger = { ...state.ledger }
  const events: InventoryDomainEvent[] = []

  for (const item of costs) {
    if (item.amount <= 0) continue
    if (isLedgerResource(item.resourceId, resourceCatalog)) {
      const res = removeLedgerResource(nextLedger, item.resourceId, item.amount)
      if (!res.ok) return res
      nextLedger = res.ledger
      continue
    }

    let remaining = item.amount
    const storages = getStorageInventories({
      inventories: nextInventories,
      buildings: state.buildings,
    })
    for (const storage of storages) {
      if (remaining <= 0) break
      const avail = getInventoryAvailableQuantity(storage, item.resourceId)
      if (avail <= 0) continue
      const take = Math.min(remaining, avail)
      const res = removeResourceFromInventory(storage, item.resourceId, take)
      if (!res.ok) return res
      nextInventories[storage.id] = res.value
      events.push(...res.events)
      remaining -= take
    }

    if (remaining > 0) {
      return {
        ok: false,
        error: {
          code: 'INSUFFICIENT_AVAILABLE',
          detail: `${item.resourceId}: short by ${remaining}`,
        },
      }
    }
  }

  return {
    ok: true,
    state: {
      ...state,
      inventories: nextInventories,
      ledger: nextLedger,
      resources: computeGlobalResourceBalances(
        nextInventories,
        nextLedger,
        state.buildings,
      ),
    },
    events,
  }
}

export function setStorageFilter(
  state: VillageState,
  buildingId: BuildingInstanceId,
  allowedCategories: string[] | null,
  allowedResourceIds: string[] | null = null,
): VillageState {
  const id = storageInventoryId(buildingId)
  const inv = state.inventories[id]
  if (!inv) return state
  return {
    ...state,
    inventories: {
      ...state.inventories,
      [id]: { ...inv, allowedCategories, allowedResourceIds },
    },
  }
}

export function setStoragePriority(
  state: VillageState,
  buildingId: BuildingInstanceId,
  priority: number,
): VillageState {
  const id = storageInventoryId(buildingId)
  const inv = state.inventories[id]
  if (!inv || !Number.isFinite(priority)) return state
  return {
    ...state,
    inventories: {
      ...state.inventories,
      [id]: {
        ...inv,
        priority: Math.max(0, Math.min(10, Math.round(priority))),
      },
    },
  }
}

export function findStoragesHoldingResource(
  state: Pick<VillageState, 'inventories' | 'buildings'>,
  resourceId: string,
): { buildingId: BuildingInstanceId; quantity: number; reserved: number }[] {
  const out: {
    buildingId: BuildingInstanceId
    quantity: number
    reserved: number
  }[] = []
  for (const inv of getStorageInventories(state)) {
    const qty = getInventoryTotalQuantity(inv, resourceId)
    if (qty > 0) {
      out.push({
        buildingId: inv.ownerId,
        quantity: qty,
        reserved: getInventoryReservedQuantity(inv, resourceId),
      })
    }
  }
  return out
}
