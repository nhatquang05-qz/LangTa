import type { VillageState } from './buildings.ts'
import type { RegionId } from './culture.ts'

export const CURRENT_SAVE_SCHEMA_VERSION = 2
export const CURRENT_GAME_DATA_VERSION = '2.0.0'
export const CURRENT_SIMULATION_VERSION = '2.0.0'

export type SaveType = 'manual' | 'autosave' | 'recovery' | 'import'

export interface SaveSnapshotMetadata {
  worldId: string
  worldName: string
  regionId: RegionId
  saveRevision: number
  saveType: SaveType
  schemaVersion: number
  gameDataVersion: string
  simulationVersion: string
  worldGenerationVersion: number
  createdAt: string
  gameTick: number
  gameDay: number
  villageLevel: number
  population: number
  checksum: string
}

export interface SaveSnapshot {
  metadata: SaveSnapshotMetadata
  state: VillageState
}

export interface SaveValidationError {
  code: string
  path: string
  message: string
}

export interface SaveValidationResult {
  ok: boolean
  errors: SaveValidationError[]
}

export interface LocalWorldSummary {
  worldId: string
  worldName: string
  regionId: RegionId
  seed: string
  width: number
  height: number
  villageLevel: number
  population: number
  gameDay: number
  saveRevision: number
  lastPlayedAt: string
  storageKind: 'local' | 'cloud'
  cloudWorldId?: string
}

export interface AuthUser {
  id: string
  username: string
  email: string
  displayName: string
  preferredLanguage: string
  createdAt: string
}

export interface UserSettingsDto {
  graphics: { reducedWeatherEffects: boolean; showGrid: boolean }
  audio: { muted: boolean; volume: number }
  gameplay: { autosaveEnabled: boolean; defaultSpeed: number }
  accessibility: { highContrast: boolean }
}

export interface CloudWorldRecord {
  id: string
  userId: string
  worldName: string
  worldSeed: string
  worldRegion: RegionId
  worldWidth: number
  worldHeight: number
  worldStatus: 'active' | 'archived'
  generationVersion: number
  latestSaveRevision: number
  createdAt: string
  updatedAt: string
  lastPlayedAt: string
}

export interface CloudSaveRecord {
  id: string
  worldId: string
  saveRevision: number
  saveType: SaveType
  schemaVersion: number
  gameDataVersion: string
  simulationVersion: string
  snapshotChecksum: string
  gameTick: number
  gameDay: number
  villageLevel: number
  population: number
  createdAt: string
}

export interface ApiErrorBody {
  ok: false
  error: {
    code: string
    message: string
    details?: unknown
  }
}

export interface ApiSuccessBody<T> {
  ok: true
  data: T
}

export type ApiResponseBody<T> = ApiSuccessBody<T> | ApiErrorBody
