import Phaser from 'phaser'
import { mapPixels, paintLandscape } from '../landscape'
import { useGameView } from '../bridge'
export class WorldScene extends Phaser.Scene {
  constructor() {
    super('world')
  }
  create() {
    const key = 'generated_landscape'
    if (this.textures.exists(key)) this.textures.remove(key)
    const texture = this.textures.createCanvas(key, mapPixels, mapPixels)!
    this.add.image(0, 0, key).setOrigin(0)
    const highlight = this.add.graphics()
    const draw = (s: ReturnType<typeof useGameView.getState>) => {
      if (s.world) {
        paintLandscape(
          texture.context,
          s.world,
          s.objectsVisible,
          s.spawnVisible,
          s.gridVisible,
        )
        texture.refresh()
      }
    }
    const drawSelection = (s: ReturnType<typeof useGameView.getState>) => {
      highlight.clear()
      if (!s.selected || !s.world) return
      const width = mapPixels / s.world.width,
        height = mapPixels / s.world.height
      highlight
        .lineStyle(2, 0xfff8d1)
        .strokeRect(
          s.selected.x * width + 1,
          s.selected.y * height + 1,
          width - 2,
          height - 2,
        )
    }
    draw(useGameView.getState())
    drawSelection(useGameView.getState())
    const unsubscribe = useGameView.subscribe((s, prev) => {
      if (
        s.world !== prev.world ||
        s.gridVisible !== prev.gridVisible ||
        s.spawnVisible !== prev.spawnVisible ||
        s.objectsVisible !== prev.objectsVisible
      )
        draw(s)
      if (s.selected !== prev.selected || s.world !== prev.world)
        drawSelection(s)
    })
    const inspect = (pointer: Phaser.Input.Pointer) => {
      const { world, selected, select } = useGameView.getState()
      if (!world) return
      const x = Math.floor((pointer.x * world.width) / mapPixels),
        y = Math.floor((pointer.y * world.height) / mapPixels)
      if (
        x >= 0 &&
        x < world.width &&
        y >= 0 &&
        y < world.height &&
        (selected?.x !== x || selected?.y !== y)
      )
        select({ x, y })
    }
    this.input.on('pointermove', inspect)
    this.input.on('pointerdown', inspect)
    const cleanup = () => {
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup)
      this.events.off(Phaser.Scenes.Events.DESTROY, cleanup)
      this.input.off('pointermove', inspect)
      this.input.off('pointerdown', inspect)
      unsubscribe()
      if (this.textures.exists(key)) this.textures.remove(key)
      useGameView.getState().select(null)
      useGameView.getState().setReady(false)
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup)
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup)
    useGameView.getState().setReady(true)
  }
}
