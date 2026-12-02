import type { BuildingInstanceId } from './buildings.ts'
import type { VillagerFacing, VillagerId } from './villagers.ts'
import type { TilePosition } from './world.ts'

export type NavigationRevision = number

export type FacingDirection = 'NORTH' | 'SOUTH' | 'EAST' | 'WEST'

export interface LogicalWorldPosition {
  x: number
  y: number
}

export interface NavigationCell {
  x: number
  y: number
  walkable: boolean
  movementCost: number
  staticObstacle: boolean
  buildingId: BuildingInstanceId | null
  constructionSiteId: string | null
  naturalObjectBlocking: boolean
  depositBlocking: boolean
}

export interface NavigationGrid {
  width: number
  height: number
  revision: NavigationRevision
  minMovementCost: number
  cells: NavigationCell[]
}

export interface NavigationConfig {
  readonly allowDiagonal: boolean
  readonly preventCornerCutting: boolean
  readonly maxSearchNodes: number
  readonly baseMovementSpeed: number
  readonly minMovementSpeed: number
  readonly maxMovementSpeed: number
  readonly repathCooldownTicks: number
  readonly maxRepathAttempts: number
  readonly maxBlockedTicksBeforeFail: number
  readonly maxPathRequestsPerTick: number
  readonly enablePathCache: boolean
  readonly maxPathCacheEntries: number
  readonly roadSpeedMultiplier: number
}

export type PathfindingStatus =
  | 'SUCCESS'
  | 'ALREADY_AT_TARGET'
  | 'INVALID_START'
  | 'INVALID_TARGET'
  | 'TARGET_BLOCKED'
  | 'UNREACHABLE'
  | 'SEARCH_LIMIT_REACHED'
  | 'CANCELLED'

export type PathfindingError = Exclude<
  PathfindingStatus,
  'SUCCESS' | 'ALREADY_AT_TARGET'
>

export interface PathNode {
  x: number
  y: number
  g: number
  h: number
  f: number
  parentIndex: number
}

export interface PathWaypoint {
  x: number
  y: number
  cost: number
}

export interface PathfindingRequest {
  start: TilePosition
  target: TilePosition
  allowDiagonal?: boolean
  maxSearchNodes?: number
}

export interface PathfindingResult {
  status: PathfindingStatus
  requestedStart: TilePosition
  requestedTarget: TilePosition
  actualTarget: TilePosition | null
  waypoints: PathWaypoint[]
  totalCost: number
  pathLength: number
  visitedNodes: number
  navigationRevision: NavigationRevision
  failureReason: string | null
}

export type MovementStatus =
  | 'IDLE'
  | 'PATH_PENDING'
  | 'MOVING'
  | 'BLOCKED'
  | 'ARRIVED'
  | 'FAILED'
  | 'CANCELLED'

export type MovementPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'

export type MovementTarget =
  | { kind: 'tile'; tile: TilePosition }
  | { kind: 'position'; position: LogicalWorldPosition }
  | { kind: 'building'; buildingId: BuildingInstanceId }
  | { kind: 'natural_object'; objectId: string }

export interface MovementSpeed {
  base: number
  terrainMultiplier: number
  traitMultiplier: number
  roadMultiplier: number
  effective: number
}

export interface BuildingAccessPoint {
  tile: TilePosition
  buildingId: BuildingInstanceId
  source: 'explicit' | 'perimeter' | 'construction'
}

export interface DynamicObstacle {
  tile: TilePosition
  reason: 'building' | 'construction' | 'villager'
  entityId: string
}

export interface PathReservation {
  tileKey: string
  tile: TilePosition
  villagerId: VillagerId
  commandId: string
  expiresAtTick: number
}

export interface MovementCommand {
  id: string
  villagerId: VillagerId
  target: MovementTarget
  priority: MovementPriority
  issuedAtTick: number
}

export interface QueuedPathRequest {
  command: MovementCommand
  enqueuedAtTick: number
}

export interface MovementState {
  logicalPosition: LogicalWorldPosition
  currentTile: TilePosition
  targetPosition: LogicalWorldPosition | null
  targetTile: TilePosition | null
  target: MovementTarget | null
  path: PathWaypoint[]
  waypointIndex: number
  status: MovementStatus
  facing: FacingDirection
  baseSpeed: number
  effectiveSpeed: number
  lastNavigationRevision: NavigationRevision
  repathAttempts: number
  lastRepathTick: number
  blockedTicks: number
  commandId: string | null
  priority: MovementPriority
  failureReason: string | null
}

export interface MovementResult {
  ok: boolean
  villagerId: VillagerId
  commandId: string | null
  status: MovementStatus
  pathResult: PathfindingResult | null
  failureReason: string | null
}

export interface PathfindingStats {
  pathLength: number
  totalCost: number
  visitedNodes: number
  durationMs: number
  navigationRevision: NavigationRevision
  repathCount: number
  queuedRequests: number
}

export interface MovementRequestedEvent {
  type: 'MOVEMENT_REQUESTED'
  villagerId: VillagerId
  commandId: string
  target: MovementTarget
}

export interface PathFoundEvent {
  type: 'PATH_FOUND'
  villagerId: VillagerId
  commandId: string
  pathLength: number
  totalCost: number
  visitedNodes: number
  navigationRevision: NavigationRevision
}

export interface PathNotFoundEvent {
  type: 'PATH_NOT_FOUND'
  villagerId: VillagerId
  commandId: string
  status: PathfindingStatus
  reason: string
}

export interface VillagerMovementStartedEvent {
  type: 'VILLAGER_MOVEMENT_STARTED'
  villagerId: VillagerId
  commandId: string
  targetTile: TilePosition
}

export interface VillagerMovementBlockedEvent {
  type: 'VILLAGER_MOVEMENT_BLOCKED'
  villagerId: VillagerId
  commandId: string
  tile: TilePosition
  reason: string
}

export interface VillagerPathRecalculatedEvent {
  type: 'VILLAGER_PATH_RECALCULATED'
  villagerId: VillagerId
  commandId: string
  attempt: number
  pathLength: number
  navigationRevision: NavigationRevision
}

export interface VillagerMovementCompletedEvent {
  type: 'VILLAGER_MOVEMENT_COMPLETED'
  villagerId: VillagerId
  commandId: string
  arrivedTile: TilePosition
  target: MovementTarget | null
}

export interface VillagerMovementCancelledEvent {
  type: 'VILLAGER_MOVEMENT_CANCELLED'
  villagerId: VillagerId
  commandId: string | null
  reason: string
}

export interface VillagerMovementFailedEvent {
  type: 'VILLAGER_MOVEMENT_FAILED'
  villagerId: VillagerId
  commandId: string | null
  reason: string
}

export interface VillagerTargetChangedEvent {
  type: 'VILLAGER_TARGET_CHANGED'
  villagerId: VillagerId
  previousCommandId: string | null
  nextCommandId: string
  target: MovementTarget
}

export type MovementDomainEvent =
  | MovementRequestedEvent
  | PathFoundEvent
  | PathNotFoundEvent
  | VillagerMovementStartedEvent
  | VillagerMovementBlockedEvent
  | VillagerPathRecalculatedEvent
  | VillagerMovementCompletedEvent
  | VillagerMovementCancelledEvent
  | VillagerMovementFailedEvent
  | VillagerTargetChangedEvent

export function facingToVillagerFacing(dir: FacingDirection): VillagerFacing {
  switch (dir) {
    case 'NORTH':
      return 'north'
    case 'SOUTH':
      return 'south'
    case 'EAST':
      return 'east'
    case 'WEST':
      return 'west'
  }
}

export function villagerFacingToFacing(
  facing: VillagerFacing,
): FacingDirection {
  switch (facing) {
    case 'north':
      return 'NORTH'
    case 'south':
      return 'SOUTH'
    case 'east':
      return 'EAST'
    case 'west':
      return 'WEST'
  }
}
