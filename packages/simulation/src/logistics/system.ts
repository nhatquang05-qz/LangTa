import type {
  GameEvent,
  JobPriority,
  LogisticsSummary,
  NavigationConfig,
  ResourceDefinition,
  SkillProgressionConfig,
  TilePosition,
  TransportEndpoint,
  TransportRequest,
  TransportRequestId,
  VillagerTraitDefinition,
  VillageState,
} from '@langta/shared'
import type { BuildingCatalogs } from '../buildings/validation.ts'
import type { GatheringOutputHandler } from '../inventory/gathering.ts'
import {
  addResourceToInventory,
  consumeInventoryReservation,
  createInventory,
  getInventoryAvailableQuantity,
  getInventoryRemainingCapacity,
  getInventoryTotalQuantity,
  getInventoryUsedCapacity,
  releaseInventoryReservation,
  removeResourceFromInventory,
  reserveResourceInInventory,
} from '../inventory/operations.ts'
import {
  computeGlobalResourceBalances,
  findStorageForResource,
  getStorageInventories,
  siteInventoryId,
  villagerInventoryId,
} from '../inventory/queries.ts'
import { JOB_PRIORITY_RANK } from '../jobs/stateMachine.ts'
import type { PathCache } from '../navigation/astar.ts'
import {
  cancelMovement,
  requestMoveToBuilding,
  requestMoveToTile,
} from '../navigation/commands.ts'
import { FALLBACK_NAVIGATION_CONFIG } from '../navigation/grid.ts'
import {
  addSkillExperienceToRecord,
  DEFAULT_SKILL_PROGRESSION,
} from '../villagers/rules.ts'

export function createResourceDrop(
  state: VillageState,
  tile: TilePosition,
  resourceId: string,
  quantity: number,
  resourceCatalog?: readonly ResourceDefinition[],
): { state: VillageState; dropId: string; inventoryId: string } {
  // Reuse existing drop on same tile if present and has capacity.
  for (const drop of Object.values(state.resourceDrops)) {
    if (drop.x === tile.x && drop.y === tile.y) {
      const inv = state.inventories[drop.inventoryId]
      if (inv) {
        const added = addResourceToInventory(
          inv,
          resourceId,
          quantity,
          resourceCatalog,
        )
        if (added.ok) {
          return {
            state: {
              ...state,
              inventories: { ...state.inventories, [inv.id]: added.value },
            },
            dropId: drop.id,
            inventoryId: inv.id,
          }
        }
      }
    }
  }

  const dropId = 'drop_' + state.nextResourceDropSeq
  const invId = 'inv_' + dropId
  const baseInv = createInventory(
    invId,
    'resource_drop',
    dropId,
    Math.max(50, quantity),
  )
  const added = addResourceToInventory(
    baseInv,
    resourceId,
    quantity,
    resourceCatalog,
  )
  const inv = added.ok ? added.value : baseInv
  return {
    dropId,
    inventoryId: invId,
    state: {
      ...state,
      nextResourceDropSeq: state.nextResourceDropSeq + 1,
      resourceDrops: {
        ...state.resourceDrops,
        [dropId]: {
          id: dropId,
          x: tile.x,
          y: tile.y,
          inventoryId: invId,
          createdAtTick: state.clock.tick,
        },
      },
      inventories: { ...state.inventories, [invId]: inv },
    },
  }
}

export function createTransportRequest(
  state: VillageState,
  params: {
    resourceId: string
    quantity: number
    source: TransportEndpoint
    destination: TransportEndpoint
    priority?: JobPriority
    purpose: string
  },
): {
  state: VillageState
  request: TransportRequest | null
  events: GameEvent[]
} {
  const qty = Math.floor(params.quantity)
  if (!Number.isFinite(qty) || qty <= 0) {
    return { state, request: null, events: [] }
  }

  // Prevent duplicate open transport requests for the exact same source/destination/resource/purpose.
  for (const existing of Object.values(state.transportRequests)) {
    if (
      existing.status !== 'COMPLETED' &&
      existing.status !== 'CANCELLED' &&
      existing.status !== 'FAILED' &&
      existing.resourceId === params.resourceId &&
      existing.source.inventoryId === params.source.inventoryId &&
      existing.destination.inventoryId === params.destination.inventoryId &&
      existing.purpose === params.purpose
    ) {
      return { state, request: existing, events: [] }
    }
  }

  const id = 'tr_' + state.nextTransportSeq
  const request: TransportRequest = {
    id,
    resourceId: params.resourceId,
    quantity: qty,
    pickedUpQuantity: 0,
    deliveredQuantity: 0,
    source: params.source,
    destination: params.destination,
    priority: params.priority ?? 'NORMAL',
    status: 'PENDING',
    assignedVillagerId: null,
    sourceReservationId: null,
    movementCommandId: null,
    purpose: params.purpose,
    createdAtTick: state.clock.tick,
    updatedAtTick: state.clock.tick,
    failureReason: null,
  }

  return {
    request,
    state: {
      ...state,
      nextTransportSeq: state.nextTransportSeq + 1,
      transportRequests: { ...state.transportRequests, [id]: request },
    },
    events: [
      {
        type: 'TRANSPORT_REQUEST_CREATED',
        requestId: id,
        resourceId: params.resourceId,
        quantity: qty,
      },
    ],
  }
}

// Phase 4.2 physical gathering output handler: creates a ResourceDrop + TransportRequest to storage
// so resources NEVER teleport into warehouses!
export const gatheringToLogisticsHandler: GatheringOutputHandler = (
  state,
  _villagerId,
  resourceId,
  quantity,
  tile,
  resourceCatalog,
) => {
  const destStorage = findStorageForResource(
    state,
    resourceId,
    1,
    resourceCatalog,
  )
  if (!destStorage) {
    return {
      ok: false,
      accepted: 0,
      state,
      events: [{ type: 'STORAGE_FULL_WARNING', resourceId, quantity }],
    }
  }

  const drop = createResourceDrop(
    state,
    tile,
    resourceId,
    quantity,
    resourceCatalog,
  )
  const destBuilding = drop.state.buildings[destStorage.ownerId]
  const tr = createTransportRequest(drop.state, {
    resourceId,
    quantity,
    source: {
      kind: 'resource_drop',
      inventoryId: drop.inventoryId,
      dropId: drop.dropId,
      tile,
    },
    destination: {
      kind: 'storage',
      inventoryId: destStorage.id,
      buildingId: destStorage.ownerId,
      tile: destBuilding ? { x: destBuilding.x, y: destBuilding.y } : tile,
    },
    priority: 'NORMAL',
    purpose: 'gather_to_storage:' + drop.dropId,
  })

  return {
    ok: true,
    accepted: quantity,
    state: tr.state,
    events: tr.events,
  }
}

// Creates transport requests from storage buildings to construction sites awaiting physical delivery.
export function syncConstructionLogistics(
  state: VillageState,
  resourceCatalog?: readonly ResourceDefinition[],
): { state: VillageState; events: GameEvent[] } {
  let current = state
  const events: GameEvent[] = []

  for (const site of Object.values(current.constructionSites)) {
    if (
      site.status === 'COMPLETED' ||
      site.status === 'CANCELLED' ||
      site.status === 'DEMOLISHED' ||
      site.paused
    ) {
      continue
    }
    const building = current.buildings[site.buildingId]
    if (!building) continue

    const sInvId = siteInventoryId(site.id)
    if (!current.inventories[sInvId]) {
      const totalReq = site.materials.reduce((sum, m) => sum + m.required, 0)
      current = {
        ...current,
        inventories: {
          ...current.inventories,
          [sInvId]: createInventory(
            sInvId,
            'construction_site',
            site.id,
            Math.max(10, totalReq),
          ),
        },
      }
    }

    for (const mat of site.materials) {
      const stillNeeded = mat.required - mat.delivered
      if (stillNeeded <= 0) continue

      // Subtract already open transport requests heading to this site for this resource.
      let pendingQty = 0
      for (const tr of Object.values(current.transportRequests)) {
        if (
          tr.status !== 'COMPLETED' &&
          tr.status !== 'CANCELLED' &&
          tr.status !== 'FAILED' &&
          tr.destination.inventoryId === sInvId &&
          tr.resourceId === mat.resourceId
        ) {
          pendingQty += Math.max(0, tr.quantity - tr.deliveredQuantity)
        }
      }
      const demand = stillNeeded - pendingQty
      if (demand <= 0) continue

      const storages = getStorageInventories(current)
      let rem = demand
      for (const st of storages) {
        if (rem <= 0) break
        const avail = getInventoryAvailableQuantity(st, mat.resourceId)
        if (avail <= 0) continue
        const take = Math.min(rem, avail)
        const srcB = current.buildings[st.ownerId]
        const res = createTransportRequest(current, {
          resourceId: mat.resourceId,
          quantity: take,
          source: {
            kind: 'storage',
            inventoryId: st.id,
            buildingId: st.ownerId,
            tile: srcB
              ? { x: srcB.x, y: srcB.y }
              : { x: building.x, y: building.y },
          },
          destination: {
            kind: 'construction_site',
            inventoryId: sInvId,
            buildingId: building.id,
            siteId: site.id,
            tile: { x: building.x, y: building.y },
          },
          priority: site.priority,
          purpose: 'construction:' + site.id + ':' + mat.resourceId,
        })
        current = res.state
        events.push(...res.events)
        rem -= take
      }
    }
  }

  // Keep unused parameter quiet if needed
  void resourceCatalog
  return { state: current, events }
}

function recoverVillagerCargo(
  state: VillageState,
  villagerId: string,
  resourceCatalog?: readonly ResourceDefinition[],
): VillageState {
  const v = state.villagers[villagerId]
  const invId = villagerInventoryId(villagerId)
  const cargoInv = state.inventories[invId]
  if (!v || !cargoInv || getInventoryUsedCapacity(cargoInv) <= 0) return state

  let current = state
  for (const [resId, qty] of Object.entries(cargoInv.items)) {
    if (qty <= 0) continue
    const rem = removeResourceFromInventory(
      current.inventories[invId],
      resId,
      qty,
    )
    if (!rem.ok) continue
    current = {
      ...current,
      inventories: { ...current.inventories, [invId]: rem.value },
    }
    // Drop cargo at villager's current tile so zero resources are ever lost!
    const dropped = createResourceDrop(
      current,
      v.position,
      resId,
      qty,
      resourceCatalog,
    )
    current = dropped.state
  }
  return {
    ...current,
    resources: computeGlobalResourceBalances(
      current.inventories,
      current.ledger,
      current.buildings,
    ),
  }
}

export function cancelTransportRequest(
  state: VillageState,
  requestId: TransportRequestId,
  reason = 'Cancelled',
  resourceCatalog?: readonly ResourceDefinition[],
): { state: VillageState; events: GameEvent[] } {
  const tr = state.transportRequests[requestId]
  if (!tr || tr.status === 'COMPLETED' || tr.status === 'CANCELLED') {
    return { state, events: [] }
  }

  let current = state
  const events: GameEvent[] = []

  // Release source reservation if active.
  if (tr.sourceReservationId) {
    const srcInv = current.inventories[tr.source.inventoryId]
    if (srcInv) {
      const rel = releaseInventoryReservation(srcInv, tr.sourceReservationId)
      if (rel.ok) {
        current = {
          ...current,
          inventories: { ...current.inventories, [srcInv.id]: rel.value },
        }
      }
    }
  }

  // Safely recover any cargo held by the assigned villager and release villager.
  if (tr.assignedVillagerId) {
    const v = current.villagers[tr.assignedVillagerId]
    if (v) {
      if (
        tr.movementCommandId &&
        v.movement.commandId === tr.movementCommandId
      ) {
        const cm = cancelMovement(current, v.id, reason)
        current = cm.state
        events.push(...cm.events)
      }
      current = recoverVillagerCargo(current, v.id, resourceCatalog)
      const latestV = current.villagers[v.id]
      current = {
        ...current,
        villagers: {
          ...current.villagers,
          [v.id]: {
            ...latestV,
            state:
              latestV.state === 'TRANSPORTING' || latestV.state === 'MOVING'
                ? 'IDLE'
                : latestV.state,
          },
        },
      }
    }
  }

  current = {
    ...current,
    transportRequests: {
      ...current.transportRequests,
      [requestId]: {
        ...tr,
        status: 'CANCELLED',
        assignedVillagerId: null,
        sourceReservationId: null,
        movementCommandId: null,
        failureReason: reason,
        updatedAtTick: current.clock.tick,
      },
    },
    resources: computeGlobalResourceBalances(
      current.inventories,
      current.ledger,
      current.buildings,
    ),
  }

  events.push({ type: 'TRANSPORT_CANCELLED', requestId, reason })
  return { state: current, events }
}

function sendVillagerToEndpoint(
  state: VillageState,
  villagerId: string,
  endpoint: TransportEndpoint,
  catalogs: Pick<BuildingCatalogs, 'buildings'>,
  priority: JobPriority,
  navConfig: NavigationConfig,
  traitCatalog: readonly VillagerTraitDefinition[],
  explicitOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
  cache?: PathCache,
) {
  const prio = priority === 'DISABLED' ? 'NORMAL' : priority
  if (endpoint.buildingId && state.buildings[endpoint.buildingId]) {
    return requestMoveToBuilding(
      state,
      villagerId,
      endpoint.buildingId,
      catalogs,
      prio,
      navConfig,
      traitCatalog,
      explicitOffsets,
      cache,
    )
  }
  return requestMoveToTile(
    state,
    villagerId,
    endpoint.tile,
    catalogs,
    prio,
    navConfig,
    traitCatalog,
    cache,
  )
}

export function stepLogisticsSystem(
  state: VillageState,
  catalogs: Pick<BuildingCatalogs, 'buildings' | 'resources'>,
  navConfig: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
  traitCatalog: readonly VillagerTraitDefinition[] = [],
  skillConfig: SkillProgressionConfig = DEFAULT_SKILL_PROGRESSION,
  explicitOffsets?: Readonly<Record<string, readonly TilePosition[]>>,
  cache?: PathCache,
): { state: VillageState; events: GameEvent[] } {
  let current = state
  const events: GameEvent[] = []

  // 1. Assign idle villagers to PENDING transport requests (prefer porter & logistics skill).
  const pending = Object.values(current.transportRequests)
    .filter((tr) => tr.status === 'PENDING')
    .sort(
      (a, b) =>
        JOB_PRIORITY_RANK[b.priority] - JOB_PRIORITY_RANK[a.priority] ||
        a.createdAtTick - b.createdAtTick ||
        a.id.localeCompare(b.id),
    )

  const busyTransporters = new Set<string>()
  for (const tr of Object.values(current.transportRequests)) {
    if (
      tr.assignedVillagerId &&
      tr.status !== 'COMPLETED' &&
      tr.status !== 'CANCELLED' &&
      tr.status !== 'FAILED'
    ) {
      busyTransporters.add(tr.assignedVillagerId)
    }
  }

  for (const tr of pending) {
    const srcInv = current.inventories[tr.source.inventoryId]
    const destInv = current.inventories[tr.destination.inventoryId]
    if (!srcInv || !destInv) {
      const c = cancelTransportRequest(
        current,
        tr.id,
        'Source or destination inventory removed',
        catalogs.resources,
      )
      current = c.state
      events.push(...c.events)
      continue
    }

    const remainingToDeliver = tr.quantity - tr.deliveredQuantity
    const srcAvail = getInventoryAvailableQuantity(srcInv, tr.resourceId)
    if (remainingToDeliver <= 0 || srcAvail <= 0) {
      if (remainingToDeliver <= 0) {
        current = {
          ...current,
          transportRequests: {
            ...current.transportRequests,
            [tr.id]: {
              ...tr,
              status: 'COMPLETED',
              updatedAtTick: current.clock.tick,
            },
          },
        }
      }
      continue
    }

    // Find best idle villager not busy with another job or transport.
    const candidates = Object.values(current.villagers)
      .filter(
        (v) =>
          v.lifeStage === 'adult' &&
          v.state === 'IDLE' &&
          !v.currentTaskId &&
          !busyTransporters.has(v.id) &&
          v.workPreference.automaticAssignment &&
          v.workPreference.categoryPriorities.logistics !== 'DISABLED',
      )
      .sort((a, b) => {
        const aPorter = a.occupationId === 'porter' ? 1 : 0
        const bPorter = b.occupationId === 'porter' ? 1 : 0
        if (bPorter !== aPorter) return bPorter - aPorter
        const aSkill = a.skills.logistics?.level ?? 0
        const bSkill = b.skills.logistics?.level ?? 0
        if (bSkill !== aSkill) return bSkill - aSkill
        const da =
          Math.abs(a.position.x - tr.source.tile.x) +
          Math.abs(a.position.y - tr.source.tile.y)
        const db =
          Math.abs(b.position.x - tr.source.tile.x) +
          Math.abs(b.position.y - tr.source.tile.y)
        return da - db || a.id.localeCompare(b.id)
      })

    if (candidates.length === 0) break

    for (const cand of candidates) {
      const vInvId = villagerInventoryId(cand.id)
      const vInv =
        current.inventories[vInvId] ??
        createInventory(vInvId, 'villager', cand.id, 10)
      const tripQty = Math.min(
        remainingToDeliver,
        srcAvail,
        getInventoryRemainingCapacity(vInv),
        getInventoryRemainingCapacity(destInv),
      )
      if (tripQty <= 0) continue

      const resId = 'ires_' + current.nextInventoryReservationSeq
      const reserved = reserveResourceInInventory(
        srcInv,
        resId,
        tr.resourceId,
        tripQty,
        cand.id,
        'transport:' + tr.id,
        current.clock.tick,
        300,
      )
      if (!reserved.ok) continue

      const moveRes = sendVillagerToEndpoint(
        {
          ...current,
          inventories: {
            ...current.inventories,
            [srcInv.id]: reserved.value.inventory,
            [vInvId]: vInv,
          },
          nextInventoryReservationSeq: current.nextInventoryReservationSeq + 1,
        },
        cand.id,
        tr.source,
        catalogs,
        tr.priority,
        navConfig,
        traitCatalog,
        explicitOffsets,
        cache,
      )
      if (!moveRes.result.ok) continue

      current = moveRes.state
      events.push(...moveRes.events)
      busyTransporters.add(cand.id)
      current = {
        ...current,
        transportRequests: {
          ...current.transportRequests,
          [tr.id]: {
            ...tr,
            status: 'MOVING_TO_SOURCE',
            assignedVillagerId: cand.id,
            sourceReservationId: resId,
            movementCommandId: moveRes.result.commandId,
            updatedAtTick: current.clock.tick,
          },
        },
        resources: computeGlobalResourceBalances(
          current.inventories,
          current.ledger,
          current.buildings,
        ),
      }
      break
    }
  }

  // 2. Advance active MOVING_TO_SOURCE and MOVING_TO_DESTINATION transports.
  for (const tr of Object.values(current.transportRequests)) {
    if (
      tr.status !== 'MOVING_TO_SOURCE' &&
      tr.status !== 'MOVING_TO_DESTINATION'
    ) {
      continue
    }
    if (!tr.assignedVillagerId) continue
    const v = current.villagers[tr.assignedVillagerId]
    if (!v) continue

    const moveMatches =
      tr.movementCommandId !== null &&
      v.movement.commandId === tr.movementCommandId

    if (
      moveMatches &&
      (v.movement.status === 'FAILED' || v.movement.status === 'CANCELLED')
    ) {
      const c = cancelTransportRequest(
        current,
        tr.id,
        'Transport movement failed',
        catalogs.resources,
      )
      current = c.state
      events.push(...c.events)
      continue
    }

    if (!moveMatches || v.movement.status !== 'ARRIVED') continue

    const vInvId = villagerInventoryId(v.id)
    const vInv = current.inventories[vInvId]
    if (!vInv) continue

    if (tr.status === 'MOVING_TO_SOURCE') {
      const srcInv = current.inventories[tr.source.inventoryId]
      if (!srcInv || !tr.sourceReservationId) {
        const c = cancelTransportRequest(
          current,
          tr.id,
          'Source missing at pickup',
          catalogs.resources,
        )
        current = c.state
        events.push(...c.events)
        continue
      }
      const resObj = srcInv.reservations[tr.sourceReservationId]
      const pickupQty = resObj?.quantity ?? 0
      const consumed = consumeInventoryReservation(
        srcInv,
        tr.sourceReservationId,
      )
      if (!consumed.ok || pickupQty <= 0) {
        const c = cancelTransportRequest(
          current,
          tr.id,
          'Reservation unavailable at pickup',
          catalogs.resources,
        )
        current = c.state
        events.push(...c.events)
        continue
      }

      const addedCargo = addResourceToInventory(
        vInv,
        tr.resourceId,
        pickupQty,
        catalogs.resources,
      )
      if (!addedCargo.ok) {
        const c = cancelTransportRequest(
          current,
          tr.id,
          'Cargo capacity exceeded',
          catalogs.resources,
        )
        current = c.state
        events.push(...c.events)
        continue
      }

      // Clean up empty resource drop after pickup.
      let nextDrops = current.resourceDrops
      const nextInventories = {
        ...current.inventories,
        [srcInv.id]: consumed.value,
        [vInvId]: addedCargo.value,
      }
      if (
        tr.source.kind === 'resource_drop' &&
        tr.source.dropId &&
        getInventoryUsedCapacity(consumed.value) === 0
      ) {
        nextDrops = { ...current.resourceDrops }
        delete nextDrops[tr.source.dropId]
        delete nextInventories[srcInv.id]
      }

      const stateWithCargo: VillageState = {
        ...current,
        inventories: nextInventories,
        resourceDrops: nextDrops,
        villagers: {
          ...current.villagers,
          [v.id]: { ...v, state: 'TRANSPORTING' },
        },
        resources: computeGlobalResourceBalances(
          nextInventories,
          current.ledger,
          current.buildings,
        ),
      }

      events.push({
        type: 'TRANSPORT_PICKED_UP',
        requestId: tr.id,
        villagerId: v.id,
        resourceId: tr.resourceId,
        quantity: pickupQty,
      })

      // Route villager to destination.
      const toDest = sendVillagerToEndpoint(
        stateWithCargo,
        v.id,
        tr.destination,
        catalogs,
        tr.priority,
        navConfig,
        traitCatalog,
        explicitOffsets,
        cache,
      )
      if (!toDest.result.ok) {
        // Recover cargo safely into a resource drop so zero resources are lost!
        const c = cancelTransportRequest(
          stateWithCargo,
          tr.id,
          'Destination unreachable after pickup',
          catalogs.resources,
        )
        current = c.state
        events.push(...c.events)
        continue
      }

      current = {
        ...toDest.state,
        villagers: {
          ...toDest.state.villagers,
          [v.id]: { ...toDest.state.villagers[v.id], state: 'TRANSPORTING' },
        },
        transportRequests: {
          ...toDest.state.transportRequests,
          [tr.id]: {
            ...tr,
            status: 'MOVING_TO_DESTINATION',
            pickedUpQuantity: tr.pickedUpQuantity + pickupQty,
            sourceReservationId: null,
            movementCommandId: toDest.result.commandId,
            updatedAtTick: toDest.state.clock.tick,
          },
        },
      }
      events.push(...toDest.events)
    } else if (tr.status === 'MOVING_TO_DESTINATION') {
      const destInv = current.inventories[tr.destination.inventoryId]
      const carriedQty = getInventoryTotalQuantity(vInv, tr.resourceId)
      if (!destInv || carriedQty <= 0) {
        const c = cancelTransportRequest(
          current,
          tr.id,
          'Destination missing at delivery',
          catalogs.resources,
        )
        current = c.state
        events.push(...c.events)
        continue
      }

      const space = getInventoryRemainingCapacity(destInv)
      const deliverQty = Math.min(carriedQty, space)
      if (deliverQty <= 0) {
        const c = cancelTransportRequest(
          current,
          tr.id,
          'Destination full at delivery',
          catalogs.resources,
        )
        current = c.state
        events.push(...c.events)
        continue
      }

      const remCargo = removeResourceFromInventory(
        vInv,
        tr.resourceId,
        deliverQty,
      )
      const addDest = addResourceToInventory(
        destInv,
        tr.resourceId,
        deliverQty,
        catalogs.resources,
      )
      if (!remCargo.ok || !addDest.ok) continue

      const nextInventories = {
        ...current.inventories,
        [vInvId]: remCargo.value,
        [destInv.id]: addDest.value,
      }

      // If delivered to a construction site, update site.materials[i].delivered!
      let nextSites = current.constructionSites
      if (
        tr.destination.kind === 'construction_site' &&
        tr.destination.siteId &&
        current.constructionSites[tr.destination.siteId]
      ) {
        const site = current.constructionSites[tr.destination.siteId]
        const nextMats = site.materials.map((m) =>
          m.resourceId === tr.resourceId
            ? {
                ...m,
                delivered: Math.min(m.required, m.delivered + deliverQty),
              }
            : m,
        )
        const allDelivered = nextMats.every((m) => m.delivered >= m.required)
        nextSites = {
          ...current.constructionSites,
          [site.id]: {
            ...site,
            materials: nextMats,
            status:
              allDelivered && site.status === 'WAITING_MATERIALS'
                ? 'WAITING_WORKERS'
                : site.status,
          },
        }
      }

      // Grant logistics skill EXP.
      const sk = addSkillExperienceToRecord(
        v.skills.logistics,
        Math.max(2, Math.round(deliverQty * 0.5)),
        skillConfig,
      )
      const nextDeliveredTotal = tr.deliveredQuantity + deliverQty
      const isDone = nextDeliveredTotal >= tr.quantity

      current = {
        ...current,
        inventories: nextInventories,
        constructionSites: nextSites,
        villagers: {
          ...current.villagers,
          [v.id]: {
            ...v,
            state: 'IDLE',
            skills: { ...v.skills, logistics: sk.skill },
          },
        },
        transportRequests: {
          ...current.transportRequests,
          [tr.id]: {
            ...tr,
            deliveredQuantity: nextDeliveredTotal,
            status: isDone ? 'COMPLETED' : 'PENDING',
            assignedVillagerId: null,
            movementCommandId: null,
            updatedAtTick: current.clock.tick,
          },
        },
        resources: computeGlobalResourceBalances(
          nextInventories,
          current.ledger,
          current.buildings,
        ),
      }

      events.push({
        type: 'TRANSPORT_DELIVERED',
        requestId: tr.id,
        villagerId: v.id,
        resourceId: tr.resourceId,
        quantity: deliverQty,
      })
      if (isDone) {
        events.push({
          type: 'TRANSPORT_COMPLETED',
          requestId: tr.id,
          resourceId: tr.resourceId,
          totalDelivered: nextDeliveredTotal,
        })
      }
    }
  }

  return { state: current, events }
}

export function getLogisticsSummary(
  state: Pick<VillageState, 'transportRequests' | 'inventories'>,
): LogisticsSummary {
  let pending = 0
  let active = 0
  let completed = 0
  let blocked = 0
  const transporters = new Set<string>()
  for (const tr of Object.values(state.transportRequests)) {
    if (tr.status === 'PENDING') pending++
    else if (
      tr.status === 'MOVING_TO_SOURCE' ||
      tr.status === 'MOVING_TO_DESTINATION' ||
      tr.status === 'PICKING_UP' ||
      tr.status === 'DELIVERING' ||
      tr.status === 'ASSIGNED' ||
      tr.status === 'RESERVED'
    ) {
      active++
      if (tr.assignedVillagerId) transporters.add(tr.assignedVillagerId)
    } else if (tr.status === 'COMPLETED') completed++
    else if (tr.status === 'FAILED') blocked++
  }

  let totalCargoInTransit = 0
  for (const inv of Object.values(state.inventories)) {
    if (inv.ownerKind === 'villager') {
      totalCargoInTransit += getInventoryUsedCapacity(inv)
    }
  }

  return {
    pending,
    active,
    completed,
    blocked,
    totalCargoInTransit,
    assignedTransporters: transporters.size,
  }
}
