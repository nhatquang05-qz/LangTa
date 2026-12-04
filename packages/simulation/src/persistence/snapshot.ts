import {
  CURRENT_GAME_DATA_VERSION,
  CURRENT_SAVE_SCHEMA_VERSION,
  CURRENT_SIMULATION_VERSION,
  type GameCatalogs,
  type SaveSnapshot,
  type SaveType,
  type SaveValidationError,
  type SaveValidationResult,
  type VillageState,
} from '@langta/shared'
import { createInitialCultureState } from '../culture/system.ts'
import { computeGlobalResourceBalances } from '../inventory/queries.ts'
import { buildNavigationGrid } from '../navigation/grid.ts'
import { simplifyTerrain } from '../world/terrain.ts'
import { createInitialProgressionState } from '../progression/system.ts'
import {
  createInitialEnergyState,
  createInitialResearchState,
} from '../research/system.ts'
import {
  createInitialEnvironmentState,
  createInitialWeatherState,
} from '../weather/system.ts'

// Deterministic FNV-1a 32-bit hex checksum for snapshot integrity checking (not anti-cheat).
export function computeSnapshotChecksum(state: VillageState): string {
  const json = JSON.stringify(state)
  let h = 2166136261 >>> 0
  for (let i = 0; i < json.length; i++) {
    h ^= json.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

export function createSaveSnapshot(
  state: VillageState,
  options: {
    worldId: string
    worldName: string
    saveRevision: number
    saveType: SaveType
    createdAt?: string
  },
): SaveSnapshot {
  // Navigation cells are derived and rebuilt on load; avoid serializing a second full map.
  const clonedState: VillageState = JSON.parse(
    JSON.stringify({
      ...state,
      navigation: { ...state.navigation, cells: [] },
    }),
  )
  const checksum = computeSnapshotChecksum(clonedState)
  return {
    metadata: {
      worldId: options.worldId,
      worldName: options.worldName,
      regionId: clonedState.culture?.regionId ?? 'bac_bo',
      saveRevision: options.saveRevision,
      saveType: options.saveType,
      schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
      gameDataVersion: CURRENT_GAME_DATA_VERSION,
      simulationVersion: CURRENT_SIMULATION_VERSION,
      worldGenerationVersion: clonedState.world.version,
      createdAt: options.createdAt ?? new Date().toISOString(),
      gameTick: clonedState.clock.tick,
      gameDay: clonedState.calendar?.day ?? 1,
      villageLevel: clonedState.villageLevel,
      population: Object.keys(clonedState.villagers).length,
      checksum,
    },
    state: clonedState,
  }
}

// Safe migration pipeline: upgrades schema v1 (Phase 8.2) -> v2 (Phase 9.1/9.2 Culture + Weather)
export function migrateSaveSnapshot(
  raw: unknown,
):
  | { ok: true; snapshot: SaveSnapshot; migratedFrom?: number }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Snapshot phải là một JSON object hợp lệ.' }
  }
  // Guard against prototype pollution keys
  if (
    Object.prototype.hasOwnProperty.call(raw, '__proto__') ||
    Object.prototype.hasOwnProperty.call(raw, 'constructor')
  ) {
    return { ok: false, error: 'Phát hiện khóa không an toàn trong snapshot.' }
  }
  const obj = raw as Record<string, unknown>
  const meta = obj.metadata as Record<string, unknown> | undefined
  const st = obj.state as Record<string, unknown> | undefined
  if (!meta || !st || typeof meta !== 'object' || typeof st !== 'object') {
    return { ok: false, error: 'Thiếu metadata hoặc state trong snapshot.' }
  }
  const schemaVersion = Number(meta.schemaVersion)
  if (!Number.isInteger(schemaVersion) || schemaVersion < 1) {
    return { ok: false, error: 'Phiên bản schema không hợp lệ.' }
  }
  if (schemaVersion > CURRENT_SAVE_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Bản lưu cần phiên bản game mới hơn (schema v${schemaVersion} > v${CURRENT_SAVE_SCHEMA_VERSION}).`,
    }
  }

  // Deep clone without mutating caller input
  const cloned = JSON.parse(JSON.stringify(obj)) as SaveSnapshot
  const originalVersion = schemaVersion
  if (schemaVersion === 1) {
    // Migrate v1 -> v2: attach default progression, research, energy, culture, weather & environment
    const s = cloned.state as unknown as Record<string, unknown>
    const seed =
      typeof cloned.state.world?.seed === 'string'
        ? cloned.state.world.seed
        : 'migrated'
    if (!s.progression) {
      s.progression = createInitialProgressionState(
        cloned.state.villageLevel ?? 1,
        Object.keys(cloned.state.villagers ?? {}).length,
      )
    }
    if (!s.research) s.research = createInitialResearchState()
    if (!s.energy) s.energy = createInitialEnergyState()
    if (!s.culture) s.culture = createInitialCultureState('bac_bo')
    if (!s.weather) s.weather = createInitialWeatherState(seed)
    if (!s.environment) s.environment = createInitialEnvironmentState()
  }

  if (schemaVersion <= 2) {
    // Migrate v1/v2 -> v3: populate workplace workforce defaults without double-consuming inputs or duplicating jobs.
    for (const farm of Object.values(cloned.state.farms ?? {})) {
      if (farm.desiredWorkers === undefined) farm.desiredWorkers = 2
      if (farm.workProgress === undefined) farm.workProgress = 0
      if (farm.requiredTaskWork === undefined) farm.requiredTaskWork = 2
      if (farm.pendingFertilize === undefined) farm.pendingFertilize = false
      if (farm.blockedReason === undefined) farm.blockedReason = null
    }
    for (const pond of Object.values(cloned.state.ponds ?? {})) {
      if (pond.desiredWorkers === undefined) pond.desiredWorkers = 1
      if (pond.workProgress === undefined) pond.workProgress = 0
      if (pond.blockedReason === undefined) pond.blockedReason = null
    }
    for (const enc of Object.values(cloned.state.enclosures ?? {})) {
      if (enc.desiredWorkers === undefined) enc.desiredWorkers = 1
      if (enc.workProgress === undefined) enc.workProgress = 0
      if (enc.blockedReason === undefined) enc.blockedReason = null
    }
    for (const prod of Object.values(cloned.state.productions ?? {})) {
      if (prod.desiredWorkers === undefined) prod.desiredWorkers = 1
    }

    cloned.metadata.schemaVersion = CURRENT_SAVE_SCHEMA_VERSION
    cloned.metadata.regionId = cloned.state.culture?.regionId ?? 'bac_bo'
    cloned.metadata.checksum = computeSnapshotChecksum(cloned.state)
    return { ok: true, snapshot: cloned, migratedFrom: originalVersion }
  }

  return { ok: true, snapshot: cloned }
}

export function validateSaveSnapshot(
  snapshot: SaveSnapshot,
  verifyChecksum = true,
): SaveValidationResult {
  const errors: SaveValidationError[] = []
  const push = (code: string, path: string, message: string) =>
    errors.push({ code, path, message })

  if (!snapshot?.metadata || !snapshot?.state) {
    push('MISSING_ROOT', 'root', 'Thiếu metadata hoặc state.')
    return { ok: false, errors }
  }

  const { metadata, state } = snapshot
  if (verifyChecksum) {
    const actualChecksum = computeSnapshotChecksum(state)
    if (actualChecksum !== metadata.checksum) {
      push(
        'CHECKSUM_MISMATCH',
        'metadata.checksum',
        `Checksum không khớp (expected ${metadata.checksum}, got ${actualChecksum}).`,
      )
    }
  }

  if (
    !Number.isFinite(state.clock?.tick) ||
    state.clock.tick < 0 ||
    !Number.isFinite(state.villageLevel) ||
    state.villageLevel < 1 ||
    state.villageLevel > 50
  ) {
    push(
      'INVALID_BOUNDS',
      'state.clock',
      'Tick hoặc cấp làng ngoài phạm vi hợp lệ.',
    )
  }

  if (!state.world || !Array.isArray(state.world.tiles)) {
    push('INVALID_WORLD', 'state.world', 'Dữ liệu bản đồ không hợp lệ.')
  }

  // Validate resources: no negative, no NaN/Infinity
  for (const [resId, qty] of Object.entries(state.resources ?? {})) {
    if (!Number.isFinite(qty) || qty < 0) {
      push(
        'INVALID_RESOURCE',
        `state.resources.${resId}`,
        `Số lượng ${resId} không hợp lệ: ${qty}`,
      )
    }
  }

  // Validate inventories: non-negative items & bounded capacity
  for (const [invId, inv] of Object.entries(state.inventories ?? {})) {
    if (!Number.isFinite(inv.capacity) || inv.capacity < 0) {
      push(
        'INVALID_INVENTORY',
        `state.inventories.${invId}`,
        'Sức chứa kho không hợp lệ.',
      )
    }
    let used = 0
    for (const [resId, qty] of Object.entries(inv.items ?? {})) {
      if (!Number.isFinite(qty) || qty < 0) {
        push(
          'INVALID_INVENTORY_ITEM',
          `state.inventories.${invId}.${resId}`,
          'Số lượng vật phẩm âm hoặc NaN.',
        )
      }
      used += qty
    }
    if (used > inv.capacity + 1e-6) {
      push(
        'INVENTORY_OVERFLOW',
        `state.inventories.${invId}`,
        `Kho vượt sức chứa (${used}/${inv.capacity}).`,
      )
    }
  }

  // Validate villagers: valid positions within world bounds & valid home references
  for (const [vId, v] of Object.entries(state.villagers ?? {})) {
    if (v.id !== vId) {
      push(
        'DUPLICATE_OR_MISMATCHED_ID',
        `state.villagers.${vId}`,
        'ID dân làng không khớp khóa.',
      )
    }
    if (
      state.world &&
      (v.position.x < 0 ||
        v.position.y < 0 ||
        v.position.x >= state.world.width ||
        v.position.y >= state.world.height)
    ) {
      push(
        'OUT_OF_BOUNDS_VILLAGER',
        `state.villagers.${vId}`,
        'Vị trí dân làng nằm ngoài bản đồ.',
      )
    }
    if (v.homeBuildingId && !state.buildings[v.homeBuildingId]) {
      push(
        'BROKEN_HOME_REF',
        `state.villagers.${vId}.homeBuildingId`,
        'Tham chiếu nhà ở không tồn tại.',
      )
    }
  }

  return { ok: errors.length === 0, errors }
}

export function restoreVillageFromSnapshot(
  raw: unknown,
  catalogs: Pick<GameCatalogs, 'terrain'>,
):
  | { ok: true; state: VillageState; snapshot: SaveSnapshot }
  | { ok: false; errors: SaveValidationError[] } {
  const mig = migrateSaveSnapshot(raw)
  if (!mig.ok) {
    return {
      ok: false,
      errors: [{ code: 'MIGRATION_FAILED', path: 'root', message: mig.error }],
    }
  }
  const val = validateSaveSnapshot(mig.snapshot, true)
  if (!val.ok) {
    return { ok: false, errors: val.errors }
  }

  // Rebuild derived NavigationGrid & authoritative global balances cleanly without duplicating jobs/resources
  const restored = {
    ...mig.snapshot.state,
    world: simplifyTerrain(mig.snapshot.state.world),
  }
  const rebuiltNav = buildNavigationGrid(
    restored.world,
    restored.buildings,
    restored.constructionSites,
    restored.occupancy,
    catalogs.terrain,
    restored.navigation?.revision ?? 1,
  )
  const rebuiltResources = computeGlobalResourceBalances(
    restored.inventories,
    restored.ledger,
    restored.buildings,
  )

  return {
    ok: true,
    snapshot: mig.snapshot,
    state: {
      ...restored,
      // Fixed Game Time policy: normalize any legacy save speed (!== 1) to 1x on load
      gameSpeed: 1,
      navigation: rebuiltNav,
      resources: rebuiltResources,
    },
  }
}
