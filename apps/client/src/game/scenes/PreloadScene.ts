import Phaser from 'phaser'
import { queueManifestAssets } from '../../assets/assetLoader'

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('preload')
  }

  preload() {
    queueManifestAssets(this)
  }

  create() {
    this.scene.start('world')
  }
}
