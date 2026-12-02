import type {
  BuildingFootprint,
  BuildingPosition,
  BuildingRotation,
  TilePosition,
} from '@langta/shared'

export function tileKey(x: number, y: number): string {
  return x + ',' + y
}

export function isValidRotation(value: number): value is BuildingRotation {
  return value === 0 || value === 90 || value === 180 || value === 270
}

export function nextRotation(rotation: BuildingRotation): BuildingRotation {
  return ((rotation + 90) % 360) as BuildingRotation
}

export function rotateFootprint(
  footprint: BuildingFootprint,
  rotation: BuildingRotation,
): BuildingFootprint {
  if (rotation === 90 || rotation === 270) {
    return { width: footprint.height, height: footprint.width }
  }
  return { width: footprint.width, height: footprint.height }
}

// Anchor position is the top-left tile (x, y) of the rotated footprint.
export function getOccupiedTiles(
  anchor: BuildingPosition,
  footprint: BuildingFootprint,
  rotation: BuildingRotation = 0,
): TilePosition[] {
  const { width, height } = rotateFootprint(footprint, rotation)
  const tiles: TilePosition[] = []
  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) {
      tiles.push({ x: anchor.x + dx, y: anchor.y + dy })
    }
  }
  return tiles
}
