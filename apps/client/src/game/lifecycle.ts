import Phaser from 'phaser'
import { createGameConfig } from './config'
import { useGameView } from './bridge'

// Phaser releases its canvas on the next frame. Each mount waits for that release.
let available: Promise<void> = Promise.resolve()
export function mountGame(parent: HTMLElement) {
  let cancelled = false
  let release: (() => void) | undefined
  available = available.then(async () => {
    if (cancelled) return
    const game = new Phaser.Game(createGameConfig(parent))
    await new Promise<void>((resolve) => {
      game.events.once(Phaser.Core.Events.DESTROY, resolve)
      release = () => game.destroy(true)
    })
  })
  return () => {
    cancelled = true
    useGameView.getState().setReady(false)
    release?.()
  }
}
