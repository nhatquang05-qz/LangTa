import type {
  CameraViewportRect,
  ScreenPosition,
  WorldPosition,
} from '@langta/shared'
import { screenToWorld } from './coordinates.ts'

export interface ScrollLimits {
  minScrollX: number
  maxScrollX: number
  minScrollY: number
  maxScrollY: number
}

export function clamp(value: number, min: number, max: number): number {
  if (value < min) return min
  if (value > max) return max
  return value
}

export function clampZoom(
  zoom: number,
  minZoom: number,
  maxZoom: number,
): number {
  if (!Number.isFinite(zoom)) return clamp(1, minZoom, maxZoom)
  return clamp(zoom, minZoom, maxZoom)
}

export function computeEffectiveMinZoom(
  mapWidthPx: number,
  mapHeightPx: number,
  viewportWidth: number,
  viewportHeight: number,
  configMinZoom: number,
  configMaxZoom: number,
): number {
  if (
    mapWidthPx <= 0 ||
    mapHeightPx <= 0 ||
    viewportWidth <= 0 ||
    viewportHeight <= 0
  )
    return configMinZoom
  const fitZoom = Math.min(
    viewportWidth / mapWidthPx,
    viewportHeight / mapHeightPx,
  )
  // Allow zooming out slightly past configMinZoom only if needed to view larger maps cleanly.
  const floorZoom = Math.max(0.25, Math.min(configMinZoom, fitZoom))
  return clamp(floorZoom, 0.25, configMaxZoom)
}

export function normalizeMoveVector(
  dx: number,
  dy: number,
): { x: number; y: number } {
  const length = Math.hypot(dx, dy)
  if (length === 0) return { x: 0, y: 0 }
  return { x: dx / length, y: dy / length }
}

export function computeScrollLimits(
  mapWidthPx: number,
  mapHeightPx: number,
  viewportWidth: number,
  viewportHeight: number,
  zoom: number,
): ScrollLimits {
  const safeZoom = Math.max(0.01, zoom)
  const viewW = viewportWidth / safeZoom
  const viewH = viewportHeight / safeZoom

  let minScrollX: number
  let maxScrollX: number
  if (viewW >= mapWidthPx) {
    const centeredX = (mapWidthPx - viewportWidth) / 2
    minScrollX = centeredX
    maxScrollX = centeredX
  } else {
    minScrollX = (viewW - viewportWidth) / 2
    maxScrollX = mapWidthPx - (viewW + viewportWidth) / 2
  }

  let minScrollY: number
  let maxScrollY: number
  if (viewH >= mapHeightPx) {
    const centeredY = (mapHeightPx - viewportHeight) / 2
    minScrollY = centeredY
    maxScrollY = centeredY
  } else {
    minScrollY = (viewH - viewportHeight) / 2
    maxScrollY = mapHeightPx - (viewH + viewportHeight) / 2
  }

  return { minScrollX, maxScrollX, minScrollY, maxScrollY }
}

export function clampScroll(
  scrollX: number,
  scrollY: number,
  limits: ScrollLimits,
): { scrollX: number; scrollY: number } {
  return {
    scrollX: clamp(scrollX, limits.minScrollX, limits.maxScrollX),
    scrollY: clamp(scrollY, limits.minScrollY, limits.maxScrollY),
  }
}

export function scrollForWorldCenter(
  worldPoint: WorldPosition,
  viewportWidth: number,
  viewportHeight: number,
  mapWidthPx: number,
  mapHeightPx: number,
  zoom: number,
): { scrollX: number; scrollY: number } {
  const rawX = worldPoint.x - viewportWidth / 2
  const rawY = worldPoint.y - viewportHeight / 2
  const limits = computeScrollLimits(
    mapWidthPx,
    mapHeightPx,
    viewportWidth,
    viewportHeight,
    zoom,
  )
  return clampScroll(rawX, rawY, limits)
}

export function scrollForZoomAtScreenPoint(
  cursor: ScreenPosition,
  currentScrollX: number,
  currentScrollY: number,
  currentZoom: number,
  nextZoom: number,
  viewportWidth: number,
  viewportHeight: number,
  mapWidthPx: number,
  mapHeightPx: number,
): { scrollX: number; scrollY: number } {
  const anchor = screenToWorld(cursor, {
    scrollX: currentScrollX,
    scrollY: currentScrollY,
    zoom: currentZoom,
    width: viewportWidth,
    height: viewportHeight,
  })
  const halfW = viewportWidth / 2
  const halfH = viewportHeight / 2
  const rawX = anchor.x - (cursor.x - halfW) / nextZoom - halfW
  const rawY = anchor.y - (cursor.y - halfH) / nextZoom - halfH
  const limits = computeScrollLimits(
    mapWidthPx,
    mapHeightPx,
    viewportWidth,
    viewportHeight,
    nextZoom,
  )
  return clampScroll(rawX, rawY, limits)
}

export function computeCameraViewport(
  scrollX: number,
  scrollY: number,
  viewportWidth: number,
  viewportHeight: number,
  zoom: number,
): CameraViewportRect {
  const safeZoom = Math.max(0.01, zoom)
  const viewW = viewportWidth / safeZoom
  const viewH = viewportHeight / safeZoom
  return {
    x: scrollX + (viewportWidth - viewW) / 2,
    y: scrollY + (viewportHeight - viewH) / 2,
    width: viewW,
    height: viewH,
  }
}
