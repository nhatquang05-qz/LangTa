import type Phaser from 'phaser'
import { registry } from '@langta/game-data'
import type {
  VillagerId,
  VillagerInstance,
  WorldPosition,
} from '@langta/shared'

function hexToNumber(hex: string): number {
  return Number.parseInt(hex.replace('#', ''), 16)
}

function drawVillagerGraphic(
  g: Phaser.GameObjects.Graphics,
  villager: VillagerInstance,
) {
  g.clear()
  const skin = hexToNumber(villager.appearance.skinTone)
  const cloth = hexToNumber(villager.appearance.clothingColor)
  const hair = hexToNumber(villager.appearance.hairColor)

  // Ground shadow
  g.fillStyle(0x1b291e, 0.32).fillEllipse(0, 8, 16, 6)

  // Legs / trousers
  g.fillStyle(0x36322d, 1)
  g.fillRect(-4, 2, 3, 6)
  g.fillRect(1, 2, 3, 6)

  // Torso (áo nâu / áo bà ba)
  g.fillStyle(cloth, 1).fillRoundedRect(-5, -5, 10, 9, 2)

  // Optional khăn rằn scarf accent
  if (villager.appearance.accessory === 'khan_ran_neck') {
    g.fillStyle(0xf2efe4, 0.9).fillRect(-4, -5, 8, 2)
  }

  // Head
  g.fillStyle(skin, 1).fillCircle(0, -9, 4.2)

  // Hair & headwear
  if (villager.appearance.headwear === 'non_la') {
    // Traditional conical hat (nón lá)
    g.fillStyle(0xe5d093, 1).fillTriangle(-8, -11, 8, -11, 0, -17)
    g.lineStyle(1, 0x9b8248, 1).strokeTriangle(-8, -11, 8, -11, 0, -17)
  } else if (
    villager.appearance.headwear === 'khan_ran' ||
    villager.appearance.headwear === 'khan_doi_dau'
  ) {
    g.fillStyle(hair, 1).fillCircle(0, -11, 4)
    g.fillStyle(
      villager.appearance.headwear === 'khan_ran' ? 0x2c2b28 : 0x7d4c3b,
      1,
    ).fillRect(-4.5, -13, 9, 2.5)
  } else {
    g.fillStyle(hair, 1).fillCircle(0, -10.5, 4)
  }

  // Simple eyes facing direction
  g.fillStyle(0x1f1a17, 1)
  if (villager.facing !== 'north') {
    g.fillRect(-2, -9.5, 1, 1.2)
    g.fillRect(1, -9.5, 1, 1.2)
  }
}

export class VillagerRenderer {
  private readonly scene: Phaser.Scene
  private readonly sprites = new Map<
    VillagerId,
    {
      container: Phaser.GameObjects.Container
      g: Phaser.GameObjects.Graphics
      baseY: number
      phase: number
      signature: string
    }
  >()
  private readonly ringGraphics: Phaser.GameObjects.Graphics
  private readonly nameLabel: Phaser.GameObjects.Text
  private elapsedSec = 0

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.ringGraphics = scene.add.graphics().setDepth(13)
    this.nameLabel = scene.add
      .text(0, 0, '', {
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: '11px',
        color: '#fffbec',
        backgroundColor: '#22362be0',
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0.5, 1)
      .setDepth(20)
      .setVisible(false)
  }

  syncVillagers(
    villagers: Record<VillagerId, VillagerInstance>,
    tileSizePx: number,
  ) {
    const activeIds = new Set(Object.keys(villagers))
    for (const [id, entry] of this.sprites.entries()) {
      if (!activeIds.has(id)) {
        entry.container.destroy(true)
        this.sprites.delete(id)
      }
    }

    let index = 0
    for (const villager of Object.values(villagers)) {
      const worldX = (villager.position.x + 0.5) * tileSizePx
      const worldY = (villager.position.y + 0.55) * tileSizePx
      const signature = `${villager.position.x}:${villager.position.y}:${villager.facing}:${villager.appearance.spriteKey}:${villager.appearance.clothingColor}:${villager.appearance.skinTone}:${tileSizePx}`
      const existing = this.sprites.get(villager.id)
      if (existing && existing.signature === signature) {
        index++
        continue
      }

      if (existing) {
        drawVillagerGraphic(existing.g, villager)
        existing.baseY = worldY
        existing.container.setPosition(worldX, worldY)
        existing.container.setDepth(2.5 + (villager.position.y + 0.8) * 0.01)
        existing.signature = signature
      } else {
        const g = this.scene.add.graphics()
        drawVillagerGraphic(g, villager)
        const container = this.scene.add.container(worldX, worldY, [g])
        container.setDepth(2.5 + (villager.position.y + 0.8) * 0.01)
        this.sprites.set(villager.id, {
          container,
          g,
          baseY: worldY,
          phase: index * 1.15,
          signature,
        })
      }
      index++
    }
  }

  // Subtle visual idle breathing without altering simulation positions.
  updateIdle(deltaMs: number) {
    this.elapsedSec += Math.min(deltaMs / 1000, 0.1)
    for (const entry of this.sprites.values()) {
      entry.container.y =
        entry.baseY + Math.sin(this.elapsedSec * 2.4 + entry.phase) * 0.8
    }
  }

  drawHighlights(
    tileSizePx: number,
    selected: VillagerInstance | null,
    hovered: VillagerInstance | null,
  ) {
    this.ringGraphics.clear()

    const drawRing = (
      v: VillagerInstance,
      color: number,
      width: number,
      alpha: number,
    ) => {
      const cx = (v.position.x + 0.5) * tileSizePx
      const cy = (v.position.y + 0.65) * tileSizePx
      this.ringGraphics
        .lineStyle(width, color, alpha)
        .strokeEllipse(cx, cy + 4, 22, 10)
    }

    if (hovered && hovered.id !== selected?.id) {
      drawRing(hovered, 0xfff8d1, 1.5, 0.9)
    }
    if (selected) {
      drawRing(selected, 0xffe47a, 2.5, 1)
    }

    const labelTarget = hovered ?? selected
    if (labelTarget) {
      const occName =
        registry.occupations.get(labelTarget.occupationId)?.name ??
        labelTarget.occupationId
      const cx = (labelTarget.position.x + 0.5) * tileSizePx
      const cy = (labelTarget.position.y + 0.55) * tileSizePx - 18
      this.nameLabel
        .setText(`${labelTarget.fullName} · ${occName}`)
        .setPosition(cx, cy)
        .setVisible(true)
    } else {
      this.nameLabel.setVisible(false)
    }
  }

  findAtWorldPoint(
    villagers: Record<VillagerId, VillagerInstance>,
    worldPoint: WorldPosition,
    tileSizePx: number,
  ): VillagerInstance | null {
    const hitRadius = tileSizePx * 0.45
    let best: VillagerInstance | null = null
    let bestDist = hitRadius
    for (const v of Object.values(villagers)) {
      const cx = (v.position.x + 0.5) * tileSizePx
      const cy = (v.position.y + 0.5) * tileSizePx
      const dist = Math.hypot(worldPoint.x - cx, worldPoint.y - cy)
      if (dist <= bestDist) {
        best = v
        bestDist = dist
      }
    }
    return best
  }

  destroy() {
    for (const entry of this.sprites.values()) entry.container.destroy(true)
    this.sprites.clear()
    this.ringGraphics.destroy()
    this.nameLabel.destroy()
  }
}
