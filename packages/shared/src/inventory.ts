import type { BuildingInstanceId } from './buildings.ts'
import type { ResourceAmount } from './definitions.ts'
import type { VillagerId } from './villagers.ts'
import type { TilePosition } from './world.ts'

export type InventoryId = string

export type InventoryOwnerKind =
  | 'storage'
  | 'villager'
  | 'construction_site'
  | 'production'
  | 'farm'
  | 'animal_enclosure'
  | 'resource_drop'

export interface InventoryOwner {
  kind: InventoryOwnerKind
  id: string
}

export interface InventoryStack {
  resourceId: string
  quantity: number
}

export type ResourceStack = InventoryStack

export interface InventorySlot {
  resourceId: string
  quantity: number
  reserved: number
  available: number
}

export interface InventoryCapacity {
  total: number
  used: number
  reservedCapacity: number
  remaining: number
}

export interface InventoryReservation {
  id: string
  inventoryId: InventoryId
  resourceId: string
  quantity: number
  ownerId: string
  purpose: string
  createdAtTick: number
  expiresAtTick: number
}

export interface Inventory {
  id: InventoryId
  ownerKind: InventoryOwnerKind
  ownerId: string
  capacity: number
  items: Record<string, number>
  reservations: Record<string, InventoryReservation>
  reservedCapacity: number
  allowedCategories: string[] | null
  allowedResourceIds: string[] | null
  priority: number
}

export interface ResourceDrop {
  id: string
  x: number
  y: number
  inventoryId: InventoryId
  createdAtTick: number
}

export type ResourceLedger = Record<string, number>

export interface ResourceBalanceSummary {
  resourceId: string
  total: number
  available: number
  reserved: number
  inTransit: number
  stored: number
  isLedger: boolean
}

export interface InventoryTransaction {
  kind: 'add' | 'remove' | 'transfer' | 'reserve' | 'release' | 'consume'
  inventoryId: InventoryId
  targetInventoryId?: InventoryId
  resourceId: string
  quantity: number
  tick: number
}

export interface ResourceTransfer {
  fromInventoryId: InventoryId
  toInventoryId: InventoryId
  resourceId: string
  quantity: number
}

export type InventoryErrorCode =
  | 'INVENTORY_NOT_FOUND'
  | 'UNKNOWN_RESOURCE'
  | 'INVALID_QUANTITY'
  | 'NON_PHYSICAL_RESOURCE'
  | 'CAPACITY_EXCEEDED'
  | 'RESOURCE_NOT_ALLOWED'
  | 'INSUFFICIENT_AVAILABLE'
  | 'RESERVATION_NOT_FOUND'
  | 'RESERVATION_EXCEEDED'
  | 'STORAGE_FULL'
  | 'STORAGE_NOT_EMPTY'

export interface InventoryError {
  code: InventoryErrorCode
  detail?: string
}

export interface GatheringConfig {
  readonly workPerAction: Readonly<Record<string, number>>
  readonly yieldPerAction: Readonly<Record<string, number>>
  readonly defaultWorkPerAction: number
  readonly defaultYieldPerAction: number
  readonly toolBonusMultiplier: number
  readonly expPerGatherAction: number
  readonly villagerCargoCapacity: number
  readonly carryingSpeedPenaltyMax: number
}

export interface InventoryAddedEvent {
  type: 'INVENTORY_ADDED'
  inventoryId: InventoryId
  resourceId: string
  quantity: number
}

export interface InventoryRemovedEvent {
  type: 'INVENTORY_REMOVED'
  inventoryId: InventoryId
  resourceId: string
  quantity: number
}

export interface InventoryTransferredEvent {
  type: 'INVENTORY_TRANSFERRED'
  fromInventoryId: InventoryId
  toInventoryId: InventoryId
  resourceId: string
  quantity: number
}

export interface InventoryReservedEvent {
  type: 'INVENTORY_RESERVED'
  reservationId: string
  inventoryId: InventoryId
  resourceId: string
  quantity: number
}

export interface InventoryReservationReleasedEvent {
  type: 'INVENTORY_RESERVATION_RELEASED'
  reservationId: string
  inventoryId: InventoryId
  resourceId: string
  quantity: number
}

export interface InventoryReservationConsumedEvent {
  type: 'INVENTORY_RESERVATION_CONSUMED'
  reservationId: string
  inventoryId: InventoryId
  resourceId: string
  quantity: number
}

export interface ResourceGatheredEvent {
  type: 'RESOURCE_GATHERED'
  villagerId: VillagerId
  resourceId: string
  quantity: number
  tile: TilePosition
  sourceId: string
}

export interface ResourceDepletedEvent {
  type: 'RESOURCE_DEPLETED'
  sourceId: string
  sourceKind: 'natural_object' | 'deposit'
  tile: TilePosition
}

export interface StorageFullWarningEvent {
  type: 'STORAGE_FULL_WARNING'
  resourceId: string
  quantity: number
  buildingId?: BuildingInstanceId
}

export type InventoryDomainEvent =
  | InventoryAddedEvent
  | InventoryRemovedEvent
  | InventoryTransferredEvent
  | InventoryReservedEvent
  | InventoryReservationReleasedEvent
  | InventoryReservationConsumedEvent
  | ResourceGatheredEvent
  | ResourceDepletedEvent
  | StorageFullWarningEvent

export type { ResourceAmount }
