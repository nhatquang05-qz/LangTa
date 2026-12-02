import type {
  ScreenPosition,
  TilePosition,
  WorldConfig,
  WorldPosition,
  WorldRect,
} from '@langta/shared'

export interface CameraProjection {
  scrollX: number
  scrollY: number
  zoom: number
  width: number
  height: number
}

export function screenToWorld(
  screen: ScreenPosition,
  camera: CameraProjection,
): WorldPosition {
  const halfW = camera.width / 2
  const halfH = camera.height / 2
  return {
    x: (screen.x - halfW) / camera.zoom + camera.scrollX + halfW,
    y: (screen.y - halfH) / camera.zoom + camera.scrollY + halfH,
  }
}

export function worldToScreen(
  world: WorldPosition,
  camera: CameraProjection,
): ScreenPosition {
  const halfW = camera.width / 2
  const halfH = camera.height / 2
  return {
    x: (world.x - camera.scrollX - halfW) * camera.zoom + halfW,
    y: (world.y - camera.scrollY - halfH) * camera.zoom + halfH,
  }
}

export function worldToTile(
  world: WorldPosition,
  tileSizePx: number,
): TilePosition {
  return {
    x: Math.floor(world.x / tileSizePx),
    y: Math.floor(world.y / tileSizePx),
  }
}

export function tileToWorld(
  tile: TilePosition,
  tileSizePx: number,
): WorldPosition {
  return {
    x: tile.x * tileSizePx,
    y: tile.y * tileSizePx,
  }
}

export function tileCenter(
  tile: TilePosition,
  tileSizePx: number,
): WorldPosition {
  return {
    x: (tile.x + 0.5) * tileSizePx,
    y: (tile.y + 0.5) * tileSizePx,
  }
}

export function tileBounds(tile: TilePosition, tileSizePx: number): WorldRect {
  return {
    x: tile.x * tileSizePx,
    y: tile.y * tileSizePx,
    width: tileSizePx,
    height: tileSizePx,
  }
}

export function worldPixelSize(
  world: Pick<WorldConfig, 'width' | 'height' | 'tileSizePx'>,
): { width: number; height: number } {
  return {
    width: world.width * world.tileSizePx,
    height: world.height * world.tileSizePx,
  }
}

export function isWithinTileBounds(
  tile: TilePosition,
  world: Pick<WorldConfig, 'width' | 'height'>,
): boolean {
  return (
    Number.isInteger(tile.x) &&
    Number.isInteger(tile.y) &&
    tile.x >= 0 &&
    tile.y >= 0 &&
    tile.x < world.width &&
    tile.y < world.height
  )
}

export function isWithinWorldBounds(
  pos: WorldPosition,
  world: Pick<WorldConfig, 'width' | 'height' | 'tileSizePx'>,
): boolean {
  const { width, height } = worldPixelSize(world)
  return (
    Number.isFinite(pos.x) &&
    Number.isFinite(pos.y) &&
    pos.x >= 0 &&
    pos.y >= 0 &&
    pos.x < width &&
    pos.y < height
  )
}
