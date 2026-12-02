import type { BuildingInstanceId } from './buildings.ts'
import type { VillagerId } from './villagers.ts'
import type { TilePosition } from './world.ts'

export interface ScreenPosition {
  x: number
  y: number
}

export interface WorldPosition {
  x: number
  y: number
}

export interface WorldRect {
  x: number
  y: number
  width: number
  height: number
}

export type CameraViewportRect = WorldRect

export interface CameraConfig {
  defaultZoom: number
  minZoom: number
  maxZoom: number
  zoomStep: number
  moveSpeed: number
  minMoveSpeed: number
  maxMoveSpeed: number
  panSmoothing: number
  zoomSmoothing: number
  dragThresholdPx: number
  edgeScrollEnabled: boolean
  edgeScrollMarginPx: number
  edgeScrollSpeedMultiplier: number
}

export type InputMode =
  'default' | 'inspect' | 'build' | 'demolish' | 'terraform' | 'move_target'

export type SelectionKind =
  'tile' | 'building' | 'villager' | 'natural_object' | 'deposit'

export interface TileSelection {
  kind: 'tile'
  tile: TilePosition
}

export interface BuildingSelection {
  kind: 'building'
  instanceId: BuildingInstanceId
}

export interface VillagerSelection {
  kind: 'villager'
  villagerId: VillagerId
}

export type SelectionTarget =
  TileSelection | BuildingSelection | VillagerSelection
