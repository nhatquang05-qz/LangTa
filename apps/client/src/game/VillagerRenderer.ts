import type Phaser from 'phaser'
import { registry } from '@langta/game-data'
import type {
  VillagerFacing,
  VillagerId,
  VillagerInstance,
  WorldPosition,
} from '@langta/shared'

export type VillagerAnimationKey =
  | 'idle_north'
  | 'idle_south'
  | 'idle_east'
  | 'idle_west'
  | 'walk_north'
  | 'walk_south'
  | 'walk_east'
  | 'walk_west'
  | 'work_north'
  | 'work_south'
  | 'work_east'
  | 'work_west'

function hexToNumber(hex: string): number {
  return Number.parseInt(hex.replace('#', ''), 16)
}

export function resolveAnimationKey(
  facing: VillagerFacing,
  isMoving: boolean,
  isWorking = false,
): VillagerAnimationKey {
  const prefix = isWorking ? 'work' : isMoving ? 'walk' : 'idle'
  return `${prefix}_${facing}` as VillagerAnimationKey
}

// Procedural 4-direction idle + 4-frame walk + 4-frame construction work drawing.
function drawVillagerGraphic(
  g: Phaser.GameObjects.Graphics,
  villager: VillagerInstance,
  animFrame: number,
  isMoving: boolean,
  isWorking: boolean,
) {
  g.clear()
  const skin = hexToNumber(villager.appearance.skinTone)
  const cloth = hexToNumber(villager.appearance.clothingColor)
  const hair = hexToNumber(villager.appearance.hairColor)
  const facing = villager.facing

  // 4-frame stride offsets: [0, +1, 0, -1]
  const stridePattern = [0, 1.8, 0, -1.8]
  const stride = isMoving && !isWorking ? stridePattern[animFrame % 4] : 0
  const bodyBob =
    isMoving && !isWorking
      ? animFrame % 2 === 1
        ? -1.1
        : 0
      : isWorking
        ? animFrame % 2 === 1
          ? -0.8
          : 0.4
        : 0

  // Ground shadow
  g.fillStyle(0x1b291e, 0.32).fillEllipse(0, 8, 16, 6)

  // Legs / trousers animated by facing and stride frame
  g.fillStyle(0x36322d, 1)
  if (facing === 'east' || facing === 'west') {
    g.fillRect(-2.5 + stride, 2, 3, 6)
    g.fillRect(-0.5 - stride, 2, 3, 6)
  } else {
    g.fillRect(-4, 2 + Math.max(0, stride * 0.5), 3, 6 - Math.abs(stride) * 0.3)
    g.fillRect(1, 2 + Math.max(0, -stride * 0.5), 3, 6 - Math.abs(stride) * 0.3)
  }

  // Torso (áo nâu / áo bà ba)
  const torsoWidth = facing === 'east' || facing === 'west' ? 8 : 10
  g.fillStyle(cloth, 1).fillRoundedRect(
    -torsoWidth / 2,
    -5 + bodyBob,
    torsoWidth,
    9,
    2,
  )

  // Subtle arm swing when walking
  if (isMoving) {
    g.fillStyle(cloth, 0.9)
    if (facing === 'east' || facing === 'west') {
      g.fillRect(-1.5 - stride * 0.8, -3 + bodyBob, 3, 5)
    } else {
      g.fillRect(-6.2, -4 + bodyBob - stride * 0.5, 2, 5)
      g.fillRect(4.2, -4 + bodyBob + stride * 0.5, 2, 5)
    }
  }

  // Optional khăn rằn scarf accent
  if (villager.appearance.accessory === 'khan_ran_neck') {
    g.fillStyle(0xf2efe4, 0.9).fillRect(
      -torsoWidth / 2 + 1,
      -5 + bodyBob,
      torsoWidth - 2,
      2,
    )
  }

  // Head
  g.fillStyle(skin, 1).fillCircle(0, -9 + bodyBob, 4.2)

  // Hair & headwear
  if (villager.appearance.headwear === 'non_la') {
    g.fillStyle(0xe5d093, 1).fillTriangle(
      -8,
      -11 + bodyBob,
      8,
      -11 + bodyBob,
      0,
      -17 + bodyBob,
    )
    g.lineStyle(1, 0x9b8248, 1).strokeTriangle(
      -8,
      -11 + bodyBob,
      8,
      -11 + bodyBob,
      0,
      -17 + bodyBob,
    )
  } else if (
    villager.appearance.headwear === 'khan_ran' ||
    villager.appearance.headwear === 'khan_doi_dau'
  ) {
    g.fillStyle(hair, 1).fillCircle(0, -11 + bodyBob, 4)
    g.fillStyle(
      villager.appearance.headwear === 'khan_ran' ? 0x2c2b28 : 0x7d4c3b,
      1,
    ).fillRect(-4.5, -13 + bodyBob, 9, 2.5)
  } else {
    g.fillStyle(hair, 1).fillCircle(0, -10.5 + bodyBob, 4)
  }

  // Directional eyes
  g.fillStyle(0x1f1a17, 1)
  if (facing === 'south') {
    g.fillRect(-2, -9.5 + bodyBob, 1, 1.2)
    g.fillRect(1, -9.5 + bodyBob, 1, 1.2)
  } else if (facing === 'east') {
    g.fillRect(1.5, -9.5 + bodyBob, 1.2, 1.2)
  } else if (facing === 'west') {
    g.fillRect(-2.7, -9.5 + bodyBob, 1.2, 1.2)
  }

  // Procedural construction hammer swing & small work indicator when BUILDING/WORKING
  if (isWorking) {
    const raised = animFrame % 2 === 1
    const toolX = facing === 'west' ? -7 : 5
    const toolY = raised ? -10 : -3
    g.fillStyle(0x8c5a2b, 1).fillRect(toolX, toolY, 2, 7)
    g.fillStyle(0x6c757d, 1).fillRect(toolX - 1.5, toolY - 2, 5, 3)
    if (!raised) {
      g.fillStyle(0xffe066, 0.9).fillCircle(toolX + 2, toolY + 1, 1.8)
    }
  }

  // Carried cargo bundle placeholder when TRANSPORTING
  if (villager.state === 'TRANSPORTING') {
    const cargoX = facing === 'west' ? -7 : facing === 'east' ? 3 : -3
    g.fillStyle(0xb88246, 1).fillRoundedRect(cargoX, -4 + bodyBob, 6, 5, 1)
    g.lineStyle(1, 0x6e4720, 1).strokeRoundedRect(cargoX, -4 + bodyBob, 6, 5, 1)
  }
}

interface VillagerSpriteEntry {
  container: Phaser.GameObjects.Container
  g: Phaser.GameObjects.Graphics
  hdSprite?: Phaser.GameObjects.Image
  villager: VillagerInstance
  prevWorldX: number
  prevWorldY: number
  targetWorldX: number
  targetWorldY: number
  renderX: number
  renderY: number
  interpProgress: number
  phase: number
  animKey: VillagerAnimationKey
  walkFrame: number
  walkTimerSec: number
  visualSignature: string
}

export class VillagerRenderer {
  private readonly scene: Phaser.Scene
  private readonly sprites = new Map<VillagerId, VillagerSpriteEntry>()
  private readonly ringGraphics: Phaser.GameObjects.Graphics
  private readonly nameLabel: Phaser.GameObjects.Text
  private elapsedSec = 0
  private lastTileSizePx = 32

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
    this.lastTileSizePx = tileSizePx
    const activeIds = new Set(Object.keys(villagers))
    for (const [id, entry] of this.sprites.entries()) {
      if (!activeIds.has(id)) {
        entry.container.destroy(true)
        this.sprites.delete(id)
      }
    }

    let index = 0
    for (const villager of Object.values(villagers)) {
      const lx = villager.movement.logicalPosition.x
      const ly = villager.movement.logicalPosition.y
      const targetWorldX = (lx + 0.5) * tileSizePx
      const targetWorldY = (ly + 0.55) * tileSizePx
      const isWorking =
        villager.state === 'BUILDING' || villager.state === 'WORKING'
      const isMoving = villager.movement.status === 'MOVING' && !isWorking
      const animKey = resolveAnimationKey(villager.facing, isMoving, isWorking)
      const visualSignature = `${animKey}:${villager.appearance.spriteKey}:${villager.appearance.clothingColor}:${villager.appearance.skinTone}:${tileSizePx}`

      const existing = this.sprites.get(villager.id)
      if (existing) {
        existing.villager = villager
        const distSq =
          (targetWorldX - existing.targetWorldX) ** 2 +
          (targetWorldY - existing.targetWorldY) ** 2
        if (distSq > 0.001) {
          existing.prevWorldX = existing.renderX
          existing.prevWorldY = existing.renderY
          existing.targetWorldX = targetWorldX
          existing.targetWorldY = targetWorldY
          // Large teleport (e.g. world reset) snaps immediately.
          existing.interpProgress = distSq > (tileSizePx * 4) ** 2 ? 1 : 0
        }
        if (existing.visualSignature !== visualSignature) {
          existing.animKey = animKey
          existing.visualSignature = visualSignature
          if (!isMoving && !isWorking) existing.walkFrame = 0
          if (existing.hdSprite) {
            existing.hdSprite.setFlipX(villager.facing === 'west')
          } else {
            drawVillagerGraphic(
              existing.g,
              villager,
              existing.walkFrame,
              isMoving,
              isWorking,
            )
          }
        }
      } else {
        const g = this.scene.add.graphics()
        const hasHD =
          this.scene.textures.exists('villager_farmer_base') &&
          this.scene.textures.get('villager_farmer_base').key !== '__MISSING'
        let hdSprite: Phaser.GameObjects.Image | undefined
        const children: Phaser.GameObjects.GameObject[] = [g]
        if (hasHD) {
          // Soft ground shadow underneath prototype HD villager sprite
          g.fillStyle(0x182b1c, 0.3).fillEllipse(0, 8, 18, 7)
          hdSprite = this.scene.add
            .image(0, 8, 'villager_farmer_base')
            .setOrigin(0.5, 0.94)
            .setDisplaySize(28, 42)
            .setFlipX(villager.facing === 'west')
          children.push(hdSprite)
        } else {
          drawVillagerGraphic(g, villager, 0, isMoving, isWorking)
        }
        const container = this.scene.add.container(
          targetWorldX,
          targetWorldY,
          children,
        )
        container.setDepth(2 + (ly + 0.85) * 0.01)
        this.sprites.set(villager.id, {
          container,
          g,
          hdSprite,
          villager,
          prevWorldX: targetWorldX,
          prevWorldY: targetWorldY,
          targetWorldX,
          targetWorldY,
          renderX: targetWorldX,
          renderY: targetWorldY,
          interpProgress: 1,
          phase: index * 1.15,
          animKey,
          walkFrame: 0,
          walkTimerSec: 0,
          visualSignature,
        })
      }
      index++
    }
  }

  // Smooth visual interpolation + procedural 4-frame walking animation.
  // Never alters authoritative simulation positions.
  updateAnimation(deltaMs: number, paused: boolean, gameSpeed: number) {
    const dtSec = Math.min(deltaMs / 1000, 0.1)
    if (!paused) {
      this.elapsedSec += dtSec
    }

    const interpDurationSec = Math.max(0.08, 0.9 / Math.max(1, gameSpeed))
    const frameIntervalSec = Math.max(
      0.06,
      0.18 / Math.sqrt(Math.max(1, gameSpeed)),
    )

    for (const entry of this.sprites.values()) {
      const isWorking =
        entry.villager.state === 'BUILDING' ||
        entry.villager.state === 'WORKING'
      const isMoving = entry.villager.movement.status === 'MOVING' && !isWorking

      if (!paused && entry.interpProgress < 1) {
        entry.interpProgress = Math.min(
          1,
          entry.interpProgress + dtSec / interpDurationSec,
        )
        entry.renderX =
          entry.prevWorldX +
          (entry.targetWorldX - entry.prevWorldX) * entry.interpProgress
        entry.renderY =
          entry.prevWorldY +
          (entry.targetWorldY - entry.prevWorldY) * entry.interpProgress
      } else if (entry.interpProgress >= 1) {
        entry.renderX = entry.targetWorldX
        entry.renderY = entry.targetWorldY
      }

      if (!entry.hdSprite) {
        if ((isMoving || isWorking) && !paused) {
          entry.walkTimerSec += dtSec
          if (entry.walkTimerSec >= frameIntervalSec) {
            entry.walkTimerSec -= frameIntervalSec
            entry.walkFrame = (entry.walkFrame + 1) % 4
            drawVillagerGraphic(
              entry.g,
              entry.villager,
              entry.walkFrame,
              isMoving,
              isWorking,
            )
          }
        } else if (!isMoving && !isWorking && entry.walkFrame !== 0) {
          entry.walkFrame = 0
          drawVillagerGraphic(entry.g, entry.villager, 0, false, false)
        }
      }

      const idleBob =
        !entry.hdSprite && !isMoving && !isWorking && !paused
          ? Math.sin(this.elapsedSec * 2.4 + entry.phase) * 0.8
          : 0
      entry.container.setPosition(entry.renderX, entry.renderY + idleBob)
      // Unified Y-depth with BuildingRenderer (2 + groundTileY * 0.01) so villagers pass cleanly behind/in front of roofs
      entry.container.setDepth(
        2 + (entry.renderY / this.lastTileSizePx + 0.35) * 0.01,
      )
    }
  }

  getVisualWorldPosition(
    villager: VillagerInstance,
    tileSizePx: number,
  ): WorldPosition {
    const entry = this.sprites.get(villager.id)
    if (entry) {
      return { x: entry.renderX, y: entry.renderY }
    }
    return {
      x: (villager.movement.logicalPosition.x + 0.5) * tileSizePx,
      y: (villager.movement.logicalPosition.y + 0.55) * tileSizePx,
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
      const pos = this.getVisualWorldPosition(v, tileSizePx)
      this.ringGraphics
        .lineStyle(width, color, alpha)
        .strokeEllipse(pos.x, pos.y + 7, 22, 10)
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
      const pos = this.getVisualWorldPosition(labelTarget, tileSizePx)
      this.nameLabel
        .setText(`${labelTarget.fullName} · ${occName}`)
        .setPosition(pos.x, pos.y - 18)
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
      const pos = this.getVisualWorldPosition(v, tileSizePx)
      const dist = Math.hypot(worldPoint.x - pos.x, worldPoint.y - pos.y)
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
