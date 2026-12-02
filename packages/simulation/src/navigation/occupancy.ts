import type {
  LogicalWorldPosition,
  NavigationGrid,
  PathReservation,
  TilePosition,
  VillagerId,
  VillagerInstance,
  VillageState,
} from '@langta/shared'
import { tileKey } from '../buildings/footprint.ts'
import { isTileWalkable } from './grid.ts'

const ADJACENT_FALLBACK_OFFSETS: readonly TilePosition[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
]

export function getVillagersAtTile(
  state: Pick<VillageState, 'villagers'>,
  tile: TilePosition,
): VillagerInstance[] {
  const out: VillagerInstance[] = []
  for (const v of Object.values(state.villagers)) {
    if (v.position.x === tile.x && v.position.y === tile.y) {
      out.push(v)
    }
  }
  return out
}

export function getVillagersNearPosition(
  state: Pick<VillageState, 'villagers'>,
  position: LogicalWorldPosition,
  radiusTiles: number,
): VillagerInstance[] {
  const r2 = radiusTiles * radiusTiles
  const out: VillagerInstance[] = []
  for (const v of Object.values(state.villagers)) {
    const dx = v.movement.logicalPosition.x - position.x
    const dy = v.movement.logicalPosition.y - position.y
    if (dx * dx + dy * dy <= r2) {
      out.push(v)
    }
  }
  return out
}

export function isDestinationOccupiedByOther(
  state: Pick<VillageState, 'villagers'>,
  tile: TilePosition,
  excludeVillagerId: VillagerId,
): boolean {
  for (const v of Object.values(state.villagers)) {
    if (v.id === excludeVillagerId) continue
    if (
      v.movement.status !== 'MOVING' &&
      v.position.x === tile.x &&
      v.position.y === tile.y
    ) {
      return true
    }
  }
  return false
}

export function isTileReservedByOther(
  reservations: Record<string, PathReservation>,
  tile: TilePosition,
  villagerId: VillagerId,
  currentTick: number,
): boolean {
  const res = reservations[tileKey(tile.x, tile.y)]
  if (!res) return false
  if (res.expiresAtTick < currentTick) return false
  return res.villagerId !== villagerId
}

export function cleanupExpiredReservations(
  reservations: Record<string, PathReservation>,
  currentTick: number,
): Record<string, PathReservation> {
  let changed = false
  for (const res of Object.values(reservations)) {
    if (res.expiresAtTick < currentTick) {
      changed = true
      break
    }
  }
  if (!changed) return reservations
  const next: Record<string, PathReservation> = {}
  for (const [k, res] of Object.entries(reservations)) {
    if (res.expiresAtTick >= currentTick) {
      next[k] = res
    }
  }
  return next
}

export function releaseVillagerReservations(
  reservations: Record<string, PathReservation>,
  villagerId: VillagerId,
): Record<string, PathReservation> {
  let changed = false
  for (const res of Object.values(reservations)) {
    if (res.villagerId === villagerId) {
      changed = true
      break
    }
  }
  if (!changed) return reservations
  const next: Record<string, PathReservation> = {}
  for (const [k, res] of Object.entries(reservations)) {
    if (res.villagerId !== villagerId) {
      next[k] = res
    }
  }
  return next
}

// MVP collision avoidance: if destination tile is occupied by another stationary villager
// or reserved by another villager, try an adjacent free walkable tile; otherwise fall back
// to allowing soft co-location with a small deterministic visual offset in the renderer.
export function resolveCollisionFreeDestination(
  state: Pick<
    VillageState,
    'villagers' | 'navigation' | 'pathReservations' | 'clock'
  >,
  desiredTile: TilePosition,
  villagerId: VillagerId,
  grid: NavigationGrid = state.navigation,
): TilePosition {
  const occupied =
    isDestinationOccupiedByOther(state, desiredTile, villagerId) ||
    isTileReservedByOther(
      state.pathReservations,
      desiredTile,
      villagerId,
      state.clock.tick,
    )
  if (!occupied) return desiredTile

  for (const off of ADJACENT_FALLBACK_OFFSETS) {
    const candidate = { x: desiredTile.x + off.x, y: desiredTile.y + off.y }
    if (!isTileWalkable(grid, candidate.x, candidate.y)) continue
    if (
      !isDestinationOccupiedByOther(state, candidate, villagerId) &&
      !isTileReservedByOther(
        state.pathReservations,
        candidate,
        villagerId,
        state.clock.tick,
      )
    ) {
      return candidate
    }
  }
  return desiredTile
}
