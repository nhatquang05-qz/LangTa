import {
  facingToVillagerFacing,
  type MovementDomainEvent,
  type MovementPriority,
  type MovementState,
  type NavigationConfig,
  type PathfindingResult,
  type TilePosition,
  type VillagerInstance,
  type VillagerTraitDefinition,
  type VillageState,
} from '@langta/shared'
import type { BuildingCatalogs } from '../buildings/validation.ts'
import { resolveBestNaturalObjectAccessPoint } from './access.ts'
import { resolveBestWorkPoint } from '../workplace/system.ts'
import { findPathAStar, type PathCache } from './astar.ts'
import { executeQueuedCommand } from './commands.ts'
import {
  FALLBACK_NAVIGATION_CONFIG,
  getNavigationCell,
  isPathValidOnGrid,
  isTileWalkable,
} from './grid.ts'
import {
  cleanupExpiredReservations,
  releaseVillagerReservations,
} from './occupancy.ts'
import {
  computeEffectiveMovementSpeed,
  resolveFacingDirection,
} from './speed.ts'

const PRIORITY_RANK: Record<MovementPriority, number> = {
  URGENT: 0,
  HIGH: 1,
  NORMAL: 2,
  LOW: 3,
}

function isTargetStillValid(
  state: VillageState,
  movement: MovementState,
): boolean {
  const target = movement.target
  if (!target) return false
  if (target.kind === 'building') {
    const b = state.buildings[target.buildingId]
    return Boolean(b && b.status !== 'demolished')
  }
  if (target.kind === 'natural_object') {
    return Boolean(state.world.objects[target.objectId])
  }
  return true
}

function attemptRepath(
  state: VillageState,
  villager: VillagerInstance,
  catalogs: Pick<BuildingCatalogs, 'buildings'>,
  config: NavigationConfig,
  explicitOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
  cache?: PathCache,
): { pathResult: PathfindingResult; resolvedTile: TilePosition | null } {
  const start: TilePosition = {
    x: villager.position.x,
    y: villager.position.y,
  }
  const target = villager.movement.target
  if (!target) {
    return {
      resolvedTile: null,
      pathResult: {
        status: 'INVALID_TARGET',
        requestedStart: start,
        requestedTarget: start,
        actualTarget: null,
        waypoints: [],
        totalCost: 0,
        pathLength: 0,
        visitedNodes: 0,
        navigationRevision: state.navigation.revision,
        failureReason: 'Missing movement target.',
      },
    }
  }
  if (target.kind === 'building') {
    const res = resolveBestWorkPoint(
      state,
      villager.id,
      start,
      target.buildingId,
      catalogs,
      config,
      explicitOffsets,
      cache,
    )
    return {
      pathResult: res.pathResult,
      resolvedTile: res.workPoint?.tile ?? null,
    }
  }
  if (target.kind === 'natural_object') {
    const res = resolveBestNaturalObjectAccessPoint(
      state,
      start,
      target.objectId,
      config,
      cache,
    )
    return {
      pathResult: res.pathResult,
      resolvedTile: res.targetTile,
    }
  }
  const dest =
    target.kind === 'tile'
      ? target.tile
      : {
          x: Math.round(target.position.x),
          y: Math.round(target.position.y),
        }
  const pathResult = findPathAStar(
    state.navigation,
    { start, target: dest },
    config,
    cache,
  )
  return { pathResult, resolvedTile: pathResult.actualTarget }
}

export function stepVillagerMovement(
  state: VillageState,
  catalogs: Pick<BuildingCatalogs, 'buildings'>,
  config: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  explicitOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
  cache?: PathCache,
): { state: VillageState; events: MovementDomainEvent[] } {
  let currentState = state
  const events: MovementDomainEvent[] = []
  const currentTick = currentState.clock.tick

  // 1. Clean expired reservations.
  const cleanedReservations = cleanupExpiredReservations(
    currentState.pathReservations,
    currentTick,
  )
  if (cleanedReservations !== currentState.pathReservations) {
    currentState = { ...currentState, pathReservations: cleanedReservations }
  }

  // 2. Process queued path requests up to per-tick budget (deterministic priority order).
  if (currentState.pathQueue.length > 0) {
    const sortedQueue = currentState.pathQueue
      .slice()
      .sort(
        (a, b) =>
          PRIORITY_RANK[a.command.priority] -
            PRIORITY_RANK[b.command.priority] ||
          a.enqueuedAtTick - b.enqueuedAtTick ||
          a.command.id.localeCompare(b.command.id),
      )
    const budget = Math.max(1, config.maxPathRequestsPerTick)
    const toProcess = sortedQueue.slice(0, budget)
    const remaining = sortedQueue.slice(budget)
    currentState = { ...currentState, pathQueue: remaining }

    for (const item of toProcess) {
      const exec = executeQueuedCommand(
        currentState,
        item.command,
        catalogs,
        config,
        traitCatalog,
        explicitOffsets,
        cache,
      )
      currentState = exec.state
      if (exec.events.length > 0) events.push(...exec.events)
    }
  }

  // 3. Advance active moving/blocked villagers.
  let nextVillagers = currentState.villagers
  let nextReservations = currentState.pathReservations
  let villagersCopied = false

  const setVillager = (v: VillagerInstance) => {
    if (!villagersCopied) {
      nextVillagers = { ...currentState.villagers }
      villagersCopied = true
    }
    nextVillagers[v.id] = v
  }

  const nav = currentState.navigation
  for (const villager of Object.values(currentState.villagers)) {
    const m = villager.movement
    if (m.status !== 'MOVING' && m.status !== 'BLOCKED') continue

    // Check if target entity was removed (e.g., demolished building).
    if (!isTargetStillValid(currentState, m)) {
      const reason = 'Target no longer exists.'
      nextReservations = releaseVillagerReservations(
        nextReservations,
        villager.id,
      )
      setVillager({
        ...villager,
        state: 'IDLE',
        movement: {
          ...m,
          status: 'FAILED',
          path: [],
          waypointIndex: 0,
          target: null,
          targetTile: null,
          targetPosition: null,
          commandId: null,
          failureReason: reason,
        },
      })
      events.push({
        type: 'VILLAGER_MOVEMENT_FAILED',
        villagerId: villager.id,
        commandId: m.commandId,
        reason,
      })
      continue
    }

    // Revalidate remaining path if navigation topology changed or villager is BLOCKED.
    // Allow stepping onto the final waypoint if it is an authorized interior workplace WorkPoint.
    const isFinalInteriorWorkPoint =
      m.target?.kind === 'building' &&
      m.waypointIndex === m.path.length - 1 &&
      m.targetTile !== null &&
      m.path[m.waypointIndex]?.x === m.targetTile.x &&
      m.path[m.waypointIndex]?.y === m.targetTile.y

    let activeMovement = m
    const needsValidation =
      m.status === 'BLOCKED' ||
      m.lastNavigationRevision !== nav.revision ||
      (m.waypointIndex < m.path.length &&
        !isFinalInteriorWorkPoint &&
        !isTileWalkable(
          nav,
          m.path[m.waypointIndex].x,
          m.path[m.waypointIndex].y,
        ))

    if (needsValidation) {
      const checkEnd =
        m.target?.kind === 'building' && m.path.length > 0
          ? m.path.length - 1
          : m.path.length
      const prefixValid =
        m.path.length > 0 &&
        (m.waypointIndex >= checkEnd ||
          isPathValidOnGrid(nav, m.path.slice(0, checkEnd), m.waypointIndex))
      const pathStillValid =
        prefixValid &&
        (m.target?.kind === 'building' ||
          isPathValidOnGrid(nav, m.path, m.waypointIndex))

      if (pathStillValid && m.status === 'MOVING') {
        activeMovement = {
          ...m,
          lastNavigationRevision: nav.revision,
        }
      } else {
        // Path is blocked or villager is retrying from BLOCKED state.
        const wasAlreadyBlocked = m.status === 'BLOCKED'
        const blockedTicks = m.blockedTicks + 1
        const cooldownReady =
          currentTick - m.lastRepathTick >= config.repathCooldownTicks ||
          !wasAlreadyBlocked

        if (
          m.repathAttempts >= config.maxRepathAttempts ||
          blockedTicks >= config.maxBlockedTicksBeforeFail
        ) {
          const reason = 'Maximum repath attempts or blocked duration exceeded.'
          nextReservations = releaseVillagerReservations(
            nextReservations,
            villager.id,
          )
          setVillager({
            ...villager,
            state: 'IDLE',
            movement: {
              ...m,
              status: 'FAILED',
              path: [],
              waypointIndex: 0,
              blockedTicks,
              commandId: null,
              failureReason: reason,
            },
          })
          events.push({
            type: 'VILLAGER_MOVEMENT_FAILED',
            villagerId: villager.id,
            commandId: m.commandId,
            reason,
          })
          continue
        }

        if (cooldownReady) {
          const attempt = m.repathAttempts + 1
          const repath = attemptRepath(
            currentState,
            villager,
            catalogs,
            config,
            explicitOffsets,
            cache,
          )
          if (repath.pathResult.status === 'ALREADY_AT_TARGET') {
            const arrivedTile = {
              x: villager.position.x,
              y: villager.position.y,
            }
            nextReservations = releaseVillagerReservations(
              nextReservations,
              villager.id,
            )
            setVillager({
              ...villager,
              state: 'IDLE',
              movement: {
                ...m,
                logicalPosition: { ...arrivedTile },
                currentTile: arrivedTile,
                path: [],
                waypointIndex: 0,
                status: 'ARRIVED',
                lastNavigationRevision: nav.revision,
                repathAttempts: attempt,
                lastRepathTick: currentTick,
                blockedTicks: 0,
                failureReason: null,
              },
            })
            events.push({
              type: 'VILLAGER_MOVEMENT_COMPLETED',
              villagerId: villager.id,
              commandId: m.commandId ?? '',
              arrivedTile,
              target: m.target,
            })
            continue
          }

          if (repath.pathResult.status === 'SUCCESS' && repath.resolvedTile) {
            activeMovement = {
              ...m,
              path: repath.pathResult.waypoints,
              waypointIndex: 0,
              targetTile: repath.resolvedTile,
              targetPosition: { ...repath.resolvedTile },
              status: 'MOVING',
              lastNavigationRevision: nav.revision,
              repathAttempts: attempt,
              lastRepathTick: currentTick,
              blockedTicks: 0,
              failureReason: null,
            }
            events.push({
              type: 'VILLAGER_PATH_RECALCULATED',
              villagerId: villager.id,
              commandId: m.commandId ?? '',
              attempt,
              pathLength: repath.pathResult.pathLength,
              navigationRevision: nav.revision,
            })
          } else {
            const nextWp = m.path[m.waypointIndex] ?? villager.position
            const reason =
              repath.pathResult.failureReason ?? 'Path blocked by obstacle.'
            setVillager({
              ...villager,
              state: 'WAITING',
              movement: {
                ...m,
                status: 'BLOCKED',
                lastNavigationRevision: nav.revision,
                repathAttempts: attempt,
                lastRepathTick: currentTick,
                blockedTicks,
                failureReason: reason,
              },
            })
            if (!wasAlreadyBlocked) {
              events.push({
                type: 'VILLAGER_MOVEMENT_BLOCKED',
                villagerId: villager.id,
                commandId: m.commandId ?? '',
                tile: { x: nextWp.x, y: nextWp.y },
                reason,
              })
            }
            continue
          }
        } else {
          // Waiting for repath cooldown.
          setVillager({
            ...villager,
            state: 'WAITING',
            movement: {
              ...m,
              status: 'BLOCKED',
              blockedTicks,
            },
          })
          continue
        }
      }
    }

    // Move along waypoints using logical movement budget (can cross multiple waypoints without overshoot).
    let posX = activeMovement.logicalPosition.x
    let posY = activeMovement.logicalPosition.y
    let wpIndex = activeMovement.waypointIndex
    let facing = activeMovement.facing
    let effectiveSpeed = activeMovement.effectiveSpeed
    let remainingTimeBudget = 1.0 // 1 simulation tick

    while (remainingTimeBudget > 1e-6 && wpIndex < activeMovement.path.length) {
      const wp = activeMovement.path[wpIndex]
      const allowInteriorWorkStep =
        activeMovement.target?.kind === 'building' &&
        wpIndex === activeMovement.path.length - 1 &&
        activeMovement.targetTile !== null &&
        wp.x === activeMovement.targetTile.x &&
        wp.y === activeMovement.targetTile.y
      // Guard: never step into an unwalkable tile unless it is the authorized final interior workplace WorkPoint.
      if (!allowInteriorWorkStep && !isTileWalkable(nav, wp.x, wp.y)) {
        break
      }

      const curTileX = Math.round(posX)
      const curTileY = Math.round(posY)
      const cell = getNavigationCell(nav, curTileX, curTileY)
      const speedInfo = computeEffectiveMovementSpeed(
        villager,
        cell,
        traitCatalog,
        config,
      )
      effectiveSpeed = speedInfo.effective

      const dx = wp.x - posX
      const dy = wp.y - posY
      const dist = Math.hypot(dx, dy)

      if (dist <= 1e-6) {
        posX = wp.x
        posY = wp.y
        wpIndex++
        continue
      }

      facing = resolveFacingDirection(dx, dy, facing)
      const maxStep = effectiveSpeed * remainingTimeBudget

      if (maxStep >= dist) {
        // Reach waypoint exactly with zero overshoot; carry leftover time budget to next waypoint.
        posX = wp.x
        posY = wp.y
        remainingTimeBudget -= dist / effectiveSpeed
        wpIndex++
      } else {
        const ratio = maxStep / dist
        posX += dx * ratio
        posY += dy * ratio
        remainingTimeBudget = 0
      }
    }

    const arrived = wpIndex >= activeMovement.path.length
    const finalTile: TilePosition = {
      x: Math.round(posX),
      y: Math.round(posY),
    }

    if (arrived) {
      const endWp = activeMovement.path[activeMovement.path.length - 1]
      const arrivedTile = endWp ? { x: endWp.x, y: endWp.y } : finalTile
      nextReservations = releaseVillagerReservations(
        nextReservations,
        villager.id,
      )
      setVillager({
        ...villager,
        position: arrivedTile,
        state: 'IDLE',
        facing: facingToVillagerFacing(facing),
        movement: {
          ...activeMovement,
          logicalPosition: { x: arrivedTile.x, y: arrivedTile.y },
          currentTile: arrivedTile,
          waypointIndex: activeMovement.path.length,
          status: 'ARRIVED',
          facing,
          effectiveSpeed,
          blockedTicks: 0,
          failureReason: null,
        },
      })
      events.push({
        type: 'VILLAGER_MOVEMENT_COMPLETED',
        villagerId: villager.id,
        commandId: activeMovement.commandId ?? '',
        arrivedTile,
        target: activeMovement.target,
      })
    } else {
      setVillager({
        ...villager,
        position: finalTile,
        state: 'MOVING',
        facing: facingToVillagerFacing(facing),
        movement: {
          ...activeMovement,
          logicalPosition: { x: posX, y: posY },
          currentTile: finalTile,
          waypointIndex: wpIndex,
          status: 'MOVING',
          facing,
          effectiveSpeed,
          blockedTicks: 0,
          failureReason: null,
        },
      })
    }
  }

  if (!villagersCopied && nextReservations === currentState.pathReservations) {
    return { state: currentState, events }
  }

  return {
    state: {
      ...currentState,
      villagers: nextVillagers,
      pathReservations: nextReservations,
    },
    events,
  }
}
