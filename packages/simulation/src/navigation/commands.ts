import {
  facingToVillagerFacing,
  villagerFacingToFacing,
  type BuildingInstanceId,
  type LogicalWorldPosition,
  type MovementCommand,
  type MovementDomainEvent,
  type MovementPriority,
  type MovementResult,
  type MovementState,
  type MovementTarget,
  type NavigationConfig,
  type PathfindingResult,
  type TilePosition,
  type VillagerFacing,
  type VillagerId,
  type VillagerInstance,
  type VillagerState,
  type VillagerTraitDefinition,
  type VillageState,
} from '@langta/shared'
import type { BuildingCatalogs } from '../buildings/validation.ts'
import { tileKey } from '../buildings/footprint.ts'
import { resolveBestNaturalObjectAccessPoint } from './access.ts'
import { resolveBestWorkPoint } from '../workplace/system.ts'
import { findPathAStar, type PathCache } from './astar.ts'
import {
  FALLBACK_NAVIGATION_CONFIG,
  getNavigationCell,
  isTileWalkable,
} from './grid.ts'
import {
  releaseVillagerReservations,
  resolveCollisionFreeDestination,
} from './occupancy.ts'
import { computeEffectiveMovementSpeed } from './speed.ts'

export interface MovementCommandActionResult {
  state: VillageState
  result: MovementResult
  events: MovementDomainEvent[]
}

export function createInitialMovementState(
  tile: TilePosition,
  facing: VillagerFacing = 'south',
  baseSpeed: number = FALLBACK_NAVIGATION_CONFIG.baseMovementSpeed,
): MovementState {
  return {
    logicalPosition: { x: tile.x, y: tile.y },
    currentTile: { x: tile.x, y: tile.y },
    targetPosition: null,
    targetTile: null,
    target: null,
    path: [],
    waypointIndex: 0,
    status: 'IDLE',
    facing: villagerFacingToFacing(facing),
    baseSpeed,
    effectiveSpeed: baseSpeed,
    lastNavigationRevision: 0,
    repathAttempts: 0,
    lastRepathTick: -1,
    blockedTicks: 0,
    commandId: null,
    priority: 'NORMAL',
    failureReason: null,
  }
}

export function canVillagerMove(villager: VillagerInstance): boolean {
  return villager.state !== 'UNAVAILABLE' && villager.state !== 'SICK'
}

function mapStatusToVillagerState(
  currentState: VillagerState,
  nextMovementStatus: MovementState['status'],
): VillagerState {
  if (
    nextMovementStatus === 'MOVING' ||
    nextMovementStatus === 'PATH_PENDING'
  ) {
    return 'MOVING'
  }
  if (nextMovementStatus === 'BLOCKED') {
    return 'WAITING'
  }
  if (currentState === 'MOVING' || currentState === 'WAITING') {
    return 'IDLE'
  }
  return currentState
}

function executeMovementCommand(
  state: VillageState,
  villagerId: VillagerId,
  target: MovementTarget,
  catalogs: Pick<BuildingCatalogs, 'buildings'>,
  priority: MovementPriority = 'NORMAL',
  config: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  explicitOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
  cache?: PathCache,
  existingCommandId?: string,
): MovementCommandActionResult {
  const villager = state.villagers[villagerId]
  if (!villager) {
    return {
      state,
      result: {
        ok: false,
        villagerId,
        commandId: null,
        status: 'FAILED',
        pathResult: null,
        failureReason: 'Villager not found.',
      },
      events: [],
    }
  }

  if (!canVillagerMove(villager)) {
    return {
      state,
      result: {
        ok: false,
        villagerId,
        commandId: villager.movement.commandId,
        status: villager.movement.status,
        pathResult: null,
        failureReason: 'Villager is currently unable to move.',
      },
      events: [],
    }
  }

  const commandId = existingCommandId ?? 'move_' + state.nextMovementCommandSeq
  const nextSeq = existingCommandId
    ? state.nextMovementCommandSeq
    : state.nextMovementCommandSeq + 1
  const startTile: TilePosition = {
    x: villager.position.x,
    y: villager.position.y,
  }
  const events: MovementDomainEvent[] = [
    {
      type: 'MOVEMENT_REQUESTED',
      villagerId,
      commandId,
      target,
    },
  ]

  let pathResult: PathfindingResult
  let resolvedTargetTile: TilePosition | null = null

  if (target.kind === 'tile') {
    const desired = isTileWalkable(
      state.navigation,
      target.tile.x,
      target.tile.y,
    )
      ? resolveCollisionFreeDestination(state, target.tile, villagerId)
      : target.tile
    pathResult = findPathAStar(
      state.navigation,
      { start: startTile, target: desired },
      config,
      cache,
    )
    resolvedTargetTile = pathResult.actualTarget
  } else if (target.kind === 'position') {
    const tile: TilePosition = {
      x: Math.round(target.position.x),
      y: Math.round(target.position.y),
    }
    const desired = isTileWalkable(state.navigation, tile.x, tile.y)
      ? resolveCollisionFreeDestination(state, tile, villagerId)
      : tile
    pathResult = findPathAStar(
      state.navigation,
      { start: startTile, target: desired },
      config,
      cache,
    )
    resolvedTargetTile = pathResult.actualTarget
  } else if (target.kind === 'building') {
    const building = state.buildings[target.buildingId]
    if (!building || building.status === 'demolished') {
      pathResult = {
        status: 'INVALID_TARGET',
        requestedStart: startTile,
        requestedTarget: startTile,
        actualTarget: null,
        waypoints: [],
        totalCost: 0,
        pathLength: 0,
        visitedNodes: 0,
        navigationRevision: state.navigation.revision,
        failureReason: 'Target building does not exist.',
      }
    } else {
      const resolved = resolveBestWorkPoint(
        state,
        villagerId,
        startTile,
        target.buildingId,
        catalogs,
        config,
        explicitOffsets,
        cache,
      )
      pathResult = resolved.pathResult
      resolvedTargetTile = resolved.workPoint?.tile ?? null
    }
  } else {
    const resolved = resolveBestNaturalObjectAccessPoint(
      state,
      startTile,
      target.objectId,
      config,
      cache,
    )
    pathResult = resolved.pathResult
    resolvedTargetTile = resolved.targetTile
  }

  // If invalid or unreachable, DO NOT destroy existing valid movement command!
  if (
    pathResult.status !== 'SUCCESS' &&
    pathResult.status !== 'ALREADY_AT_TARGET'
  ) {
    const reason = pathResult.failureReason ?? 'Path not found.'
    events.push({
      type: 'PATH_NOT_FOUND',
      villagerId,
      commandId,
      status: pathResult.status,
      reason,
    })
    return {
      state: { ...state, nextMovementCommandSeq: nextSeq },
      result: {
        ok: false,
        villagerId,
        commandId,
        status: 'FAILED',
        pathResult,
        failureReason: reason,
      },
      events,
    }
  }

  const previousCommandId = villager.movement.commandId
  if (previousCommandId && previousCommandId !== commandId) {
    events.push({
      type: 'VILLAGER_TARGET_CHANGED',
      villagerId,
      previousCommandId,
      nextCommandId: commandId,
      target,
    })
  }

  let nextReservations = releaseVillagerReservations(
    state.pathReservations,
    villagerId,
  )

  if (pathResult.status === 'ALREADY_AT_TARGET' || !resolvedTargetTile) {
    const arrivedTile = resolvedTargetTile ?? startTile
    const nextMovement: MovementState = {
      ...villager.movement,
      logicalPosition: { x: arrivedTile.x, y: arrivedTile.y },
      currentTile: arrivedTile,
      targetPosition: { x: arrivedTile.x, y: arrivedTile.y },
      targetTile: arrivedTile,
      target,
      path: [],
      waypointIndex: 0,
      status: 'ARRIVED',
      lastNavigationRevision: state.navigation.revision,
      repathAttempts: 0,
      blockedTicks: 0,
      commandId,
      priority,
      failureReason: null,
    }
    const nextVillager: VillagerInstance = {
      ...villager,
      position: arrivedTile,
      state: mapStatusToVillagerState(villager.state, 'ARRIVED'),
      movement: nextMovement,
    }
    events.push({
      type: 'VILLAGER_MOVEMENT_COMPLETED',
      villagerId,
      commandId,
      arrivedTile,
      target,
    })
    return {
      state: {
        ...state,
        nextMovementCommandSeq: nextSeq,
        villagers: { ...state.villagers, [villagerId]: nextVillager },
        pathReservations: nextReservations,
      },
      result: {
        ok: true,
        villagerId,
        commandId,
        status: 'ARRIVED',
        pathResult,
        failureReason: null,
      },
      events,
    }
  }

  const startCell = getNavigationCell(
    state.navigation,
    startTile.x,
    startTile.y,
  )
  const speed = computeEffectiveMovementSpeed(
    villager,
    startCell,
    traitCatalog,
    config,
  )

  // Reserve destination tile temporarily to reduce stacking.
  const destKey = tileKey(resolvedTargetTile.x, resolvedTargetTile.y)
  nextReservations = {
    ...nextReservations,
    [destKey]: {
      tileKey: destKey,
      tile: resolvedTargetTile,
      villagerId,
      commandId,
      expiresAtTick: state.clock.tick + Math.max(10, pathResult.pathLength * 4),
    },
  }

  const nextMovement: MovementState = {
    ...villager.movement,
    currentTile: startTile,
    targetPosition: { x: resolvedTargetTile.x, y: resolvedTargetTile.y },
    targetTile: resolvedTargetTile,
    target,
    path: pathResult.waypoints,
    waypointIndex: 0,
    status: 'MOVING',
    effectiveSpeed: speed.effective,
    lastNavigationRevision: state.navigation.revision,
    repathAttempts: 0,
    lastRepathTick: state.clock.tick,
    blockedTicks: 0,
    commandId,
    priority,
    failureReason: null,
  }

  const nextVillager: VillagerInstance = {
    ...villager,
    state: mapStatusToVillagerState(villager.state, 'MOVING'),
    facing: facingToVillagerFacing(nextMovement.facing),
    movement: nextMovement,
  }

  events.push({
    type: 'PATH_FOUND',
    villagerId,
    commandId,
    pathLength: pathResult.pathLength,
    totalCost: pathResult.totalCost,
    visitedNodes: pathResult.visitedNodes,
    navigationRevision: state.navigation.revision,
  })
  events.push({
    type: 'VILLAGER_MOVEMENT_STARTED',
    villagerId,
    commandId,
    targetTile: resolvedTargetTile,
  })

  // Drop any stale queued requests for this villager.
  const nextQueue = state.pathQueue.filter(
    (item) => item.command.villagerId !== villagerId,
  )

  return {
    state: {
      ...state,
      nextMovementCommandSeq: nextSeq,
      villagers: { ...state.villagers, [villagerId]: nextVillager },
      pathQueue: nextQueue,
      pathReservations: nextReservations,
    },
    result: {
      ok: true,
      villagerId,
      commandId,
      status: 'MOVING',
      pathResult,
      failureReason: null,
    },
    events,
  }
}

export function requestMoveToTile(
  state: VillageState,
  villagerId: VillagerId,
  tile: TilePosition,
  catalogs: Pick<BuildingCatalogs, 'buildings'>,
  priority: MovementPriority = 'NORMAL',
  config: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  cache?: PathCache,
): MovementCommandActionResult {
  return executeMovementCommand(
    state,
    villagerId,
    { kind: 'tile', tile },
    catalogs,
    priority,
    config,
    traitCatalog,
    undefined,
    cache,
  )
}

export function requestMoveToPosition(
  state: VillageState,
  villagerId: VillagerId,
  position: LogicalWorldPosition,
  catalogs: Pick<BuildingCatalogs, 'buildings'>,
  priority: MovementPriority = 'NORMAL',
  config: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  cache?: PathCache,
): MovementCommandActionResult {
  return executeMovementCommand(
    state,
    villagerId,
    { kind: 'position', position },
    catalogs,
    priority,
    config,
    traitCatalog,
    undefined,
    cache,
  )
}

export function requestMoveToBuilding(
  state: VillageState,
  villagerId: VillagerId,
  buildingId: BuildingInstanceId,
  catalogs: Pick<BuildingCatalogs, 'buildings'>,
  priority: MovementPriority = 'NORMAL',
  config: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  explicitOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
  cache?: PathCache,
): MovementCommandActionResult {
  return executeMovementCommand(
    state,
    villagerId,
    { kind: 'building', buildingId },
    catalogs,
    priority,
    config,
    traitCatalog,
    explicitOffsets,
    cache,
  )
}

export function requestMoveToNaturalObject(
  state: VillageState,
  villagerId: VillagerId,
  objectId: string,
  catalogs: Pick<BuildingCatalogs, 'buildings'>,
  priority: MovementPriority = 'NORMAL',
  config: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  cache?: PathCache,
): MovementCommandActionResult {
  return executeMovementCommand(
    state,
    villagerId,
    { kind: 'natural_object', objectId },
    catalogs,
    priority,
    config,
    traitCatalog,
    undefined,
    cache,
  )
}

export function updateMovementTarget(
  state: VillageState,
  villagerId: VillagerId,
  target: MovementTarget,
  catalogs: Pick<BuildingCatalogs, 'buildings'>,
  priority: MovementPriority = 'NORMAL',
  config: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  explicitOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
  cache?: PathCache,
): MovementCommandActionResult {
  return executeMovementCommand(
    state,
    villagerId,
    target,
    catalogs,
    priority,
    config,
    traitCatalog,
    explicitOffsets,
    cache,
  )
}

export function cancelMovement(
  state: VillageState,
  villagerId: VillagerId,
  reason = 'Cancelled',
): MovementCommandActionResult {
  const villager = state.villagers[villagerId]
  if (!villager) {
    return {
      state,
      result: {
        ok: false,
        villagerId,
        commandId: null,
        status: 'FAILED',
        pathResult: null,
        failureReason: 'Villager not found.',
      },
      events: [],
    }
  }

  const prevCommandId = villager.movement.commandId
  const currentTile = {
    x: Math.round(villager.movement.logicalPosition.x),
    y: Math.round(villager.movement.logicalPosition.y),
  }

  const nextMovement: MovementState = {
    ...villager.movement,
    logicalPosition: { x: currentTile.x, y: currentTile.y },
    currentTile,
    targetPosition: null,
    targetTile: null,
    target: null,
    path: [],
    waypointIndex: 0,
    status: 'CANCELLED',
    repathAttempts: 0,
    blockedTicks: 0,
    commandId: null,
    failureReason: null,
  }

  const nextVillager: VillagerInstance = {
    ...villager,
    position: currentTile,
    state: mapStatusToVillagerState(villager.state, 'CANCELLED'),
    movement: nextMovement,
  }

  const nextQueue = state.pathQueue.filter(
    (item) => item.command.villagerId !== villagerId,
  )
  const nextReservations = releaseVillagerReservations(
    state.pathReservations,
    villagerId,
  )

  return {
    state: {
      ...state,
      villagers: { ...state.villagers, [villagerId]: nextVillager },
      pathQueue: nextQueue,
      pathReservations: nextReservations,
    },
    result: {
      ok: true,
      villagerId,
      commandId: prevCommandId,
      status: 'CANCELLED',
      pathResult: null,
      failureReason: null,
    },
    events: [
      {
        type: 'VILLAGER_MOVEMENT_CANCELLED',
        villagerId,
        commandId: prevCommandId,
        reason,
      },
    ],
  }
}

export function enqueuePathRequest(
  state: VillageState,
  villagerId: VillagerId,
  target: MovementTarget,
  priority: MovementPriority = 'NORMAL',
): { state: VillageState; command: MovementCommand | null } {
  const villager = state.villagers[villagerId]
  if (!villager || !canVillagerMove(villager)) {
    return { state, command: null }
  }
  const command: MovementCommand = {
    id: 'move_' + state.nextMovementCommandSeq,
    villagerId,
    target,
    priority,
    issuedAtTick: state.clock.tick,
  }
  const filtered = state.pathQueue.filter(
    (q) => q.command.villagerId !== villagerId,
  )
  const nextVillager: VillagerInstance = {
    ...villager,
    state: 'MOVING',
    movement: {
      ...villager.movement,
      status: 'PATH_PENDING',
      commandId: command.id,
      target,
      priority,
      failureReason: null,
    },
  }
  return {
    state: {
      ...state,
      nextMovementCommandSeq: state.nextMovementCommandSeq + 1,
      villagers: { ...state.villagers, [villagerId]: nextVillager },
      pathQueue: [...filtered, { command, enqueuedAtTick: state.clock.tick }],
    },
    command,
  }
}

export function executeQueuedCommand(
  state: VillageState,
  command: MovementCommand,
  catalogs: Pick<BuildingCatalogs, 'buildings'>,
  config: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  explicitOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
  cache?: PathCache,
): MovementCommandActionResult {
  const villager = state.villagers[command.villagerId]
  // Skip stale or cancelled queued commands.
  if (!villager || villager.movement.commandId !== command.id) {
    return {
      state,
      result: {
        ok: false,
        villagerId: command.villagerId,
        commandId: command.id,
        status: 'CANCELLED',
        pathResult: null,
        failureReason: 'Queued movement command was superseded or cancelled.',
      },
      events: [],
    }
  }
  return executeMovementCommand(
    state,
    command.villagerId,
    command.target,
    catalogs,
    command.priority,
    config,
    traitCatalog,
    explicitOffsets,
    cache,
    command.id,
  )
}
