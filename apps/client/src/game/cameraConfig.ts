import type { CameraConfig } from '@langta/shared'

export const DEFAULT_CAMERA_CONFIG: Readonly<CameraConfig> = Object.freeze({
  defaultZoom: 1,
  minZoom: 0.5,
  maxZoom: 3,
  zoomStep: 0.1,
  moveSpeed: 480,
  minMoveSpeed: 200,
  maxMoveSpeed: 1000,
  panSmoothing: 16,
  zoomSmoothing: 18,
  dragThresholdPx: 5,
  edgeScrollEnabled: false,
  edgeScrollMarginPx: 24,
  edgeScrollSpeedMultiplier: 0.75,
})
