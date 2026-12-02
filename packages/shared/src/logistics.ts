import type { BuildingInstanceId } from './buildings.ts'
import type { InventoryId } from './inventory.ts'
import type { JobPriority } from './jobs.ts'
import type { VillagerId } from './villagers.ts'
import type { TilePosition } from './world.ts'

export type TransportRequestId = string

export type DeliveryStatus =
  | 'PENDING'
  | 'RESERVED'
  | 'ASSIGNED'
  | 'MOVING_TO_SOURCE'
  | 'PICKING_UP'
  | 'MOVING_TO_DESTINATION'
  | 'DELIVERING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'FAILED'

export type TransportEndpointKind =
  'storage' | 'construction_site' | 'resource_drop' | 'building'

export interface TransportEndpoint {
  kind: TransportEndpointKind
  inventoryId: InventoryId
  buildingId?: BuildingInstanceId
  siteId?: string
  dropId?: string
  tile: TilePosition
}

export interface TransportRequest {
  id: TransportRequestId
  resourceId: string
  quantity: number
  pickedUpQuantity: number
  deliveredQuantity: number
  source: TransportEndpoint
  destination: TransportEndpoint
  priority: JobPriority
  status: DeliveryStatus
  assignedVillagerId: VillagerId | null
  sourceReservationId: string | null
  movementCommandId: string | null
  purpose: string
  createdAtTick: number
  updatedAtTick: number
  failureReason: string | null
}

export interface LogisticsSummary {
  pending: number
  active: number
  completed: number
  blocked: number
  totalCargoInTransit: number
  assignedTransporters: number
}

export interface TransportRequestCreatedEvent {
  type: 'TRANSPORT_REQUEST_CREATED'
  requestId: TransportRequestId
  resourceId: string
  quantity: number
}

export interface TransportPickedUpEvent {
  type: 'TRANSPORT_PICKED_UP'
  requestId: TransportRequestId
  villagerId: VillagerId
  resourceId: string
  quantity: number
}

export interface TransportDeliveredEvent {
  type: 'TRANSPORT_DELIVERED'
  requestId: TransportRequestId
  villagerId: VillagerId
  resourceId: string
  quantity: number
}

export interface TransportCompletedEvent {
  type: 'TRANSPORT_COMPLETED'
  requestId: TransportRequestId
  resourceId: string
  totalDelivered: number
}

export interface TransportCancelledEvent {
  type: 'TRANSPORT_CANCELLED'
  requestId: TransportRequestId
  reason: string
}

export interface TransportFailedEvent {
  type: 'TRANSPORT_FAILED'
  requestId: TransportRequestId
  reason: string
}

export type LogisticsDomainEvent =
  | TransportRequestCreatedEvent
  | TransportPickedUpEvent
  | TransportDeliveredEvent
  | TransportCompletedEvent
  | TransportCancelledEvent
  | TransportFailedEvent
