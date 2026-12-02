import Phaser from 'phaser'
import { BootScene } from './scenes/BootScene'
import { PreloadScene } from './scenes/PreloadScene'
import { WorldScene } from './scenes/WorldScene'

export function createGameConfig(
  parent: HTMLElement,
): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    parent,
    width: Math.max(1, parent.clientWidth || window.innerWidth || 1280),
    height: Math.max(1, parent.clientHeight || window.innerHeight || 720),
    pixelArt: false,
    antialias: true,
    antialiasGL: true,
    roundPixels: false,
    backgroundColor: '#263e32',
    audio: { noAudio: true },
    render: {
      antialias: true,
      antialiasGL: true,
      pixelArt: false,
      roundPixels: false,
      mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
    },
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.NO_CENTER,
    },
    scene: [BootScene, PreloadScene, WorldScene],
  }
}
