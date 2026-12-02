import type Phaser from 'phaser'
import type {
  CameraConfig,
  CameraViewportRect,
  ScreenPosition,
  TilePosition,
  WorldPosition,
  WorldState,
} from '@langta/shared'
import { DEFAULT_CAMERA_CONFIG } from './cameraConfig.ts'
import {
  clamp,
  clampScroll,
  clampZoom,
  computeCameraViewport,
  computeEffectiveMinZoom,
  computeScrollLimits,
  normalizeMoveVector,
  scrollForWorldCenter,
  scrollForZoomAtScreenPoint,
} from './cameraMath.ts'
import { screenToWorld, tileCenter, worldPixelSize } from './coordinates.ts'

export interface CameraSnapshot {
  zoom: number
  viewport: CameraViewportRect
}

export class CameraController {
  private readonly camera: Phaser.Cameras.Scene2D.Camera
  private readonly config: CameraConfig
  private world: WorldState | null = null
  private mapWidthPx = 0
  private mapHeightPx = 0
  private effectiveMinZoom: number
  private targetZoom: number
  private targetScrollX = 0
  private targetScrollY = 0
  private zoomAnchor: ScreenPosition | null = null
  private moveSpeed: number
  private edgeScrollEnabled: boolean

  constructor(
    camera: Phaser.Cameras.Scene2D.Camera,
    config: CameraConfig = DEFAULT_CAMERA_CONFIG,
  ) {
    this.camera = camera
    this.config = { ...config }
    this.effectiveMinZoom = config.minZoom
    this.targetZoom = config.defaultZoom
    this.moveSpeed = config.moveSpeed
    this.edgeScrollEnabled = config.edgeScrollEnabled
  }

  setWorld(world: WorldState, focusSpawn = true) {
    this.world = world
    const size = worldPixelSize(world)
    this.mapWidthPx = size.width
    this.mapHeightPx = size.height
    this.updateMinZoom()
    if (focusSpawn) {
      this.resetCamera(true)
    } else {
      this.clampAll(true)
    }
  }

  handleResize(width: number, height: number) {
    if (width <= 0 || height <= 0) return
    this.camera.setSize(width, height)
    this.updateMinZoom()
    this.clampAll(true)
  }

  setMoveSpeed(speed: number) {
    this.moveSpeed = clamp(
      speed,
      this.config.minMoveSpeed,
      this.config.maxMoveSpeed,
    )
  }

  setEdgeScrollEnabled(enabled: boolean) {
    this.edgeScrollEnabled = enabled
  }

  stopMotion() {
    this.targetScrollX = this.camera.scrollX
    this.targetScrollY = this.camera.scrollY
    this.zoomAnchor = null
  }

  panByScreenDelta(dx: number, dy: number) {
    if (!this.world) return
    this.zoomAnchor = null
    const nextX = this.camera.scrollX - dx / this.camera.zoom
    const nextY = this.camera.scrollY - dy / this.camera.zoom
    const limits = this.currentLimits(this.camera.zoom)
    const clamped = clampScroll(nextX, nextY, limits)
    this.camera.scrollX = clamped.scrollX
    this.camera.scrollY = clamped.scrollY
    this.targetScrollX = clamped.scrollX
    this.targetScrollY = clamped.scrollY
  }

  zoomAtScreenPoint(deltaY: number, screenPoint: ScreenPosition) {
    if (!this.world || deltaY === 0) return
    const direction = deltaY < 0 ? 1 : -1
    const nextZoom = clampZoom(
      Math.round((this.targetZoom + direction * this.config.zoomStep) * 100) /
        100,
      this.effectiveMinZoom,
      this.config.maxZoom,
    )
    if (nextZoom === this.targetZoom) return
    this.targetZoom = nextZoom
    this.zoomAnchor = { x: screenPoint.x, y: screenPoint.y }
  }

  zoomIn() {
    this.zoomAtScreenPoint(-1, {
      x: this.camera.width / 2,
      y: this.camera.height / 2,
    })
  }

  zoomOut() {
    this.zoomAtScreenPoint(1, {
      x: this.camera.width / 2,
      y: this.camera.height / 2,
    })
  }

  resetZoom() {
    if (!this.world) return
    this.targetZoom = clampZoom(
      this.config.defaultZoom,
      this.effectiveMinZoom,
      this.config.maxZoom,
    )
    this.zoomAnchor = {
      x: this.camera.width / 2,
      y: this.camera.height / 2,
    }
  }

  resetCamera(immediate = false) {
    if (!this.world) return
    this.zoomAnchor = null
    const zoom = clampZoom(
      this.config.defaultZoom,
      this.effectiveMinZoom,
      this.config.maxZoom,
    )
    this.targetZoom = zoom
    if (immediate) this.camera.setZoom(zoom)
    this.focusStartingArea(immediate)
  }

  focusStartingArea(immediate = false) {
    if (!this.world) return
    const { spawn, tileSizePx } = this.world
    const center: WorldPosition = {
      x: (spawn.x + spawn.width / 2) * tileSizePx,
      y: (spawn.y + spawn.height / 2) * tileSizePx,
    }
    this.focusWorldPoint(center, immediate)
  }

  focusTile(tile: TilePosition, immediate = false) {
    if (!this.world) return
    this.focusWorldPoint(tileCenter(tile, this.world.tileSizePx), immediate)
  }

  focusWorldPoint(point: WorldPosition, immediate = false) {
    if (!this.world) return
    this.zoomAnchor = null
    const zoom = immediate ? this.camera.zoom : this.targetZoom
    const target = scrollForWorldCenter(
      point,
      this.camera.width,
      this.camera.height,
      this.mapWidthPx,
      this.mapHeightPx,
      zoom,
    )
    this.targetScrollX = target.scrollX
    this.targetScrollY = target.scrollY
    if (immediate) {
      this.camera.scrollX = target.scrollX
      this.camera.scrollY = target.scrollY
    }
  }

  screenToWorldPoint(screen: ScreenPosition): WorldPosition {
    return screenToWorld(screen, {
      scrollX: this.camera.scrollX,
      scrollY: this.camera.scrollY,
      zoom: this.camera.zoom,
      width: this.camera.width,
      height: this.camera.height,
    })
  }

  update(
    deltaMs: number,
    moveInput: { dx: number; dy: number },
    pointerInCanvas: ScreenPosition | null,
  ): boolean {
    if (!this.world || deltaMs <= 0) return false
    const dt = Math.min(deltaMs / 1000, 0.1)
    const prevScrollX = this.camera.scrollX
    const prevScrollY = this.camera.scrollY
    const prevZoom = this.camera.zoom

    // Combine keyboard movement with optional edge scrolling.
    let rawDx = moveInput.dx
    let rawDy = moveInput.dy
    if (
      this.edgeScrollEnabled &&
      pointerInCanvas &&
      rawDx === 0 &&
      rawDy === 0
    ) {
      const margin = this.config.edgeScrollMarginPx
      if (pointerInCanvas.x < margin) rawDx -= 1
      else if (pointerInCanvas.x > this.camera.width - margin) rawDx += 1
      if (pointerInCanvas.y < margin) rawDy -= 1
      else if (pointerInCanvas.y > this.camera.height - margin) rawDy += 1
      rawDx *= this.config.edgeScrollSpeedMultiplier
      rawDy *= this.config.edgeScrollSpeedMultiplier
    }

    if (rawDx !== 0 || rawDy !== 0) {
      this.zoomAnchor = null
      const dir = normalizeMoveVector(rawDx, rawDy)
      const speedScale =
        rawDx !== moveInput.dx || rawDy !== moveInput.dy
          ? this.config.edgeScrollSpeedMultiplier
          : 1
      const step = (this.moveSpeed * speedScale * dt) / this.camera.zoom
      const limits = this.currentLimits(this.camera.zoom)
      const next = clampScroll(
        this.targetScrollX + dir.x * step,
        this.targetScrollY + dir.y * step,
        limits,
      )
      this.targetScrollX = next.scrollX
      this.targetScrollY = next.scrollY
    }

    // Smooth zoom interpolation anchored to cursor when zooming.
    if (Math.abs(this.targetZoom - this.camera.zoom) > 0.0005) {
      const zoomAlpha = 1 - Math.exp(-this.config.zoomSmoothing * dt)
      const nextZoom =
        this.camera.zoom + (this.targetZoom - this.camera.zoom) * zoomAlpha
      const appliedZoom =
        Math.abs(this.targetZoom - nextZoom) <= 0.0005
          ? this.targetZoom
          : nextZoom
      if (this.zoomAnchor) {
        const anchored = scrollForZoomAtScreenPoint(
          this.zoomAnchor,
          this.camera.scrollX,
          this.camera.scrollY,
          this.camera.zoom,
          appliedZoom,
          this.camera.width,
          this.camera.height,
          this.mapWidthPx,
          this.mapHeightPx,
        )
        this.camera.setZoom(appliedZoom)
        this.camera.scrollX = anchored.scrollX
        this.camera.scrollY = anchored.scrollY
        this.targetScrollX = anchored.scrollX
        this.targetScrollY = anchored.scrollY
        if (appliedZoom === this.targetZoom) this.zoomAnchor = null
      } else {
        this.camera.setZoom(appliedZoom)
        this.clampAll(false)
      }
    } else if (this.camera.zoom !== this.targetZoom) {
      this.camera.setZoom(this.targetZoom)
      this.zoomAnchor = null
      this.clampAll(false)
    }

    // Smooth pan interpolation.
    if (!this.zoomAnchor) {
      const limits = this.currentLimits(this.camera.zoom)
      const clampedTarget = clampScroll(
        this.targetScrollX,
        this.targetScrollY,
        limits,
      )
      this.targetScrollX = clampedTarget.scrollX
      this.targetScrollY = clampedTarget.scrollY

      const panAlpha = 1 - Math.exp(-this.config.panSmoothing * dt)
      const nextX =
        this.camera.scrollX +
        (this.targetScrollX - this.camera.scrollX) * panAlpha
      const nextY =
        this.camera.scrollY +
        (this.targetScrollY - this.camera.scrollY) * panAlpha
      this.camera.scrollX =
        Math.abs(this.targetScrollX - nextX) < 0.05 ? this.targetScrollX : nextX
      this.camera.scrollY =
        Math.abs(this.targetScrollY - nextY) < 0.05 ? this.targetScrollY : nextY
    }

    return (
      Math.abs(this.camera.scrollX - prevScrollX) > 0.01 ||
      Math.abs(this.camera.scrollY - prevScrollY) > 0.01 ||
      Math.abs(this.camera.zoom - prevZoom) > 0.0005
    )
  }

  getSnapshot(): CameraSnapshot {
    return {
      zoom: this.camera.zoom,
      viewport: computeCameraViewport(
        this.camera.scrollX,
        this.camera.scrollY,
        this.camera.width,
        this.camera.height,
        this.camera.zoom,
      ),
    }
  }

  destroy() {
    this.stopMotion()
    this.world = null
  }

  private updateMinZoom() {
    this.effectiveMinZoom = computeEffectiveMinZoom(
      this.mapWidthPx,
      this.mapHeightPx,
      this.camera.width,
      this.camera.height,
      this.config.minZoom,
      this.config.maxZoom,
    )
    this.targetZoom = clampZoom(
      this.targetZoom,
      this.effectiveMinZoom,
      this.config.maxZoom,
    )
    const clampedZoom = clampZoom(
      this.camera.zoom,
      this.effectiveMinZoom,
      this.config.maxZoom,
    )
    if (clampedZoom !== this.camera.zoom) this.camera.setZoom(clampedZoom)
  }

  private currentLimits(zoom: number) {
    return computeScrollLimits(
      this.mapWidthPx,
      this.mapHeightPx,
      this.camera.width,
      this.camera.height,
      zoom,
    )
  }

  private clampAll(immediate: boolean) {
    if (!this.world) return
    const targetLimits = this.currentLimits(this.targetZoom)
    const clampedTarget = clampScroll(
      this.targetScrollX,
      this.targetScrollY,
      targetLimits,
    )
    this.targetScrollX = clampedTarget.scrollX
    this.targetScrollY = clampedTarget.scrollY

    const currentLimits = this.currentLimits(this.camera.zoom)
    const clampedCurrent = clampScroll(
      this.camera.scrollX,
      this.camera.scrollY,
      currentLimits,
    )
    this.camera.scrollX = immediate
      ? clampedTarget.scrollX
      : clampedCurrent.scrollX
    this.camera.scrollY = immediate
      ? clampedTarget.scrollY
      : clampedCurrent.scrollY
  }
}
