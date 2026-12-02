import type {
  BuildingDomainEvent,
  BuildingOccupancy,
  ConstructionConfig,
  ConstructionDomainEvent,
  ConstructionPriority,
  ConstructionResult,
  ConstructionSite,
  ConstructionSiteId,
  ConstructionStatus,
  VillageState,
  WorldState,
} from '@langta/shared'
import { depositToVillageStorage } from '../inventory/queries.ts'
import { releaseJobWorkers } from '../jobs/commands.ts'
import { getJobByConstructionSiteId } from '../jobs/registry.ts'
import {
  areMaterialsDelivered,
  calculateCancellationRefund,
  FALLBACK_CONSTRUCTION_CONFIG,
} from './adapters.ts'
import {
  getActiveConstructionSites,
  getAvailableWorkforce,
  getTotalAssignedWorkforce,
} from './queue.ts'
import {
  canTransitionConstructionStatus,
  isActiveConstructionStatus,
} from './stateMachine.ts'

function cloneWorldClearingTiles(
  world: WorldState,
  tiles: readonly { x: number; y: number }[],
): WorldState {
  const nextTiles = world.tiles.slice()
  for (const pos of tiles) {
    const idx = pos.y * world.width + pos.x
    if (idx >= 0 && idx < nextTiles.length) {
      const tile = { ...nextTiles[idx] }
      delete tile.buildingId
      nextTiles[idx] = tile
    }
  }
  return { ...world, tiles: nextTiles }
}

export function assignConstructionWorkers(
  state: VillageState,
  siteId: ConstructionSiteId,
  workers: number,
): ConstructionResult {
  const site = state.constructionSites[siteId]
  if (!site) return { ok: false, error: { code: 'SITE_NOT_FOUND' } }
  if (site.status === 'COMPLETED') {
    return { ok: false, error: { code: 'ALREADY_COMPLETED' } }
  }
  if (site.status === 'CANCELLED') {
    return { ok: false, error: { code: 'ALREADY_CANCELLED' } }
  }
  if (!isActiveConstructionStatus(site.status) || site.paused) {
    return { ok: false, error: { code: 'SITE_NOT_ACTIVE' } }
  }
  if (!Number.isSafeInteger(workers) || workers < 0) {
    return { ok: false, error: { code: 'INVALID_WORKER_COUNT' } }
  }
  if (workers > site.workerCapacity) {
    return { ok: false, error: { code: 'EXCEEDS_WORKER_CAPACITY' } }
  }
  const otherAssigned = getTotalAssignedWorkforce(state) - site.assignedWorkers
  if (otherAssigned + workers > state.workforcePool) {
    return { ok: false, error: { code: 'INSUFFICIENT_WORKFORCE_POOL' } }
  }

  const delivered = areMaterialsDelivered(site)
  let nextStatus: ConstructionStatus = site.status
  if (delivered) {
    nextStatus = workers > 0 ? 'UNDER_CONSTRUCTION' : 'WAITING_WORKERS'
  }
  if (
    nextStatus !== site.status &&
    !canTransitionConstructionStatus(site.status, nextStatus)
  ) {
    return { ok: false, error: { code: 'INVALID_TRANSITION' } }
  }

  const startedNow =
    nextStatus === 'UNDER_CONSTRUCTION' && site.startedAtTick === null
  const nextSite: ConstructionSite = {
    ...site,
    assignedWorkers: workers,
    status: nextStatus,
    startedAtTick: startedNow ? state.clock.tick : site.startedAtTick,
  }

  const nextState: VillageState = {
    ...state,
    constructionSites: { ...state.constructionSites, [siteId]: nextSite },
  }

  const events: ConstructionDomainEvent[] = []
  if (workers !== site.assignedWorkers) {
    events.push({
      type: 'CONSTRUCTION_WORKFORCE_CHANGED',
      siteId,
      previous: site.assignedWorkers,
      current: workers,
    })
  }
  if (startedNow) {
    events.push({
      type: 'CONSTRUCTION_STARTED',
      siteId,
      buildingId: site.buildingId,
      tick: state.clock.tick,
    })
  }

  return { ok: true, state: nextState, site: nextSite, events }
}

export function autoAssignConstructionWorkforce(state: VillageState): {
  state: VillageState
  events: ConstructionDomainEvent[]
} {
  let current = state
  const events: ConstructionDomainEvent[] = []
  for (const site of getActiveConstructionSites(current)) {
    if (site.paused || !areMaterialsDelivered(site)) continue
    const free = getAvailableWorkforce(current)
    if (free <= 0) break
    const needed = site.workerCapacity - site.assignedWorkers
    if (needed <= 0) continue
    const nextWorkers = site.assignedWorkers + Math.min(free, needed)
    const res = assignConstructionWorkers(current, site.id, nextWorkers)
    if (res.ok) {
      current = res.state
      events.push(...res.events)
    }
  }
  return { state: current, events }
}

export function setConstructionPriority(
  state: VillageState,
  siteId: ConstructionSiteId,
  priority: ConstructionPriority,
): ConstructionResult {
  const site = state.constructionSites[siteId]
  if (!site) return { ok: false, error: { code: 'SITE_NOT_FOUND' } }
  if (!isActiveConstructionStatus(site.status)) {
    return { ok: false, error: { code: 'SITE_NOT_ACTIVE' } }
  }
  if (site.priority === priority) {
    return { ok: true, state, site, events: [] }
  }
  const nextSite: ConstructionSite = { ...site, priority }
  let nextState: VillageState = {
    ...state,
    constructionSites: { ...state.constructionSites, [siteId]: nextSite },
  }
  const job = getJobByConstructionSiteId(nextState, siteId)
  if (job) {
    const nextTasks = { ...nextState.tasks }
    for (const tid of job.taskIds) {
      const t = nextTasks[tid]
      if (t && t.status !== 'COMPLETED' && t.status !== 'CANCELLED') {
        nextTasks[tid] = { ...t, priority }
      }
    }
    nextState = {
      ...nextState,
      jobs: {
        ...nextState.jobs,
        [job.id]: { ...job, priority, updatedAtTick: state.clock.tick },
      },
      tasks: nextTasks,
    }
  }
  return {
    ok: true,
    state: nextState,
    site: nextSite,
    events: [
      {
        type: 'CONSTRUCTION_PRIORITY_CHANGED',
        siteId,
        previous: site.priority,
        current: priority,
      },
    ],
  }
}

export function pauseConstruction(
  state: VillageState,
  siteId: ConstructionSiteId,
): ConstructionResult {
  const site = state.constructionSites[siteId]
  if (!site) return { ok: false, error: { code: 'SITE_NOT_FOUND' } }
  if (site.status === 'COMPLETED') {
    return { ok: false, error: { code: 'ALREADY_COMPLETED' } }
  }
  if (site.status === 'CANCELLED') {
    return { ok: false, error: { code: 'ALREADY_CANCELLED' } }
  }
  if (!canTransitionConstructionStatus(site.status, 'PAUSED')) {
    return { ok: false, error: { code: 'INVALID_TRANSITION' } }
  }

  const nextSite: ConstructionSite = {
    ...site,
    status: 'PAUSED',
    paused: true,
    assignedWorkers: 0,
  }
  let nextState: VillageState = {
    ...state,
    constructionSites: { ...state.constructionSites, [siteId]: nextSite },
  }
  const job = getJobByConstructionSiteId(nextState, siteId)
  if (job) {
    const released = releaseJobWorkers(
      nextState,
      job.id,
      'Construction paused',
      'SUSPENDED',
    )
    nextState = {
      ...released.state,
      jobs: {
        ...released.state.jobs,
        [job.id]: {
          ...released.state.jobs[job.id],
          status: 'PAUSED',
          updatedAtTick: state.clock.tick,
        },
      },
    }
  }
  const events: ConstructionDomainEvent[] = [
    { type: 'CONSTRUCTION_PAUSED', siteId },
  ]
  if (site.assignedWorkers > 0) {
    events.push({
      type: 'CONSTRUCTION_WORKFORCE_CHANGED',
      siteId,
      previous: site.assignedWorkers,
      current: 0,
    })
  }
  return { ok: true, state: nextState, site: nextSite, events }
}

export function resumeConstruction(
  state: VillageState,
  siteId: ConstructionSiteId,
): ConstructionResult {
  const site = state.constructionSites[siteId]
  if (!site) return { ok: false, error: { code: 'SITE_NOT_FOUND' } }
  if (site.status !== 'PAUSED') {
    return { ok: false, error: { code: 'INVALID_TRANSITION' } }
  }

  const nextStatus: ConstructionStatus = areMaterialsDelivered(site)
    ? 'WAITING_WORKERS'
    : 'WAITING_MATERIALS'
  if (!canTransitionConstructionStatus(site.status, nextStatus)) {
    return { ok: false, error: { code: 'INVALID_TRANSITION' } }
  }

  const nextSite: ConstructionSite = {
    ...site,
    status: nextStatus,
    paused: false,
  }
  let nextState: VillageState = {
    ...state,
    constructionSites: { ...state.constructionSites, [siteId]: nextSite },
  }
  const job = getJobByConstructionSiteId(nextState, siteId)
  if (job && job.status === 'PAUSED') {
    const nextTasks = { ...nextState.tasks }
    for (const tid of job.taskIds) {
      const t = nextTasks[tid]
      if (t && t.status === 'SUSPENDED') {
        nextTasks[tid] = { ...t, status: 'PENDING' }
      }
    }
    nextState = {
      ...nextState,
      jobs: {
        ...nextState.jobs,
        [job.id]: {
          ...job,
          status: 'PENDING',
          updatedAtTick: state.clock.tick,
        },
      },
      tasks: nextTasks,
    }
  }
  return {
    ok: true,
    state: nextState,
    site: nextSite,
    events: [{ type: 'CONSTRUCTION_RESUMED', siteId }],
  }
}

export function cancelConstruction(
  state: VillageState,
  siteId: ConstructionSiteId,
  config: ConstructionConfig = FALLBACK_CONSTRUCTION_CONFIG,
  reason = 'Cancelled by player',
):
  | {
      ok: true
      state: VillageState
      site: ConstructionSite
      refunded: Record<string, number>
      events: (BuildingDomainEvent | ConstructionDomainEvent)[]
    }
  | {
      ok: false
      error: {
        code:
          | 'SITE_NOT_FOUND'
          | 'ALREADY_COMPLETED'
          | 'ALREADY_CANCELLED'
          | 'INVALID_TRANSITION'
      }
    } {
  const site = state.constructionSites[siteId]
  if (!site) return { ok: false, error: { code: 'SITE_NOT_FOUND' } }
  if (site.status === 'COMPLETED') {
    return { ok: false, error: { code: 'ALREADY_COMPLETED' } }
  }
  if (site.status === 'CANCELLED') {
    return { ok: false, error: { code: 'ALREADY_CANCELLED' } }
  }
  if (!canTransitionConstructionStatus(site.status, 'CANCELLED')) {
    return { ok: false, error: { code: 'INVALID_TRANSITION' } }
  }

  const { refunded, consumed } = calculateCancellationRefund(site, config)
  let refundedState = state
  for (const [resourceId, amount] of Object.entries(refunded)) {
    const dep = depositToVillageStorage(refundedState, resourceId, amount)
    refundedState = dep.state
  }
  const nextResources = refundedState.resources

  const building = state.buildings[site.buildingId]
  const nextBuildings = { ...state.buildings }
  const nextOccupancy: BuildingOccupancy = { ...state.occupancy }
  let nextWorld = state.world

  if (building) {
    delete nextBuildings[site.buildingId]
    for (const pos of building.occupiedTiles) {
      delete nextOccupancy[pos.x + ',' + pos.y]
    }
    nextWorld = cloneWorldClearingTiles(state.world, building.occupiedTiles)
  }

  const nextSite: ConstructionSite = {
    ...site,
    status: 'CANCELLED',
    paused: false,
    assignedWorkers: 0,
    cancellationReason: reason,
    materials: site.materials.map((m) => ({
      ...m,
      consumed: consumed[m.resourceId] ?? m.consumed,
    })),
  }

  let nextNavigation = state.navigation
  if (building && building.occupiedTiles.length > 0) {
    const nextCells = state.navigation.cells.slice()
    for (const pos of building.occupiedTiles) {
      const idx = pos.y * state.navigation.width + pos.x
      const prevCell = nextCells[idx]
      const worldTile = nextWorld.tiles[idx]
      if (!prevCell || !worldTile) continue
      const walkable =
        worldTile.terrainId !== 'deep_water' &&
        !prevCell.naturalObjectBlocking &&
        !prevCell.depositBlocking
      nextCells[idx] = {
        ...prevCell,
        buildingId: null,
        constructionSiteId: null,
        staticObstacle: !walkable,
        walkable,
      }
    }
    nextNavigation = {
      ...state.navigation,
      revision: state.navigation.revision + 1,
      cells: nextCells,
    }
  }

  let nextState: VillageState = {
    ...state,
    world: nextWorld,
    buildings: nextBuildings,
    occupancy: nextOccupancy,
    navigation: nextNavigation,
    inventories: refundedState.inventories,
    ledger: refundedState.ledger,
    resources: nextResources,
    constructionSites: { ...state.constructionSites, [siteId]: nextSite },
  }

  const job = getJobByConstructionSiteId(nextState, siteId)
  if (job) {
    const released = releaseJobWorkers(nextState, job.id, reason, 'CANCELLED')
    nextState = {
      ...released.state,
      jobs: {
        ...released.state.jobs,
        [job.id]: {
          ...released.state.jobs[job.id],
          status: 'CANCELLED',
          updatedAtTick: state.clock.tick,
        },
      },
    }
  }

  const events: (BuildingDomainEvent | ConstructionDomainEvent)[] = [
    {
      type: 'CONSTRUCTION_CANCELLED',
      siteId,
      buildingId: site.buildingId,
      refunded,
      reason,
    },
  ]
  if (site.assignedWorkers > 0) {
    events.push({
      type: 'CONSTRUCTION_WORKFORCE_CHANGED',
      siteId,
      previous: site.assignedWorkers,
      current: 0,
    })
  }
  if (Object.keys(refunded).length > 0) {
    events.push({
      type: 'RESOURCE_BALANCE_CHANGED',
      changes: refunded,
    })
  }

  return { ok: true, state: nextState, site: nextSite, refunded, events }
}

export function setGameSpeed(
  state: VillageState,
  speed: number,
  config: ConstructionConfig = FALLBACK_CONSTRUCTION_CONFIG,
): VillageState {
  if (!config.supportedSpeeds.includes(speed)) return state
  return {
    ...state,
    gameSpeed: speed,
    paused: speed === 0,
  }
}

export function setGamePaused(
  state: VillageState,
  paused: boolean,
): VillageState {
  if (paused) {
    return { ...state, paused: true }
  }
  return {
    ...state,
    paused: false,
    gameSpeed: state.gameSpeed === 0 ? 1 : state.gameSpeed,
  }
}
