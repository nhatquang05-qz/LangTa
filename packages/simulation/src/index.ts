import type { GameConfig, GameState, GameTick } from '@langta/shared'
export type {
  GameState,
  GameConfig,
  GameClock,
  GameTick,
  Entity,
  EntityKind,
  GameEvent,
} from '@langta/shared'

export function createGameState(): GameState {
  return { clock: { tick: 0, elapsedMs: 0 }, entities: {} }
}

export function advanceTick(
  state: GameState,
  config: GameConfig,
): { state: GameState; event: GameTick } {
  if (
    !Number.isSafeInteger(config.tickDurationMs) ||
    config.tickDurationMs <= 0
  )
    throw new RangeError('Expected a positive integer tick duration')
  const clock = {
    tick: state.clock.tick + 1,
    elapsedMs: state.clock.elapsedMs + config.tickDurationMs,
  }
  return { state: { ...state, clock }, event: { type: 'clock.tick', clock } }
}
