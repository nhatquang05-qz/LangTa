import Phaser from 'phaser'
import { drawLandscape } from '../landscape'
import { useGameView } from '../bridge'
export class WorldScene extends Phaser.Scene {
  constructor() {
    super('world')
  }
  create() {
    drawLandscape(this.add.graphics())
    const grid = this.add.graphics().lineStyle(1, 0x354f38, 0.22)
    for (let x = 0; x < 480; x += 16) grid.lineBetween(x, 0, x, 240)
    for (let y = 0; y < 240; y += 16) grid.lineBetween(0, y, 480, y)
    grid.setVisible(useGameView.getState().gridVisible)
    const unsubscribe = useGameView.subscribe((state) =>
      grid.setVisible(state.gridVisible),
    )
    const cleanup = () => {
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup)
      this.events.off(Phaser.Scenes.Events.DESTROY, cleanup)
      unsubscribe()
      useGameView.getState().setReady(false)
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup)
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup)
    useGameView.getState().setReady(true)
  }
}
