import type { BuildingInstanceId } from './buildings.ts'
import type { JobId, TaskId } from './jobs.ts'
import type { VillagerId } from './villagers.ts'
import type { TilePosition } from './world.ts'

export type WorkAreaKind =
  | 'farm_plot'
  | 'construction_site'
  | 'animal_pen'
  | 'aquaculture_pond'
  | 'workshop'
  | 'building_perimeter'
  | 'natural_resource'

export type WorkplaceSubTaskKind =
  | 'BUILD_STRUCTURE'
  | 'PREPARE_SOIL'
  | 'PLANT_CROP'
  | 'WATER_CROP'
  | 'FERTILIZE_CROP'
  | 'HARVEST_CROP'
  | 'FEED_ANIMALS'
  | 'COLLECT_ANIMAL'
  | 'FEED_POND'
  | 'HARVEST_POND'
  | 'PRODUCE_BATCH'

export type ConstructionWorkStage =
  'FOUNDATION' | 'FRAME' | 'FINISHING' | 'COMPLETED'

export interface WorkPoint {
  id: string
  tile: TilePosition
  buildingId: BuildingInstanceId | null
  kind: WorkAreaKind
  insideFootprint: boolean
  facingTarget?: TilePosition
  stage?: ConstructionWorkStage
}

export interface WorkSlot {
  slotIndex: number
  workPointId: string
  reservedByVillagerId: VillagerId | null
  taskId: TaskId | null
}

export interface WorkArea {
  buildingId: BuildingInstanceId
  kind: WorkAreaKind
  accessPoints: TilePosition[]
  workPoints: WorkPoint[]
  safeExitTiles: TilePosition[]
  allowInternalFootprint: boolean
}

export interface WorkplaceSummary {
  buildingId: BuildingInstanceId
  kind: WorkAreaKind
  desiredWorkers: number
  maxWorkers: number
  assignedWorkers: number
  travellingWorkers: number
  workingWorkers: number
  activeJobId: JobId | null
  statusReason: string | null
}
