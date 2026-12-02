import type {
  BuildingInstanceId,
  GameEvent,
  JobPriority,
  ProductionBuildingState,
  ProductionMode,
  RecipeDefinition,
  ResourceDefinition,
  VillageState,
  WorkContribution,
} from '@langta/shared'
import {
  addResourceToInventory,
  createInventory,
  getInventoryRemainingCapacity,
} from '../inventory/operations.ts'
import {
  deductVillageResources,
  findStorageForResource,
} from '../inventory/queries.ts'
import { createTransportRequest } from '../logistics/system.ts'

export function ensureProductionForBuilding(
  state: VillageState,
  buildingId: BuildingInstanceId,
  recipes: readonly RecipeDefinition[],
): VillageState {
  if (
    Object.values(state.productions).some((p) => p.buildingId === buildingId)
  ) {
    return state
  }
  const b = state.buildings[buildingId]
  if (!b || b.status !== 'completed') return state
  const matching = recipes.filter((r) => r.buildingId === b.definitionId)
  if (matching.length === 0) return state

  const prodId = 'prod_' + state.nextEconomySeq
  const inInvId = 'inv_prod_in_' + prodId
  const outInvId = 'inv_prod_out_' + prodId
  const prod: ProductionBuildingState = {
    id: prodId,
    buildingId,
    selectedRecipeId: matching[0].id,
    order: null,
    status: 'WAITING_ORDER',
    batchProgress: 0,
    requiredWork: Math.max(1, matching[0].productionMinutes),
    completedWork: 0,
    inputsConsumedForBatch: false,
    inputInventoryId: inInvId,
    outputInventoryId: outInvId,
    priority: 'NORMAL',
    paused: false,
    blockedReason: null,
    totalBatchesCompleted: 0,
    desiredWorkers: Math.max(1, matching[0].workers),
  }

  return {
    ...state,
    nextEconomySeq: state.nextEconomySeq + 1,
    productions: { ...state.productions, [prodId]: prod },
    inventories: {
      ...state.inventories,
      [inInvId]: createInventory(inInvId, 'production', prodId, 80),
      [outInvId]: createInventory(outInvId, 'production', prodId, 80),
    },
  }
}

export function setProductionOrder(
  state: VillageState,
  buildingId: BuildingInstanceId,
  recipeId: string,
  mode: ProductionMode,
  targetQuantity: number,
  recipes: readonly RecipeDefinition[],
): { ok: boolean; state: VillageState; error?: string } {
  const recipe = recipes.find((r) => r.id === recipeId)
  if (!recipe) return { ok: false, state, error: 'Unknown recipe.' }

  let current = ensureProductionForBuilding(state, buildingId, recipes)
  const prod = Object.values(current.productions).find(
    (p) => p.buildingId === buildingId,
  )
  if (!prod) {
    return {
      ok: false,
      state,
      error: 'Building does not support production.',
    }
  }

  const orderId = 'pord_' + current.nextEconomySeq
  current = {
    ...current,
    nextEconomySeq: current.nextEconomySeq + 1,
    productions: {
      ...current.productions,
      [prod.id]: {
        ...prod,
        selectedRecipeId: recipe.id,
        requiredWork: Math.max(1, recipe.productionMinutes),
        completedWork: 0,
        batchProgress: 0,
        inputsConsumedForBatch: false,
        status: 'WAITING_WORKERS',
        blockedReason: 'Chờ nhân công tại xưởng.',
        desiredWorkers: prod.desiredWorkers ?? Math.max(1, recipe.workers),
        order: {
          id: orderId,
          recipeId: recipe.id,
          mode,
          targetQuantity: Math.max(1, Math.floor(targetQuantity)),
          completedQuantity: 0,
          active: true,
        },
      },
    },
  }
  return { ok: true, state: current }
}

export function setProductionPaused(
  state: VillageState,
  prodId: string,
  paused: boolean,
): VillageState {
  const prod = state.productions[prodId]
  if (!prod) return state
  return {
    ...state,
    productions: {
      ...state.productions,
      [prodId]: {
        ...prod,
        paused,
        status: paused
          ? 'PAUSED'
          : prod.order?.active
            ? 'WAITING_WORKERS'
            : 'WAITING_ORDER',
      },
    },
  }
}

export function setProductionPriority(
  state: VillageState,
  prodId: string,
  priority: JobPriority,
): VillageState {
  const prod = state.productions[prodId]
  if (!prod) return state
  return {
    ...state,
    productions: {
      ...state.productions,
      [prodId]: { ...prod, priority },
    },
  }
}

export function setProductionDesiredWorkers(
  state: VillageState,
  prodId: string,
  desiredWorkers: number,
): VillageState {
  const prod = state.productions[prodId]
  if (!prod) return state
  const clamped = Math.max(0, Math.min(4, Math.floor(desiredWorkers)))
  return {
    ...state,
    productions: {
      ...state.productions,
      [prodId]: { ...prod, desiredWorkers: clamped },
    },
  }
}

export function stepProductionSystem(
  state: VillageState,
  recipes: readonly RecipeDefinition[],
  resourceCatalog: readonly ResourceDefinition[],
  contributionsByBuilding?: Map<BuildingInstanceId, WorkContribution[]>,
): {
  state: VillageState
  acceptedContributions: WorkContribution[]
  events: GameEvent[]
} {
  let current = state
  const events: GameEvent[] = []
  const acceptedContributions: WorkContribution[] = []

  // Auto-create ProductionBuildingState for completed production buildings.
  for (const b of Object.values(current.buildings)) {
    if (b.status === 'completed') {
      current = ensureProductionForBuilding(current, b.id, recipes)
    }
  }

  for (const prod of Object.values(current.productions)) {
    const b = current.buildings[prod.buildingId]
    if (!b || b.status !== 'completed' || prod.paused || !prod.order?.active) {
      continue
    }
    const recipe = recipes.find((r) => r.id === prod.order?.recipeId)
    if (!recipe) continue

    // Check MAINTAIN_STOCK target before starting a new batch.
    if (!prod.inputsConsumedForBatch && prod.order.mode === 'MAINTAIN_STOCK') {
      const primaryOut = recipe.outputs[0]
      if (
        primaryOut &&
        (current.resources[primaryOut.resourceId] ?? 0) >=
          prod.order.targetQuantity
      ) {
        continue
      }
    }

    const outInv = current.inventories[prod.outputInventoryId]
    const totalOutUnits = recipe.outputs.reduce((s, o) => s + o.amount, 0)
    if (!outInv || getInventoryRemainingCapacity(outInv) < totalOutUnits) {
      current = {
        ...current,
        productions: {
          ...current.productions,
          [prod.id]: {
            ...prod,
            status: 'OUTPUT_FULL',
            blockedReason: 'Kho đầu ra xưởng đã đầy.',
          },
        },
      }
      continue
    }

    // Check REAL assigned workers who have arrived at this workshop's WorkPoint!
    const workList = contributionsByBuilding?.get(b.id) ?? []
    const workDelta = workList.reduce((sum, c) => sum + c.amount, 0)

    if (workDelta <= 0) {
      // Do NOT advance production or consume inputs when no worker is actually working at the workshop!
      const missingMaterials =
        !prod.inputsConsumedForBatch &&
        recipe.inputs.some(
          (inp) => (current.resources[inp.resourceId] ?? 0) < inp.amount,
        )
      current = {
        ...current,
        productions: {
          ...current.productions,
          [prod.id]: {
            ...prod,
            status: missingMaterials ? 'WAITING_MATERIALS' : 'WAITING_WORKERS',
            blockedReason: missingMaterials
              ? 'Chờ nguyên liệu sản xuất.'
              : 'Chờ nhân công tại xưởng.',
          },
        },
      }
      continue
    }

    // Consume recipe inputs atomically ONCE at batch start (only when worker is present!).
    let activeProd = prod
    if (!activeProd.inputsConsumedForBatch) {
      const ded = deductVillageResources(
        current,
        recipe.inputs,
        resourceCatalog,
      )
      if (!ded.ok) {
        current = {
          ...current,
          productions: {
            ...current.productions,
            [prod.id]: {
              ...prod,
              status: 'WAITING_MATERIALS',
              blockedReason: `Thiếu nguyên liệu: ${ded.error.detail ?? ''}`,
            },
          },
        }
        continue
      }
      current = ded.state
      activeProd = {
        ...prod,
        inputsConsumedForBatch: true,
        status: 'IN_PRODUCTION',
        blockedReason: null,
      }
    }

    acceptedContributions.push(...workList)
    const nextCompleted =
      Math.round((activeProd.completedWork + workDelta) * 1000) / 1000
    const requiredWork = Math.max(1, activeProd.requiredWork)

    if (nextCompleted < requiredWork) {
      current = {
        ...current,
        productions: {
          ...current.productions,
          [prod.id]: {
            ...activeProd,
            status: 'IN_PRODUCTION',
            completedWork: nextCompleted,
            batchProgress: Math.min(1, nextCompleted / requiredWork),
            blockedReason: null,
          },
        },
      }
      continue
    }

    // Batch complete -> create outputs into output inventory + create Logistics TransportRequests to storage!
    let nextOutInv = current.inventories[activeProd.outputInventoryId]
    for (const out of recipe.outputs) {
      const added = addResourceToInventory(
        nextOutInv,
        out.resourceId,
        out.amount,
        resourceCatalog,
      )
      if (added.ok) {
        nextOutInv = added.value
        const destStorage = findStorageForResource(
          current,
          out.resourceId,
          1,
          resourceCatalog,
        )
        if (destStorage) {
          const destB = current.buildings[destStorage.ownerId]
          const tr = createTransportRequest(
            {
              ...current,
              inventories: {
                ...current.inventories,
                [nextOutInv.id]: nextOutInv,
              },
            },
            {
              resourceId: out.resourceId,
              quantity: out.amount,
              source: {
                kind: 'building',
                inventoryId: nextOutInv.id,
                buildingId: b.id,
                tile: { x: b.x, y: b.y },
              },
              destination: {
                kind: 'storage',
                inventoryId: destStorage.id,
                buildingId: destStorage.ownerId,
                tile: destB ? { x: destB.x, y: destB.y } : { x: b.x, y: b.y },
              },
              priority: activeProd.priority,
              purpose: `prod_out:${activeProd.id}:${activeProd.totalBatchesCompleted + 1}:${out.resourceId}`,
            },
          )
          current = tr.state
          events.push(...tr.events)
        }
      }
    }

    const nextOrderCompleted = activeProd.order!.completedQuantity + 1
    const orderDone =
      activeProd.order!.mode === 'ONCE' ||
      (activeProd.order!.mode === 'FIXED_QUANTITY' &&
        nextOrderCompleted >= activeProd.order!.targetQuantity)

    current = {
      ...current,
      inventories: { ...current.inventories, [nextOutInv.id]: nextOutInv },
      productions: {
        ...current.productions,
        [prod.id]: {
          ...activeProd,
          completedWork: 0,
          batchProgress: 0,
          inputsConsumedForBatch: false,
          totalBatchesCompleted: activeProd.totalBatchesCompleted + 1,
          status: orderDone ? 'COMPLETED' : 'WAITING_WORKERS',
          blockedReason: null,
          order: {
            ...activeProd.order!,
            completedQuantity: nextOrderCompleted,
            active: !orderDone,
          },
        },
      },
    }
    events.push({
      type: 'PRODUCTION_BATCH_COMPLETED',
      detail: `${recipe.name} (#${activeProd.totalBatchesCompleted + 1})`,
      entityId: activeProd.id,
      tick: current.clock.tick,
    })
  }

  return { state: current, acceptedContributions, events }
}
