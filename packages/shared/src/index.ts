import type { BuildingDomainEvent } from './buildings.ts'
import type { ConstructionDomainEvent } from './construction.ts'
import type { CultureWeatherDomainEvent } from './culture.ts'
import type { EconomyDomainEvent } from './economy.ts'
import type { InventoryDomainEvent } from './inventory.ts'
import type { JobDomainEvent } from './jobs.ts'
import type { LogisticsDomainEvent } from './logistics.ts'
import type { MovementDomainEvent } from './navigation.ts'
import type { ProgressionDomainEvent } from './progression.ts'
import type { VillagerDomainEvent } from './villagers.ts'
export * from './online.ts'
export * from './persistence.ts'
export type * from './culture.ts'
export type * from './progression.ts'
export type * from './economy.ts'
export type * from './logistics.ts'
export type * from './inventory.ts'
export type * from './jobs.ts'
export type * from './workplace.ts'
export * from './navigation.ts'
export type * from './villagers.ts'
export type * from './construction.ts'
export type * from './buildings.ts'
export type * from './camera.ts'
export type * from './world.ts'
export type * from './definitions.ts'
export type * from './instances.ts'
export type EntityId = string
export type EntityKind = 'resident' | 'building' | 'resource'
export interface Entity {
  id: EntityId
  kind: EntityKind
}
export interface GameConfig {
  readonly tickDurationMs: number
}
export interface GameClock {
  tick: number
  elapsedMs: number
}
export interface GameState {
  clock: GameClock
  entities: Record<EntityId, Entity>
}
export interface GameTick {
  type: 'clock.tick'
  clock: GameClock
}
export type GameEvent =
  | GameTick
  | BuildingDomainEvent
  | ConstructionDomainEvent
  | VillagerDomainEvent
  | MovementDomainEvent
  | JobDomainEvent
  | InventoryDomainEvent
  | LogisticsDomainEvent
  | EconomyDomainEvent
  | ProgressionDomainEvent
  | CultureWeatherDomainEvent
