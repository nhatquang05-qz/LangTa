import type {
  AnimalDefinition,
  AnimalEnclosureInstance,
  BuildingInstanceId,
  GameEvent,
  PondInstance,
  ResourceDefinition,
  TerrainDefinition,
  TerrainType,
  TerraformAction,
  TerraformOrder,
  TilePosition,
  VillageState,
  WorkContribution,
} from '@langta/shared'
import { tileKey } from '../buildings/footprint.ts'
import {
  addResourceToInventory,
  createInventory,
} from '../inventory/operations.ts'
import {
  deductVillageResources,
  findStorageForResource,
} from '../inventory/queries.ts'
import { createTransportRequest } from '../logistics/system.ts'
import { updateNavigationRegion } from '../navigation/grid.ts'
import { tileAt } from '../world/queries.ts'
import { isLandUnlocked } from '../world/expansion.ts'

// === TERRAFORMING ===
export function requestTerraform(
  state: VillageState,
  action: TerraformAction,
  tile: TilePosition,
) {
  return requestTerraformInternal(state, action, tile)
}

export function convertTerrainArea(
  state: VillageState,
  action: 'build_dirt_road' | 'level_ground',
  from: TilePosition,
  to: TilePosition,
): VillageState {
  if (![from.x, from.y, to.x, to.y].every(Number.isInteger)) return state
  const minX = Math.max(0, Math.min(from.x, to.x)),
    minY = Math.max(0, Math.min(from.y, to.y))
  const maxX = Math.min(state.world.width - 1, Math.max(from.x, to.x)),
    maxY = Math.min(state.world.height - 1, Math.max(from.y, to.y))
  if ((maxX - minX + 1) * (maxY - minY + 1) > 1024) return state
  const buffers = {
    tiles: state.world.tiles.slice(),
    cells: state.navigation.cells.slice(),
  }
  let current = state
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const result = requestTerraformInternal(
        current,
        action,
        { x, y },
        buffers,
      )
      if (result.ok) current = result.state
    }
  return current
}

function requestTerraformInternal(
  state: VillageState,
  action: TerraformAction,
  tile: TilePosition,
  buffers?: {
    tiles: VillageState['world']['tiles']
    cells: VillageState['navigation']['cells']
  },
):
  | { ok: true; state: VillageState; order: TerraformOrder }
  | { ok: false; error: string } {
  const worldTile = tileAt(state.world, tile.x, tile.y)
  if (!worldTile) return { ok: false, error: 'Tile out of map bounds.' }
  if (!isLandUnlocked(state.world, tile.x, tile.y))
    return { ok: false, error: 'Vùng đất chưa mở khóa.' }
  const freeConversion =
    action === 'build_dirt_road' || action === 'level_ground'
  if (
    freeConversion &&
    (worldTile.waterBody ||
      ['shallow_water', 'deep_water', 'sand'].includes(worldTile.terrainId) ||
      worldTile.naturalObjectId)
  ) {
    return { ok: false, error: 'Chỉ đổi đất thường và đường trên ô trống.' }
  }

  // Cannot terraform under buildings, construction sites, or villagers.
  if (state.occupancy[tileKey(tile.x, tile.y)] || worldTile.buildingId) {
    return { ok: false, error: 'Cannot terraform tile occupied by building.' }
  }
  const hasVillager = Object.values(state.villagers).some(
    (v) => v.position.x === tile.x && v.position.y === tile.y,
  )
  if (hasVillager) {
    return { ok: false, error: 'Cannot terraform tile occupied by villager.' }
  }
  if (worldTile.depositId && action !== 'clear_object') {
    return { ok: false, error: 'Cannot overwrite resource deposit.' }
  }
  if (action === 'fill_pond' && worldTile.waterBody === 'river') {
    return { ok: false, error: 'Cannot fill main river channel.' }
  }

  const targetTerrain: TerrainType =
    action === 'dig_pond'
      ? 'shallow_water'
      : action === 'build_dirt_road'
        ? 'dirt'
        : 'grass'

  const id = 'tf_' + state.nextEconomySeq
  const order: TerraformOrder = {
    id,
    action,
    tile: { x: tile.x, y: tile.y },
    targetTerrain,
    requiredWork: action === 'dig_pond' ? 12 : 6,
    completedWork: 0,
    status: 'PENDING',
    createdAtTick: state.clock.tick,
  }

  if (freeConversion) {
    const index = tile.y * state.world.width + tile.x
    const tiles = buffers?.tiles ?? state.world.tiles.slice()
    tiles[index] = { ...worldTile, terrainId: targetTerrain }
    const cells = buffers?.cells ?? state.navigation.cells.slice()
    cells[index] = { ...cells[index], movementCost: 1 }
    return {
      ok: true,
      order: {
        ...order,
        completedWork: 0,
        requiredWork: 0,
        status: 'COMPLETED',
      },
      state: {
        ...state,
        world: { ...state.world, tiles },
        navigation: {
          ...state.navigation,
          cells,
          minMovementCost: Math.min(1, state.navigation.minMovementCost),
          revision: state.navigation.revision + 1,
        },
      },
    }
  }
  return {
    ok: true,
    order,
    state: {
      ...state,
      nextEconomySeq: state.nextEconomySeq + 1,
      terraformOrders: { ...state.terraformOrders, [id]: order },
    },
  }
}

export function stepTerraformingSystem(
  state: VillageState,
  terrainCatalog: readonly TerrainDefinition[],
): { state: VillageState; events: GameEvent[] } {
  let current = state
  const events: GameEvent[] = []

  for (const order of Object.values(current.terraformOrders)) {
    if (order.status !== 'PENDING' && order.status !== 'IN_PROGRESS') continue
    const nextWork = order.completedWork + 1
    if (nextWork < order.requiredWork) {
      current = {
        ...current,
        terraformOrders: {
          ...current.terraformOrders,
          [order.id]: {
            ...order,
            status: 'IN_PROGRESS',
            completedWork: nextWork,
          },
        },
      }
      continue
    }

    // Complete terraforming -> update WorldState tile & NavigationGrid revision.
    const idx = order.tile.y * current.world.width + order.tile.x
    const prevTile = current.world.tiles[idx]
    if (!prevTile) continue

    const nextTiles = current.world.tiles.slice()
    const nextObjects = { ...current.world.objects }
    const updatedTile = { ...prevTile, terrainId: order.targetTerrain }
    if (order.action === 'clear_object' && prevTile.naturalObjectId) {
      delete nextObjects[prevTile.naturalObjectId]
      delete updatedTile.naturalObjectId
    }
    if (order.action === 'dig_pond') updatedTile.waterBody = 'pond'
    if (order.action === 'fill_pond') delete updatedTile.waterBody
    nextTiles[idx] = updatedTile

    const nextWorld = {
      ...current.world,
      tiles: nextTiles,
      objects: nextObjects,
    }
    const nextNav = updateNavigationRegion(
      current.navigation,
      [order.tile],
      nextWorld,
      current.buildings,
      current.constructionSites,
      current.occupancy,
      terrainCatalog,
    )

    current = {
      ...current,
      world: nextWorld,
      navigation: nextNav,
      terraformOrders: {
        ...current.terraformOrders,
        [order.id]: {
          ...order,
          status: 'COMPLETED',
          completedWork: order.requiredWork,
        },
      },
    }
    events.push({
      type: 'TERRAFORM_COMPLETED',
      detail: `${order.action} (${order.tile.x},${order.tile.y})`,
      entityId: order.id,
      tick: current.clock.tick,
    })
  }

  return { state: current, events }
}

// === AQUACULTURE (PONDS) ===
export function ensurePondForBuilding(
  state: VillageState,
  buildingId: BuildingInstanceId,
): VillageState {
  if (Object.values(state.ponds).some((p) => p.buildingId === buildingId)) {
    return state
  }
  const b = state.buildings[buildingId]
  if (!b || b.status !== 'completed') return state
  const pondId = 'pond_' + state.nextEconomySeq
  const outInvId = 'inv_' + pondId
  const pond: PondInstance = {
    id: pondId,
    buildingId,
    fishSpeciesId: 'fish',
    stockCount: 0,
    maxStock: 20,
    waterLevel: 80,
    waterQuality: 90,
    feedStock: 0,
    growthProgress: 0,
    stage: 'EMPTY',
    outputInventoryId: outInvId,
    paused: false,
    desiredWorkers: 1,
    workProgress: 0,
    blockedReason: null,
  }
  return {
    ...state,
    nextEconomySeq: state.nextEconomySeq + 1,
    ponds: { ...state.ponds, [pondId]: pond },
    inventories: {
      ...state.inventories,
      [outInvId]: createInventory(outInvId, 'animal_enclosure', pondId, 60),
    },
  }
}

export function stockPondFish(
  state: VillageState,
  pondId: string,
  count: number,
  coinCostPerFish = 2,
  resourceCatalog?: readonly ResourceDefinition[],
): { ok: boolean; state: VillageState; error?: string } {
  const pond = state.ponds[pondId]
  if (!pond) return { ok: false, state, error: 'Pond not found.' }
  const qty = Math.floor(count)
  if (qty <= 0 || pond.stockCount + qty > pond.maxStock) {
    return { ok: false, state, error: 'Exceeds pond fish capacity.' }
  }
  const cost = qty * coinCostPerFish
  const ded =
    cost > 0
      ? deductVillageResources(
          state,
          [{ resourceId: 'coin', amount: cost }],
          resourceCatalog,
        )
      : { ok: true as const, state, events: [] }
  if (!ded.ok) return { ok: false, state, error: 'Insufficient coins.' }

  return {
    ok: true,
    state: {
      ...ded.state,
      ponds: {
        ...ded.state.ponds,
        [pondId]: {
          ...pond,
          stockCount: pond.stockCount + qty,
          stage: pond.stage === 'EMPTY' ? 'JUVENILE' : pond.stage,
        },
      },
    },
  }
}

export function stepAquacultureSystem(
  state: VillageState,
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

  for (const b of Object.values(current.buildings)) {
    if (b.status === 'completed' && b.definitionId === 'fish_pond') {
      current = ensurePondForBuilding(current, b.id)
    }
  }

  for (const pond of Object.values(current.ponds)) {
    const b = current.buildings[pond.buildingId]
    if (!b || b.status !== 'completed' || pond.paused || pond.stockCount <= 0) {
      continue
    }

    const workList = contributionsByBuilding?.get(b.id) ?? []
    const workDelta = workList.reduce((sum, c) => sum + c.amount, 0)

    // Refill feed ONLY when a real worker is at the pond bank WorkPoint.
    let feed = pond.feedStock
    let blockedReason: string | null = null
    if (feed < 2) {
      if (workDelta > 0) {
        const ded = deductVillageResources(
          current,
          [{ resourceId: 'rice_bran', amount: 1 }],
          resourceCatalog,
        )
        if (ded.ok) {
          current = ded.state
          feed += 10
          acceptedContributions.push(...workList)
        } else {
          blockedReason = 'Thiếu cám gạo cho cá.'
        }
      } else {
        blockedReason =
          (current.resources.rice_bran ?? 0) < 1
            ? 'Thiếu cám gạo cho cá.'
            : 'Chờ người cho cá ăn.'
      }
    }

    // Natural fish growth over simulation time.
    const fedFactor = feed > 0 ? 1.0 : 0.25
    const nextFeed = Math.max(0, feed - 0.02)
    const nextGrowth = Math.min(
      1,
      pond.growthProgress + (1 / 720) * fedFactor * (pond.waterQuality / 100),
    )

    if (nextGrowth >= 1) {
      // Harvesting requires a REAL worker at the pond bank WorkPoint!
      if (workDelta <= 0) {
        current = {
          ...current,
          ponds: {
            ...current.ponds,
            [pond.id]: {
              ...pond,
              feedStock: nextFeed,
              growthProgress: 1,
              stage: 'READY_TO_HARVEST',
              blockedReason: 'Chờ người thu hoạch cá tại bờ ao.',
            },
          },
        }
        continue
      }

      acceptedContributions.push(...workList)
      const harvestQty = Math.max(1, Math.floor(pond.stockCount * 0.5))
      let outInv = current.inventories[pond.outputInventoryId]
      if (outInv) {
        const added = addResourceToInventory(
          outInv,
          'fish',
          harvestQty,
          resourceCatalog,
        )
        if (added.ok) {
          outInv = added.value
          current = {
            ...current,
            inventories: { ...current.inventories, [outInv.id]: outInv },
          }
          const destStorage = findStorageForResource(
            current,
            'fish',
            1,
            resourceCatalog,
          )
          if (destStorage) {
            const destB = current.buildings[destStorage.ownerId]
            const tr = createTransportRequest(current, {
              resourceId: 'fish',
              quantity: harvestQty,
              source: {
                kind: 'building',
                inventoryId: outInv.id,
                buildingId: b.id,
                tile: { x: b.x, y: b.y },
              },
              destination: {
                kind: 'storage',
                inventoryId: destStorage.id,
                buildingId: destStorage.ownerId,
                tile: destB ? { x: destB.x, y: destB.y } : { x: b.x, y: b.y },
              },
              priority: 'NORMAL',
              purpose: `pond_harvest:${pond.id}:${current.clock.tick}`,
            })
            current = tr.state
            events.push(...tr.events)
          }
        }
      }
      current = {
        ...current,
        ponds: {
          ...current.ponds,
          [pond.id]: {
            ...pond,
            feedStock: nextFeed,
            growthProgress: 0.2,
            stage: 'GROWING',
            blockedReason: null,
          },
        },
      }
      events.push({
        type: 'POND_HARVESTED',
        detail: `Cá (+${harvestQty})`,
        entityId: pond.id,
        tick: current.clock.tick,
      })
    } else {
      current = {
        ...current,
        ponds: {
          ...current.ponds,
          [pond.id]: {
            ...pond,
            feedStock: nextFeed,
            growthProgress: nextGrowth,
            blockedReason,
            stage:
              nextGrowth >= 0.75
                ? 'MATURE'
                : nextGrowth >= 0.3
                  ? 'GROWING'
                  : 'JUVENILE',
          },
        },
      }
    }
  }

  return { state: current, acceptedContributions, events }
}

// === ANIMAL HUSBANDRY ===
const ENCLOSURE_SPECIES: Record<string, { speciesId: string; maxCap: number }> =
  {
    chicken_coop: { speciesId: 'chicken', maxCap: 12 },
    duck_pen: { speciesId: 'duck', maxCap: 12 },
    pig_pen: { speciesId: 'pig', maxCap: 6 },
    cattle_shed: { speciesId: 'buffalo', maxCap: 4 },
  }

export function ensureEnclosureForBuilding(
  state: VillageState,
  buildingId: BuildingInstanceId,
): VillageState {
  if (
    Object.values(state.enclosures).some((e) => e.buildingId === buildingId)
  ) {
    return state
  }
  const b = state.buildings[buildingId]
  if (!b || b.status !== 'completed') return state
  const cfg = ENCLOSURE_SPECIES[b.definitionId]
  if (!cfg) return state

  const encId = 'enc_' + state.nextEconomySeq
  const outInvId = 'inv_' + encId
  const enc: AnimalEnclosureInstance = {
    id: encId,
    buildingId,
    speciesId: cfg.speciesId,
    count: 0,
    maxCapacity: cfg.maxCap,
    feedStock: 0,
    waterStock: 0,
    cleanliness: 100,
    health: 100,
    growthProgress: 0,
    productionProgress: 0,
    breedingCooldownTicks: 0,
    outputInventoryId: outInvId,
    paused: false,
    desiredWorkers: 1,
    workProgress: 0,
    blockedReason: null,
  }
  return {
    ...state,
    nextEconomySeq: state.nextEconomySeq + 1,
    enclosures: { ...state.enclosures, [encId]: enc },
    inventories: {
      ...state.inventories,
      [outInvId]: createInventory(outInvId, 'animal_enclosure', encId, 60),
    },
  }
}

export function acquireAnimals(
  state: VillageState,
  enclosureId: string,
  count: number,
  coinCostPerAnimal = 5,
  resourceCatalog?: readonly ResourceDefinition[],
): { ok: boolean; state: VillageState; error?: string } {
  const enc = state.enclosures[enclosureId]
  if (!enc) return { ok: false, state, error: 'Enclosure not found.' }
  const qty = Math.floor(count)
  if (qty <= 0 || enc.count + qty > enc.maxCapacity) {
    return { ok: false, state, error: 'Exceeds enclosure capacity.' }
  }
  const cost = qty * coinCostPerAnimal
  const ded =
    cost > 0
      ? deductVillageResources(
          state,
          [{ resourceId: 'coin', amount: cost }],
          resourceCatalog,
        )
      : { ok: true as const, state, events: [] }
  if (!ded.ok) return { ok: false, state, error: 'Insufficient coins.' }

  return {
    ok: true,
    state: {
      ...ded.state,
      enclosures: {
        ...ded.state.enclosures,
        [enclosureId]: { ...enc, count: enc.count + qty },
      },
    },
  }
}

export function stepAnimalSystem(
  state: VillageState,
  animalCatalog: readonly AnimalDefinition[],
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

  for (const b of Object.values(current.buildings)) {
    if (b.status === 'completed' && ENCLOSURE_SPECIES[b.definitionId]) {
      current = ensureEnclosureForBuilding(current, b.id)
    }
  }

  for (const enc of Object.values(current.enclosures)) {
    const b = current.buildings[enc.buildingId]
    if (!b || b.status !== 'completed' || enc.paused || enc.count <= 0) continue
    const species = animalCatalog.find((a) => a.id === enc.speciesId)
    if (!species) continue

    const workList = contributionsByBuilding?.get(b.id) ?? []
    const workDelta = workList.reduce((sum, c) => sum + c.amount, 0)

    let feed = enc.feedStock
    let water = enc.waterStock
    let blockedReason: string | null = null
    let workerActed = false

    // Refill feed & water ONLY when a real worker is at the pen WorkPoint!
    if (feed < 2 && species.dailyFeed.length > 0) {
      if (workDelta > 0) {
        const f = species.dailyFeed[0]
        const ded = deductVillageResources(
          current,
          [{ resourceId: f.resourceId, amount: 1 }],
          resourceCatalog,
        )
        if (ded.ok) {
          current = ded.state
          feed += 10
          workerActed = true
        } else {
          blockedReason = 'Thiếu thức ăn chăn nuôi.'
        }
      } else {
        blockedReason = 'Chờ người cho vật nuôi ăn.'
      }
    }
    if (water < 2) {
      if (workDelta > 0) {
        const dedW = deductVillageResources(
          current,
          [{ resourceId: 'water', amount: 1 }],
          resourceCatalog,
        )
        if (dedW.ok) {
          current = dedW.state
          water += 10
          workerActed = true
        } else {
          blockedReason = 'Thiếu nước cho vật nuôi.'
        }
      } else if (!blockedReason) {
        blockedReason = 'Chờ người cấp nước cho chuồng.'
      }
    }

    const caredFactor = feed > 0 && water > 0 ? 1.0 : 0.2
    const nextFeed = Math.max(0, feed - 0.02 * enc.count)
    const nextWater = Math.max(0, water - 0.02 * enc.count)
    const nextProd = Math.min(
      1,
      enc.productionProgress + (1 / 360) * caredFactor,
    )

    let collected = false
    if (nextProd >= 1 && species.outputs.length > 0) {
      if (workDelta > 0) {
        workerActed = true
        collected = true
        const outItem = species.outputs[0]
        const qty = Math.max(1, outItem.amount * Math.ceil(enc.count / 2))
        let outInv = current.inventories[enc.outputInventoryId]
        if (outInv) {
          const added = addResourceToInventory(
            outInv,
            outItem.resourceId,
            qty,
            resourceCatalog,
          )
          if (added.ok) {
            outInv = added.value
            current = {
              ...current,
              inventories: { ...current.inventories, [outInv.id]: outInv },
            }
            const destStorage = findStorageForResource(
              current,
              outItem.resourceId,
              1,
              resourceCatalog,
            )
            if (destStorage) {
              const destB = current.buildings[destStorage.ownerId]
              const tr = createTransportRequest(current, {
                resourceId: outItem.resourceId,
                quantity: qty,
                source: {
                  kind: 'building',
                  inventoryId: outInv.id,
                  buildingId: b.id,
                  tile: { x: b.x, y: b.y },
                },
                destination: {
                  kind: 'storage',
                  inventoryId: destStorage.id,
                  buildingId: destStorage.ownerId,
                  tile: destB ? { x: destB.x, y: destB.y } : { x: b.x, y: b.y },
                },
                priority: 'NORMAL',
                purpose: `animal_output:${enc.id}:${current.clock.tick}`,
              })
              current = tr.state
              events.push(...tr.events)
            }
          }
        }
        events.push({
          type: 'ANIMAL_PRODUCT_COLLECTED',
          detail: `${species.name}: ${outItem.resourceId} (+${qty})`,
          entityId: enc.id,
          tick: current.clock.tick,
        })
      } else {
        blockedReason = 'Chờ người thu hoạch sản phẩm chuồng.'
      }
    }

    if (workerActed) {
      acceptedContributions.push(...workList)
    }

    // Natural breeding when >= 2 animals, well-fed, healthy, and below capacity.
    let nextCount = enc.count
    let nextBreedCd = Math.max(0, enc.breedingCooldownTicks - 1)
    if (
      nextBreedCd === 0 &&
      enc.count >= 2 &&
      enc.count < enc.maxCapacity &&
      feed > 0 &&
      water > 0 &&
      enc.health >= 70
    ) {
      nextCount = Math.min(enc.maxCapacity, enc.count + 1)
      nextBreedCd = 1440
    }

    current = {
      ...current,
      enclosures: {
        ...current.enclosures,
        [enc.id]: {
          ...enc,
          count: nextCount,
          feedStock: nextFeed,
          waterStock: nextWater,
          productionProgress: collected ? 0 : nextProd,
          breedingCooldownTicks: nextBreedCd,
          blockedReason,
        },
      },
    }
  }

  return { state: current, acceptedContributions, events }
}
