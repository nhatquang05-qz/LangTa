import Phaser from 'phaser'
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('preload')
  }
  create() {
    this.scene.start('world')
  }
}
