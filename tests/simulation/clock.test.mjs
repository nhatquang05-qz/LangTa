import test from 'node:test'
import assert from 'node:assert/strict'
import { createGameState, advanceTick } from '@langta/simulation'
import { gameConfig } from '@langta/game-data'
test('ticks advance by configuration and preserve previous state', () => {
  const initial = createGameState()
  const first = advanceTick(initial, gameConfig)
  const next = advanceTick(first.state, { tickDurationMs: 250 })
  assert.deepEqual(initial.clock, { tick: 0, elapsedMs: 0 })
  assert.deepEqual(next.event, {
    type: 'clock.tick',
    clock: { tick: 2, elapsedMs: gameConfig.tickDurationMs + 250 },
  })
  assert.deepEqual(next.state.clock, next.event.clock)
})
test('invalid tick durations are rejected', () => {
  for (const tickDurationMs of [0, -1, 1.5, Infinity, NaN])
    assert.throws(
      () => advanceTick(createGameState(), { tickDurationMs }),
      RangeError,
    )
})
