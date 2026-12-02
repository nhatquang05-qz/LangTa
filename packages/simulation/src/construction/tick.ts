import type {
  BuildingInstance,
  ConstructionConfig,
  ConstructionSite,
  GameConfig,
  GameEvent,
  NavigationConfig,
  TilePosition,
  VillagerTraitDefinition,
  VillageState,
} from '@langta/shared'
import type { BuildingCatalogs } from '../buildings/validation.ts'
import type { PathCache } from '../navigation/astar.ts'
import { FALLBACK_NAVIGATION_CONFIG } from '../navigation/grid.ts'
import { stepVillagerMovement } from '../navigation/movement.ts'
import {
  areMaterialsDelivered,
  computeConsumedAmount,
  FALLBACK_CONSTRUCTION_CONFIG,
  temporaryWorkforceAdapter,
  type WorkforceContributionAdapter,
} from './adapters.ts'
import { getActiveConstructionSites } from './queue.ts'
import { canTransitionConstructionStatus } from './stateMachine.ts'

export function stepVillageTick(
  state: VillageState,
  gameConfig: GameConfig,
  catalogs: BuildingCatalogs,
  constructionConfig: ConstructionConfig = FALLBACK_CONSTRUCTION_CONFIG,
  workforceAdapter: WorkforceContributionAdapter = temporaryWorkforceAdapter,
  navigationConfig: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  explicitAccessOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
  pathCache?: PathCache,
): { state: VillageState; events: GameEvent[] } {
  if (state.paused || state.gameSpeed === 0) {
    return { state, events: [] }
  }

  const nextClock = {
    tick: state.clock.tick + 1,
    elapsedMs: state.clock.elapsedMs + gameConfig.tickDurationMs,
  }
  const events: GameEvent[] = [{ type: 'clock.tick', clock: nextClock }]

  const activeSites = getActiveConstructionSites(state)
  let nextSites = state.constructionSites
  let nextBuildings = state.buildings
  let nextHousing = state.housingCapacity
  let nextStorage = state.storageCapacity
  let sitesCopied = false
  let buildingsCopied = false

  const ensureCopies = () => {
    if (!sitesCopied) {
      nextSites = { ...state.constructionSites }
      sitesCopied = true
    }
    if (!buildingsCopied) {
      nextBuildings = { ...state.buildings }
      buildingsCopied = true
    }
  }

  for (const site of activeSites) {
    if (
      site.status !== 'UNDER_CONSTRUCTION' ||
      site.paused ||
      !areMaterialsDelivered(site)
    ) {
      continue
    }

    const workDelta = workforceAdapter.computeWorkDelta(
      site,
      constructionConfig,
    )
    if (workDelta <= 0) continue

    ensureCopies()
    const nextCompleted = Math.min(
      site.requiredWork,
      site.completedWork + workDelta,
    )
    const ratio =
      site.requiredWork > 0 ? Math.min(1, nextCompleted / site.requiredWork) : 1
    const isComplete = nextCompleted >= site.requiredWork

    const building = nextBuildings[site.buildingId]
    if (!building) continue

    if (
      isComplete &&
      canTransitionConstructionStatus(site.status, 'COMPLETED')
    ) {
      const def = catalogs.buildings.find((b) => b.id === site.definitionId)
      const finishedSite: ConstructionSite = {
        ...site,
        status: 'COMPLETED',
        completedWork: site.requiredWork,
        assignedWorkers: 0,
        completedAtTick: nextClock.tick,
        materials: site.materials.map((m) => ({
          ...m,
          consumed: m.required,
        })),
      }
      const finishedBuilding: BuildingInstance = {
        ...building,
        status: 'completed',
        constructionProgress: 1,
      }
      nextSites[site.id] = finishedSite
      nextBuildings[building.id] = finishedBuilding

      events.push({
        type: 'CONSTRUCTION_PROGRESS_CHANGED',
        siteId: site.id,
        buildingId: building.id,
        completedWork: site.requiredWork,
        requiredWork: site.requiredWork,
        progress: 1,
      })
      if (site.assignedWorkers > 0) {
        events.push({
          type: 'CONSTRUCTION_WORKFORCE_CHANGED',
          siteId: site.id,
          previous: site.assignedWorkers,
          current: 0,
        })
      }
      events.push({
        type: 'CONSTRUCTION_COMPLETED',
        siteId: site.id,
        buildingId: building.id,
        definitionId: site.definitionId,
        tick: nextClock.tick,
      })
      events.push({
        type: 'BUILDING_COMPLETED',
        buildingId: building.id,
        definitionId: site.definitionId,
        tick: nextClock.tick,
      })

      if (def && def.housingCapacity > 0) {
        const previous = nextHousing
        nextHousing += def.housingCapacity
        events.push({
          type: 'HOUSING_CAPACITY_CHANGED',
          previous,
          current: nextHousing,
        })
      }
      if (def && def.storageCapacity > 0) {
        const previous = nextStorage
        nextStorage += def.storageCapacity
        events.push({
          type: 'STORAGE_CAPACITY_CHANGED',
          previous,
          current: nextStorage,
        })
      }
    } else {
      const updatedSite: ConstructionSite = {
        ...site,
        completedWork: nextCompleted,
        materials: site.materials.map((m) => ({
          ...m,
          consumed: Math.max(
            m.consumed,
            computeConsumedAmount(
              m.required,
              ratio,
              constructionConfig.refundRounding,
            ),
          ),
        })),
      }
      const updatedBuilding: BuildingInstance = {
        ...building,
        constructionProgress: ratio,
      }
      nextSites[site.id] = updatedSite
      nextBuildings[building.id] = updatedBuilding

      events.push({
        type: 'CONSTRUCTION_PROGRESS_CHANGED',
        siteId: site.id,
        buildingId: building.id,
        completedWork: nextCompleted,
        requiredWork: site.requiredWork,
        progress: ratio,
      })
    }
  }

  const postConstructionState: VillageState = {
    ...state,
    clock: nextClock,
    buildings: nextBuildings,
    constructionSites: nextSites,
    housingCapacity: nextHousing,
    storageCapacity: nextStorage,
  }

  const movementStep = stepVillagerMovement(
    postConstructionState,
    catalogs,
    navigationConfig,
    traitCatalog,
    explicitAccessOffsets,
    pathCache,
  )
  if (movementStep.events.length > 0) {
    events.push(...movementStep.events)
  }

  return { state: movementStep.state, events }
}

// Fixed-timestep simulation driver: gameSpeed is applied ONCE here (never inside stepVillageTick).
export function advanceSimulationTime(
  state: VillageState,
  deltaMs: number,
  accumulatorMs: number,
  gameConfig: GameConfig,
  catalogs: BuildingCatalogs,
  constructionConfig: ConstructionConfig = FALLBACK_CONSTRUCTION_CONFIG,
  navigationConfig: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  explicitAccessOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
  pathCache?: PathCache,
): {
  state: VillageState
  accumulatorMs: number
  ticksExecuted: number
  events: GameEvent[]
} {
  if (
    state.paused ||
    state.gameSpeed === 0 ||
    !Number.isFinite(deltaMs) ||
    deltaMs <= 0
  ) {
    return {
      state,
      accumulatorMs: state.paused || state.gameSpeed === 0 ? 0 : accumulatorMs,
      ticksExecuted: 0,
      events: [],
    }
  }

  const maxDelta =
    gameConfig.tickDurationMs * constructionConfig.maxCatchUpTicksPerFrame
  const scaledDelta = Math.min(deltaMs * state.gameSpeed, maxDelta)
  let acc = accumulatorMs + scaledDelta
  let current = state
  let ticksExecuted = 0
  const events: GameEvent[] = []

  while (
    acc >= gameConfig.tickDurationMs &&
    ticksExecuted < constructionConfig.maxCatchUpTicksPerFrame
  ) {
    acc -= gameConfig.tickDurationMs
    const step = stepVillageTick(
      current,
      gameConfig,
      catalogs,
      constructionConfig,
      temporaryWorkforceAdapter,
      navigationConfig,
      traitCatalog,
      explicitAccessOffsets,
      pathCache,
    )
    current = step.state
    events.push(...step.events)
    ticksExecuted++
  }

  if (acc >= gameConfig.tickDurationMs) {
    acc = 0
  }

  return { state: current, accumulatorMs: acc, ticksExecuted, events }
}
