import type Phaser from 'phaser'
import type { InputMode, ScreenPosition } from '@langta/shared'
import { DEFAULT_CAMERA_CONFIG } from './cameraConfig.ts'
import {
  exceedsDragThreshold,
  shouldIgnoreKeyboardTarget,
  transitionInputMode,
} from './inputState.ts'

export interface InputCallbacks {
  onHoverScreen: (point: ScreenPosition | null) => void
  onSelectScreen: (point: ScreenPosition) => void
  onPlaceScreen: (point: ScreenPosition) => void
  onTerraformArea?: (from: ScreenPosition, to: ScreenPosition) => void
  onDemolishScreen: (point: ScreenPosition) => void
  onMoveTargetScreen?: (point: ScreenPosition) => void
  onContextCommandScreen?: (point: ScreenPosition) => void
  onCancelAction: () => void
  onToggleBuildMenu: () => void
  onRotatePreview: () => void
  onToggleDemolish: () => void
  onDragDelta: (dx: number, dy: number) => void
  onWheelZoom: (deltaY: number, point: ScreenPosition) => void
  onBlur: () => void
}

const MOVEMENT_KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
])

export class InputManager {
  private readonly scene: Phaser.Scene
  private readonly canvas: HTMLCanvasElement
  private readonly callbacks: InputCallbacks
  private readonly dragThresholdPx: number
  private readonly heldKeys = new Set<string>()
  private enabled = true
  private mode: InputMode = 'default'
  private pointerScreen: ScreenPosition | null = null
  private middleDragStart: ScreenPosition | null = null
  private middleLast: ScreenPosition | null = null
  private middleDragging = false
  private leftDownStart: ScreenPosition | null = null
  private leftLast: ScreenPosition | null = null
  private leftDragged = false

  constructor(
    scene: Phaser.Scene,
    callbacks: InputCallbacks,
    dragThresholdPx = DEFAULT_CAMERA_CONFIG.dragThresholdPx,
  ) {
    this.scene = scene
    this.canvas = scene.game.canvas
    this.callbacks = callbacks
    this.dragThresholdPx = dragThresholdPx

    window.addEventListener('keydown', this.handleKeyDown)
    window.addEventListener('keyup', this.handleKeyUp)
    window.addEventListener('blur', this.handleBlur)
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false })
    this.canvas.addEventListener('contextmenu', this.handleContextMenu)
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave)
    this.canvas.addEventListener('mousedown', this.handleMouseDown)

    this.scene.input.on('pointerdown', this.handlePointerDown)
    this.scene.input.on('pointermove', this.handlePointerMove)
    this.scene.input.on('pointerup', this.handlePointerUp)
    this.scene.input.on('pointerupoutside', this.handlePointerUp)
    this.scene.input.on('gameout', this.handlePointerLeave)
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled
    if (!enabled) {
      this.clearTransientState()
    }
  }

  isEnabled(): boolean {
    return this.enabled
  }

  getMode(): InputMode {
    return this.mode
  }

  setMode(next: InputMode): InputMode {
    const result = transitionInputMode(this.mode, next)
    this.mode = result.mode
    return this.mode
  }

  getPointerScreen(): ScreenPosition | null {
    return this.pointerScreen
  }

  getMovementVector(): { dx: number; dy: number } {
    if (!this.enabled) return { dx: 0, dy: 0 }
    let dx = 0
    let dy = 0
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) dx -= 1
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) dx += 1
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) dy -= 1
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) dy += 1
    return { dx, dy }
  }

  destroy() {
    this.clearTransientState()
    window.removeEventListener('keydown', this.handleKeyDown)
    window.removeEventListener('keyup', this.handleKeyUp)
    window.removeEventListener('blur', this.handleBlur)
    this.canvas.removeEventListener('wheel', this.handleWheel)
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu)
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave)
    this.canvas.removeEventListener('mousedown', this.handleMouseDown)

    this.scene.input.off('pointerdown', this.handlePointerDown)
    this.scene.input.off('pointermove', this.handlePointerMove)
    this.scene.input.off('pointerup', this.handlePointerUp)
    this.scene.input.off('pointerupoutside', this.handlePointerUp)
    this.scene.input.off('gameout', this.handlePointerLeave)
  }

  private clearTransientState() {
    this.heldKeys.clear()
    this.middleDragStart = null
    this.middleLast = null
    this.middleDragging = false
    this.leftDownStart = null
    this.leftLast = null
    this.leftDragged = false
    this.pointerScreen = null
  }

  private handleKeyDown = (event: KeyboardEvent) => {
    if (!this.enabled) return
    if (
      shouldIgnoreKeyboardTarget(
        event.target as {
          tagName?: string
          isContentEditable?: boolean
        } | null,
      )
    )
      return
    if (event.code === 'Escape') {
      this.callbacks.onCancelAction()
      return
    }
    if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (event.code === 'KeyB') {
        this.callbacks.onToggleBuildMenu()
        return
      }
      if (event.code === 'KeyR' && this.mode === 'build') {
        this.callbacks.onRotatePreview()
        return
      }
      if (event.code === 'KeyX') {
        this.callbacks.onToggleDemolish()
        return
      }
    }
    if (MOVEMENT_KEYS.has(event.code)) {
      if (event.code.startsWith('Arrow')) event.preventDefault()
      this.heldKeys.add(event.code)
    }
  }

  private handleKeyUp = (event: KeyboardEvent) => {
    this.heldKeys.delete(event.code)
  }

  private handleBlur = () => {
    this.clearTransientState()
    this.callbacks.onHoverScreen(null)
    this.callbacks.onBlur()
  }

  private handleMouseDown = (event: MouseEvent) => {
    if (event.button === 1) event.preventDefault()
  }

  private handleContextMenu = (event: MouseEvent) => {
    event.preventDefault()
  }

  private handleWheel = (event: WheelEvent) => {
    if (!this.enabled) return
    event.preventDefault()
    const rect = this.canvas.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const point: ScreenPosition = {
      x: ((event.clientX - rect.left) / rect.width) * this.scene.scale.width,
      y: ((event.clientY - rect.top) / rect.height) * this.scene.scale.height,
    }
    this.pointerScreen = point
    this.callbacks.onWheelZoom(event.deltaY, point)
  }

  private handlePointerLeave = () => {
    this.pointerScreen = null
    this.callbacks.onHoverScreen(null)
  }

  private handlePointerDown = (pointer: Phaser.Input.Pointer) => {
    if (!this.enabled) return
    const point: ScreenPosition = { x: pointer.x, y: pointer.y }
    this.pointerScreen = point
    if (pointer.middleButtonDown()) {
      this.middleDragStart = point
      this.middleLast = point
      this.middleDragging = false
      return
    }
    if (pointer.rightButtonDown()) {
      if (this.mode === 'default' && this.callbacks.onContextCommandScreen) {
        this.callbacks.onContextCommandScreen(point)
      } else {
        this.callbacks.onCancelAction()
      }
      return
    }
    if (pointer.leftButtonDown()) {
      this.leftDownStart = point
      this.leftLast = point
      this.leftDragged = false
    }
  }

  private handlePointerMove = (pointer: Phaser.Input.Pointer) => {
    if (!this.enabled) return
    const point: ScreenPosition = { x: pointer.x, y: pointer.y }
    this.pointerScreen = point

    if (this.middleDragStart && pointer.middleButtonDown()) {
      if (
        !this.middleDragging &&
        exceedsDragThreshold(this.middleDragStart, point, this.dragThresholdPx)
      )
        this.middleDragging = true
      if (this.middleDragging && this.middleLast) {
        this.callbacks.onDragDelta(
          point.x - this.middleLast.x,
          point.y - this.middleLast.y,
        )
      }
      this.middleLast = point
    }

    if (this.leftDownStart && pointer.leftButtonDown()) {
      if (
        !this.leftDragged &&
        exceedsDragThreshold(this.leftDownStart, point, this.dragThresholdPx)
      ) {
        this.leftDragged = true
      }
      // Left-mouse drag pans camera smoothly (and prevents click/select/place on pointerup)
      if (this.leftDragged && this.leftLast && this.mode !== 'terraform') {
        this.callbacks.onDragDelta(
          point.x - this.leftLast.x,
          point.y - this.leftLast.y,
        )
      }
      this.leftLast = point
    }

    this.callbacks.onHoverScreen(point)
  }

  private handlePointerUp = (pointer: Phaser.Input.Pointer) => {
    if (!this.enabled) return
    const point: ScreenPosition = { x: pointer.x, y: pointer.y }
    if (pointer.button === 1) {
      this.middleDragStart = null
      this.middleLast = null
      this.middleDragging = false
      return
    }
    if (pointer.button === 0 && this.leftDownStart) {
      const start = this.leftDownStart
      const wasDrag = this.leftDragged
      this.leftDownStart = null
      this.leftLast = null
      this.leftDragged = false
      if (this.mode === 'terraform') {
        this.callbacks.onTerraformArea?.(start, point)
        return
      }
      if (wasDrag) return
      if (this.mode === 'build') {
        this.callbacks.onPlaceScreen(point)
      } else if (this.mode === 'demolish') {
        this.callbacks.onDemolishScreen(point)
      } else if (this.mode === 'move_target') {
        this.callbacks.onMoveTargetScreen?.(point)
      } else if (this.mode === 'default' || this.mode === 'inspect') {
        this.callbacks.onSelectScreen(point)
      }
    }
  }
}
