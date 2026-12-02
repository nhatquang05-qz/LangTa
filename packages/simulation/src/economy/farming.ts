import type {
  BuildingInstanceId,
  CropDefinition,
  CropGrowthState,
  FarmInstance,
  GameEvent,
  JobPriority,
  ResourceDefinition,
  VillageState,
} from '@langta/shared'
import {
  addResourceToInventory,
  createInventory,
} from '../inventory/operations.ts'
import {
  deductVillageResources,
  findStorageForResource,
} from '../inventory/queries.ts'
import { createTransportRequest } from '../logistics/system.ts'

export function farmInventoryId(farmId: string): string {
  return 'inv_farm_' + farmId
}

export function ensureFarmForBuilding(
  state: VillageState,
  buildingId: BuildingInstanceId,
  defaultCropId = 'paddy',
): VillageState {
  const existing = Object.values(state.farms).find(
    (f) => f.buildingId === buildingId,
  )
  if (existing) return state
  const building = state.buildings[buildingId]
  if (!building || building.status !== 'completed') return state

  const farmId = 'farm_' + state.nextEconomySeq
  const outInvId = farmInventoryId(farmId)
  const farm: FarmInstance = {
    id: farmId,
    buildingId,
    cropId:
      building.definitionId === 'vegetable_garden'
        ? 'vegetables'
        : building.definitionId === 'corn_field'
          ? 'corn'
          : defaultCropId,
    state: 'EMPTY',
    growthProgress: 0,
    growthStageIndex: 0,
    soilFertility: 85,
    soilMoisture: 75,
    cropHealth: 100,
    autoReplant: true,
    paused: false,
    priority: 'NORMAL',
    plantedAtTick: null,
    lastWateredTick: state.clock.tick,
    outputInventoryId: outInvId,
    totalHarvests: 0,
  }

  return {
    ...state,
    nextEconomySeq: state.nextEconomySeq + 1,
    farms: { ...state.farms, [farmId]: farm },
    inventories: {
      ...state.inventories,
      [outInvId]: createInventory(outInvId, 'farm', farmId, 100),
    },
  }
}

export function setFarmCrop(
  state: VillageState,
  farmId: string,
  cropId: string,
): VillageState {
  const farm = state.farms[farmId]
  if (!farm) return state
  return {
    ...state,
    farms: { ...state.farms, [farmId]: { ...farm, cropId } },
  }
}

export function setFarmAutoReplant(
  state: VillageState,
  farmId: string,
  autoReplant: boolean,
): VillageState {
  const farm = state.farms[farmId]
  if (!farm) return state
  return {
    ...state,
    farms: { ...state.farms, [farmId]: { ...farm, autoReplant } },
  }
}

export function setFarmPaused(
  state: VillageState,
  farmId: string,
  paused: boolean,
): VillageState {
  const farm = state.farms[farmId]
  if (!farm) return state
  return {
    ...state,
    farms: { ...state.farms, [farmId]: { ...farm, paused } },
  }
}

export function setFarmPriority(
  state: VillageState,
  farmId: string,
  priority: JobPriority,
): VillageState {
  const farm = state.farms[farmId]
  if (!farm) return state
  return {
    ...state,
    farms: { ...state.farms, [farmId]: { ...farm, priority } },
  }
}

export function fertilizeFarm(
  state: VillageState,
  farmId: string,
  resourceCatalog?: readonly ResourceDefinition[],
): { ok: boolean; state: VillageState } {
  const farm = state.farms[farmId]
  if (!farm) return { ok: false, state }
  const ded = deductVillageResources(
    state,
    [{ resourceId: 'fertilizer', amount: 1 }],
    resourceCatalog,
  )
  if (!ded.ok) return { ok: false, state }
  return {
    ok: true,
    state: {
      ...ded.state,
      farms: {
        ...ded.state.farms,
        [farmId]: {
          ...farm,
          soilFertility: Math.min(100, farm.soilFertility + 30),
        },
      },
    },
  }
}

function growthStateForProgress(progress: number): CropGrowthState {
  if (progress >= 1) return 'READY_TO_HARVEST'
  if (progress >= 0.75) return 'MATURE'
  if (progress >= 0.3) return 'GROWING'
  if (progress > 0) return 'GERMINATING'
  return 'PLANTED'
}

// 1 game day = 1440 ticks at 1x (1 tick = 1 game minute).
const TICKS_PER_GAME_DAY = 1440

export function stepFarmingSystem(
  state: VillageState,
  cropCatalog: readonly CropDefinition[],
  resourceCatalog: readonly ResourceDefinition[],
): { state: VillageState; events: GameEvent[] } {
  let current = state
  const events: GameEvent[] = []

  // Ensure every completed farm building has a FarmInstance.
  for (const b of Object.values(current.buildings)) {
    if (
      b.status === 'completed' &&
      (b.definitionId === 'rice_field' ||
        b.definitionId === 'vegetable_garden' ||
        b.definitionId === 'corn_field' ||
        b.definitionId === 'cane_field' ||
        b.definitionId === 'orchard')
    ) {
      current = ensureFarmForBuilding(current, b.id)
    }
  }

  for (const farm of Object.values(current.farms)) {
    const building = current.buildings[farm.buildingId]
    if (!building || building.status !== 'completed' || farm.paused) continue
    const cropDef = cropCatalog.find((c) => c.id === farm.cropId)
    if (!cropDef) continue

    // 1. EMPTY -> PREPARING_SOIL -> READY_TO_PLANT
    if (farm.state === 'EMPTY' || farm.state === 'HARVESTED') {
      if (farm.state === 'HARVESTED' && !farm.autoReplant) continue
      current = {
        ...current,
        farms: {
          ...current.farms,
          [farm.id]: { ...farm, state: 'READY_TO_PLANT', growthProgress: 0 },
        },
      }
      continue
    }

    // 2. READY_TO_PLANT / WAITING_SEEDS -> deduct seedCost & plant
    if (farm.state === 'READY_TO_PLANT' || farm.state === 'WAITING_SEEDS') {
      const seedDed =
        cropDef.seedCost.length > 0
          ? deductVillageResources(current, cropDef.seedCost, resourceCatalog)
          : { ok: true as const, state: current, events: [] }
      if (!seedDed.ok) {
        if (farm.state !== 'WAITING_SEEDS') {
          current = {
            ...current,
            farms: {
              ...current.farms,
              [farm.id]: { ...farm, state: 'WAITING_SEEDS' },
            },
          }
        }
        continue
      }
      current = {
        ...seedDed.state,
        farms: {
          ...seedDed.state.farms,
          [farm.id]: {
            ...farm,
            state: 'PLANTED',
            growthProgress: 0,
            growthStageIndex: 0,
            plantedAtTick: current.clock.tick,
          },
        },
      }
      events.push({
        type: 'CROP_PLANTED',
        detail: `${cropDef.name} (${building.x},${building.y})`,
        entityId: farm.id,
        tick: current.clock.tick,
      })
      continue
    }

    // 3. Growing stages: consume water periodically, advance growthProgress by simulation tick.
    if (
      farm.state === 'PLANTED' ||
      farm.state === 'GERMINATING' ||
      farm.state === 'GROWING' ||
      farm.state === 'MATURE' ||
      farm.state === 'WAITING_WATER'
    ) {
      let moisture = Math.max(0, farm.soilMoisture - 0.04 * cropDef.waterPerDay)
      if (moisture < 40) {
        // Attempt to irrigate using 1 water from village storage.
        const waterDed = deductVillageResources(
          current,
          [{ resourceId: 'water', amount: 1 }],
          resourceCatalog,
        )
        if (waterDed.ok) {
          current = waterDed.state
          moisture = Math.min(100, moisture + 55)
        }
      }

      const moistureFactor = moisture >= 25 ? 1.0 : moisture > 5 ? 0.4 : 0.1
      const fertilityFactor = 0.6 + (farm.soilFertility / 100) * 0.6
      const totalTicks = Math.max(10, cropDef.growthDays * TICKS_PER_GAME_DAY)
      const deltaProgress = (1 / totalTicks) * moistureFactor * fertilityFactor
      const nextProgress = Math.min(1, farm.growthProgress + deltaProgress)
      const stageCount = Math.max(1, cropDef.growthStages.length)
      const stageIdx = Math.min(
        stageCount - 1,
        Math.floor(nextProgress * stageCount),
      )
      const nextState: CropGrowthState =
        moisture <= 5 && nextProgress < 1
          ? 'WAITING_WATER'
          : growthStateForProgress(nextProgress)

      current = {
        ...current,
        farms: {
          ...current.farms,
          [farm.id]: {
            ...farm,
            soilMoisture: Math.round(moisture * 100) / 100,
            growthProgress: nextProgress,
            growthStageIndex: stageIdx,
            state: nextState,
          },
        },
      }
      continue
    }

    // 4. READY_TO_HARVEST -> deposit output into farm output inventory & create Logistics TransportRequest!
    if (farm.state === 'READY_TO_HARVEST') {
      let outInv = current.inventories[farm.outputInventoryId]
      if (!outInv) continue

      let harvestedAny = false
      for (const h of cropDef.harvest) {
        const added = addResourceToInventory(
          outInv,
          h.resourceId,
          h.amount,
          resourceCatalog,
        )
        if (added.ok) {
          outInv = added.value
          harvestedAny = true
          const destStorage = findStorageForResource(
            current,
            h.resourceId,
            1,
            resourceCatalog,
          )
          if (destStorage) {
            const destB = current.buildings[destStorage.ownerId]
            const tr = createTransportRequest(
              {
                ...current,
                inventories: { ...current.inventories, [outInv.id]: outInv },
              },
              {
                resourceId: h.resourceId,
                quantity: h.amount,
                source: {
                  kind: 'building',
                  inventoryId: outInv.id,
                  buildingId: building.id,
                  tile: { x: building.x, y: building.y },
                },
                destination: {
                  kind: 'storage',
                  inventoryId: destStorage.id,
                  buildingId: destStorage.ownerId,
                  tile: destB
                    ? { x: destB.x, y: destB.y }
                    : { x: building.x, y: building.y },
                },
                priority: farm.priority,
                purpose: `farm_harvest:${farm.id}:${farm.totalHarvests + 1}:${h.resourceId}`,
              },
            )
            current = tr.state
            events.push(...tr.events)
          }
        }
      }

      if (harvestedAny) {
        const nextFertility = Math.max(25, farm.soilFertility - 8)
        const nextFarmState: CropGrowthState =
          cropDef.regrowthDays !== null
            ? 'GROWING'
            : farm.autoReplant
              ? 'READY_TO_PLANT'
              : 'HARVESTED'
        current = {
          ...current,
          inventories: { ...current.inventories, [outInv.id]: outInv },
          farms: {
            ...current.farms,
            [farm.id]: {
              ...farm,
              state: nextFarmState,
              growthProgress: cropDef.regrowthDays !== null ? 0.35 : 0,
              soilFertility: nextFertility,
              totalHarvests: farm.totalHarvests + 1,
            },
          },
        }
        events.push({
          type: 'CROP_HARVESTED',
          detail: `${cropDef.name} (+${cropDef.harvest.map((h) => h.amount).join('/')})`,
          entityId: farm.id,
          tick: current.clock.tick,
        })
      }
    }
  }

  return { state: current, events }
}
