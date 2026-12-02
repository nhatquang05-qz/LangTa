import Phaser from 'phaser'
import { createGameConfig } from './config'
import { useGameView } from './bridge'

// Phaser releases its canvas on the next frame. Each mount waits for that release.
let available: Promise<void> = Promise.resolve()
export function mountGame(parent: HTMLElement) {
  let cancelled = false
  let release: (() => void) | undefined
  available = available
    .catch(() => undefined)
    .then(async () => {
      if (cancelled || !parent.isConnected) return
      const game = new Phaser.Game(createGameConfig(parent))
      await new Promise<void>((resolve) => {
        let released = false
        game.events.once(Phaser.Core.Events.DESTROY, resolve)
        release = () => {
          if (released) return
          released = true
          game.destroy(true)
        }
      })
    })
  return () => {
    cancelled = true
    useGameView.getState().setReady(false)
    release?.()
  }
}
