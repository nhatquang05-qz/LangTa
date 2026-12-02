import Phaser from 'phaser'
import { mapPixels } from './landscape'
import { BootScene } from './scenes/BootScene'
import { PreloadScene } from './scenes/PreloadScene'
import { WorldScene } from './scenes/WorldScene'
export function createGameConfig(
  parent: HTMLElement,
): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.CANVAS,
    parent,
    width: mapPixels,
    height: mapPixels,
    pixelArt: true,
    backgroundColor: '#a8bc72',
    audio: { noAudio: true },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [BootScene, PreloadScene, WorldScene],
  }
}
