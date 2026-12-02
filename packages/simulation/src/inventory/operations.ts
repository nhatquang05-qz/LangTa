import type {
  Inventory,
  InventoryCapacity,
  InventoryDomainEvent,
  InventoryError,
  InventoryId,
  InventoryOwnerKind,
  InventoryReservation,
  ResourceDefinition,
  ResourceLedger,
} from '@langta/shared'

export type InventoryOpResult<T = Inventory> =
  | { ok: true; value: T; events: InventoryDomainEvent[] }
  | { ok: false; error: InventoryError }

export function createInventory(
  id: InventoryId,
  ownerKind: InventoryOwnerKind,
  ownerId: string,
  capacity: number,
  options?: {
    allowedCategories?: string[] | null
    allowedResourceIds?: string[] | null
    priority?: number
  },
): Inventory {
  return {
    id,
    ownerKind,
    ownerId,
    capacity: Math.max(0, Math.floor(capacity)),
    items: {},
    reservations: {},
    reservedCapacity: 0,
    allowedCategories: options?.allowedCategories ?? null,
    allowedResourceIds: options?.allowedResourceIds ?? null,
    priority: options?.priority ?? 1,
  }
}

export function isValidQuantity(qty: number): boolean {
  return Number.isFinite(qty) && qty > 0 && Math.floor(qty) === qty
}

export function getInventoryUsedCapacity(inv: Inventory): number {
  let total = 0
  for (const qty of Object.values(inv.items)) {
    if (qty > 0) total += qty
  }
  return total
}

export function getInventoryRemainingCapacity(inv: Inventory): number {
  return Math.max(
    0,
    inv.capacity -
      getInventoryUsedCapacity(inv) -
      Math.max(0, inv.reservedCapacity),
  )
}

export function getInventoryCapacityInfo(inv: Inventory): InventoryCapacity {
  const used = getInventoryUsedCapacity(inv)
  const reservedCapacity = Math.max(0, inv.reservedCapacity)
  return {
    total: inv.capacity,
    used,
    reservedCapacity,
    remaining: Math.max(0, inv.capacity - used - reservedCapacity),
  }
}

export function getInventoryTotalQuantity(
  inv: Inventory,
  resourceId: string,
): number {
  return Math.max(0, inv.items[resourceId] ?? 0)
}

export function getInventoryReservedQuantity(
  inv: Inventory,
  resourceId: string,
): number {
  let sum = 0
  for (const r of Object.values(inv.reservations)) {
    if (r.resourceId === resourceId) sum += r.quantity
  }
  return sum
}

export function getInventoryAvailableQuantity(
  inv: Inventory,
  resourceId: string,
): number {
  return Math.max(
    0,
    getInventoryTotalQuantity(inv, resourceId) -
      getInventoryReservedQuantity(inv, resourceId),
  )
}

export function canInventoryAccept(
  inv: Inventory,
  resourceId: string,
  quantity: number,
  resourceCatalog?: readonly ResourceDefinition[],
): { ok: true } | { ok: false; error: InventoryError } {
  if (!isValidQuantity(quantity)) {
    return {
      ok: false,
      error: { code: 'INVALID_QUANTITY', detail: String(quantity) },
    }
  }
  const def = resourceCatalog?.find((r) => r.id === resourceId)
  if (resourceCatalog && !def) {
    return {
      ok: false,
      error: { code: 'UNKNOWN_RESOURCE', detail: resourceId },
    }
  }
  if (def && def.storage === 'ledger') {
    return {
      ok: false,
      error: { code: 'NON_PHYSICAL_RESOURCE', detail: resourceId },
    }
  }
  if (inv.allowedResourceIds && !inv.allowedResourceIds.includes(resourceId)) {
    return {
      ok: false,
      error: { code: 'RESOURCE_NOT_ALLOWED', detail: resourceId },
    }
  }
  if (
    inv.allowedCategories &&
    def &&
    !inv.allowedCategories.includes(def.category)
  ) {
    return {
      ok: false,
      error: { code: 'RESOURCE_NOT_ALLOWED', detail: def.category },
    }
  }
  if (getInventoryRemainingCapacity(inv) < quantity) {
    return {
      ok: false,
      error: {
        code: 'CAPACITY_EXCEEDED',
        detail: `${quantity} > ${getInventoryRemainingCapacity(inv)}`,
      },
    }
  }
  return { ok: true }
}

export function addResourceToInventory(
  inv: Inventory,
  resourceId: string,
  quantity: number,
  resourceCatalog?: readonly ResourceDefinition[],
): InventoryOpResult<Inventory> {
  const check = canInventoryAccept(inv, resourceId, quantity, resourceCatalog)
  if (!check.ok) return check

  const nextItems = {
    ...inv.items,
    [resourceId]: (inv.items[resourceId] ?? 0) + quantity,
  }
  return {
    ok: true,
    value: { ...inv, items: nextItems },
    events: [
      {
        type: 'INVENTORY_ADDED',
        inventoryId: inv.id,
        resourceId,
        quantity,
      },
    ],
  }
}

export function removeResourceFromInventory(
  inv: Inventory,
  resourceId: string,
  quantity: number,
): InventoryOpResult<Inventory> {
  if (!isValidQuantity(quantity)) {
    return {
      ok: false,
      error: { code: 'INVALID_QUANTITY', detail: String(quantity) },
    }
  }
  const available = getInventoryAvailableQuantity(inv, resourceId)
  if (available < quantity) {
    return {
      ok: false,
      error: {
        code: 'INSUFFICIENT_AVAILABLE',
        detail: `${resourceId}: need ${quantity}, have ${available}`,
      },
    }
  }
  const nextQty = (inv.items[resourceId] ?? 0) - quantity
  const nextItems = { ...inv.items }
  if (nextQty <= 0) delete nextItems[resourceId]
  else nextItems[resourceId] = nextQty

  return {
    ok: true,
    value: { ...inv, items: nextItems },
    events: [
      {
        type: 'INVENTORY_REMOVED',
        inventoryId: inv.id,
        resourceId,
        quantity,
      },
    ],
  }
}

export function reserveResourceInInventory(
  inv: Inventory,
  reservationId: string,
  resourceId: string,
  quantity: number,
  ownerId: string,
  purpose: string,
  currentTick: number,
  ttlTicks = 300,
): InventoryOpResult<{
  inventory: Inventory
  reservation: InventoryReservation
}> {
  if (!isValidQuantity(quantity)) {
    return {
      ok: false,
      error: { code: 'INVALID_QUANTITY', detail: String(quantity) },
    }
  }
  const available = getInventoryAvailableQuantity(inv, resourceId)
  if (available < quantity) {
    return {
      ok: false,
      error: {
        code: 'INSUFFICIENT_AVAILABLE',
        detail: `${resourceId}: need ${quantity}, have ${available}`,
      },
    }
  }
  const reservation: InventoryReservation = {
    id: reservationId,
    inventoryId: inv.id,
    resourceId,
    quantity,
    ownerId,
    purpose,
    createdAtTick: currentTick,
    expiresAtTick: currentTick + Math.max(1, ttlTicks),
  }
  return {
    ok: true,
    value: {
      inventory: {
        ...inv,
        reservations: { ...inv.reservations, [reservationId]: reservation },
      },
      reservation,
    },
    events: [
      {
        type: 'INVENTORY_RESERVED',
        reservationId,
        inventoryId: inv.id,
        resourceId,
        quantity,
      },
    ],
  }
}

export function releaseInventoryReservation(
  inv: Inventory,
  reservationId: string,
): InventoryOpResult<Inventory> {
  const existing = inv.reservations[reservationId]
  if (!existing) {
    return {
      ok: false,
      error: { code: 'RESERVATION_NOT_FOUND', detail: reservationId },
    }
  }
  const nextRes = { ...inv.reservations }
  delete nextRes[reservationId]
  return {
    ok: true,
    value: { ...inv, reservations: nextRes },
    events: [
      {
        type: 'INVENTORY_RESERVATION_RELEASED',
        reservationId,
        inventoryId: inv.id,
        resourceId: existing.resourceId,
        quantity: existing.quantity,
      },
    ],
  }
}

export function consumeInventoryReservation(
  inv: Inventory,
  reservationId: string,
  quantity?: number,
): InventoryOpResult<Inventory> {
  const existing = inv.reservations[reservationId]
  if (!existing) {
    return {
      ok: false,
      error: { code: 'RESERVATION_NOT_FOUND', detail: reservationId },
    }
  }
  const consumeQty = quantity ?? existing.quantity
  if (!isValidQuantity(consumeQty) || consumeQty > existing.quantity) {
    return {
      ok: false,
      error: {
        code: 'RESERVATION_EXCEEDED',
        detail: `${consumeQty} > ${existing.quantity}`,
      },
    }
  }
  const total = getInventoryTotalQuantity(inv, existing.resourceId)
  if (total < consumeQty) {
    return {
      ok: false,
      error: { code: 'INSUFFICIENT_AVAILABLE', detail: existing.resourceId },
    }
  }

  const nextItems = { ...inv.items }
  const remItem = total - consumeQty
  if (remItem <= 0) delete nextItems[existing.resourceId]
  else nextItems[existing.resourceId] = remItem

  const nextRes = { ...inv.reservations }
  const remRes = existing.quantity - consumeQty
  if (remRes <= 0) delete nextRes[reservationId]
  else nextRes[reservationId] = { ...existing, quantity: remRes }

  return {
    ok: true,
    value: { ...inv, items: nextItems, reservations: nextRes },
    events: [
      {
        type: 'INVENTORY_RESERVATION_CONSUMED',
        reservationId,
        inventoryId: inv.id,
        resourceId: existing.resourceId,
        quantity: consumeQty,
      },
    ],
  }
}

export function transferResourceBetweenInventories(
  from: Inventory,
  to: Inventory,
  resourceId: string,
  quantity: number,
  resourceCatalog?: readonly ResourceDefinition[],
): InventoryOpResult<{ from: Inventory; to: Inventory }> {
  const acceptCheck = canInventoryAccept(
    to,
    resourceId,
    quantity,
    resourceCatalog,
  )
  if (!acceptCheck.ok) return acceptCheck
  const remRes = removeResourceFromInventory(from, resourceId, quantity)
  if (!remRes.ok) return remRes
  const addRes = addResourceToInventory(
    to,
    resourceId,
    quantity,
    resourceCatalog,
  )
  if (!addRes.ok) return addRes
  return {
    ok: true,
    value: { from: remRes.value, to: addRes.value },
    events: [
      {
        type: 'INVENTORY_TRANSFERRED',
        fromInventoryId: from.id,
        toInventoryId: to.id,
        resourceId,
        quantity,
      },
    ],
  }
}

export function addLedgerResource(
  ledger: ResourceLedger,
  resourceId: string,
  quantity: number,
): ResourceLedger {
  if (!Number.isFinite(quantity) || quantity <= 0) return ledger
  return { ...ledger, [resourceId]: (ledger[resourceId] ?? 0) + quantity }
}

export function removeLedgerResource(
  ledger: ResourceLedger,
  resourceId: string,
  quantity: number,
): { ok: true; ledger: ResourceLedger } | { ok: false; error: InventoryError } {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return {
      ok: false,
      error: { code: 'INVALID_QUANTITY', detail: String(quantity) },
    }
  }
  const avail = ledger[resourceId] ?? 0
  if (avail < quantity) {
    return {
      ok: false,
      error: {
        code: 'INSUFFICIENT_AVAILABLE',
        detail: `${resourceId}: need ${quantity}, have ${avail}`,
      },
    }
  }
  return {
    ok: true,
    ledger: { ...ledger, [resourceId]: avail - quantity },
  }
}
