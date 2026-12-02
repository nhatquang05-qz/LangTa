import type Phaser from 'phaser'
import { registry } from '@langta/game-data'
import type {
  VillagerFacing,
  VillagerId,
  VillagerInstance,
  VillageState,
  WorldPosition,
} from '@langta/shared'
import { VillagerAnimationController } from './VillagerAnimationController'
import type { ActionEffectType } from './VillagerAnimationRegistry'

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
  hdSprite?: Phaser.GameObjects.Sprite
  villager: VillagerInstance
  prevWorldX: number
  prevWorldY: number
  targetWorldX: number
  targetWorldY: number
  renderX: number
  renderY: number
  interpProgress: number
  phase: number
  idlePhaseIndex: number
  lastFacing: VillagerFacing
  animKey: VillagerAnimationKey
  walkFrame: number
  walkTimerSec: number
  visualSignature: string
  lastImpactFrame: number
}

interface ActionParticle {
  x: number
  y: number
  vx: number
  vy: number
  gravity: number
  age: number
  maxAge: number
  size: number
  color: number
  ring?: boolean
}

const MAX_ACTION_PARTICLES = 90

export class VillagerRenderer {
  private readonly scene: Phaser.Scene
  private readonly animController: VillagerAnimationController
  private readonly sprites = new Map<VillagerId, VillagerSpriteEntry>()
  private readonly ringGraphics: Phaser.GameObjects.Graphics
  private readonly effectGraphics: Phaser.GameObjects.Graphics
  private readonly nameLabel: Phaser.GameObjects.Text
  private readonly particles: ActionParticle[] = []
  private lastVillage: VillageState | null = null
  private elapsedSec = 0
  private lastTileSizePx = 32

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.animController = new VillagerAnimationController(scene)
    this.ringGraphics = scene.add.graphics().setDepth(13)
    this.effectGraphics = scene.add.graphics().setDepth(14)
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

  private spawnActionEffect(effect: ActionEffectType, x: number, y: number) {
    if (!effect || this.particles.length >= MAX_ACTION_PARTICLES) return

    if (effect === 'fishing_ripples') {
      this.particles.push({
        x,
        y: y + 6,
        vx: 0,
        vy: 0,
        gravity: 0,
        age: 0,
        maxAge: 0.7,
        size: 4,
        color: 0xd9f5f0,
        ring: true,
      })
      return
    }

    const palette: Record<Exclude<ActionEffectType, null>, [number, number]> = {
      wood_chips: [0xd9b37c, 0x9b6b3b],
      stone_chips: [0xc5ccc8, 0x7c8682],
      construction_dust: [0xe7d2a8, 0xc4955c],
      soil_particles: [0x9d7448, 0x6c4d2e],
      water_droplets: [0x8cd3f5, 0xcff0ff],
      harvest_sparkle: [0xffe47a, 0xfff5c0],
      fishing_ripples: [0xd9f5f0, 0x8cd3f5],
      cooking_steam: [0xf7f5ef, 0xdedbd2],
      festival_confetti: [0xf05d5e, 0xffd166],
    }
    const [c1, c2] = palette[effect]
    const rising = effect === 'cooking_steam' || effect === 'harvest_sparkle'
    const count = rising ? 2 : 4
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7
      const speed = rising ? 8 + Math.random() * 10 : 14 + Math.random() * 20
      this.particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y - (rising ? 10 : 4) + (Math.random() - 0.5) * 4,
        vx: rising ? (Math.random() - 0.5) * 8 : Math.cos(angle) * speed,
        vy: rising ? -(12 + Math.random() * 10) : Math.sin(angle) * speed - 6,
        gravity: rising ? -4 : 46,
        age: 0,
        maxAge: rising ? 0.65 : 0.36 + Math.random() * 0.18,
        size: rising ? 2.4 + Math.random() * 1.6 : 1.7 + Math.random() * 1.2,
        color: i % 2 === 0 ? c1 : c2,
      })
    }
  }

  private applyHDSpritePlayback(
    entry: VillagerSpriteEntry,
    paused: boolean,
    inViewport: boolean,
  ) {
    const sprite = entry.hdSprite
    if (!sprite) return

    // Indoor sleeping policy: keep sleeping villagers with a home tucked cleanly inside
    if (entry.villager.state === 'SLEEPING' && entry.villager.homeBuildingId) {
      entry.container.setVisible(false)
      return
    }
    entry.container.setVisible(inViewport)
    if (!inViewport) return

    const dx = entry.targetWorldX - entry.prevWorldX
    const dy = entry.targetWorldY - entry.prevWorldY
    const plan = this.animController.resolvePlayback(
      entry.villager,
      dx,
      dy,
      entry.lastFacing,
      this.lastVillage,
    )
    entry.lastFacing = plan.facing

    sprite
      .setOrigin(plan.originX, plan.originY)
      .setDisplaySize(plan.displayWidth, plan.displayHeight)
      .setFlipX(false)

    if (plan.animKey) {
      if (sprite.anims.currentAnim?.key !== plan.animKey) {
        sprite.play(
          {
            key: plan.animKey,
            startFrame:
              plan.resolvedAction === 'IDLE' ? entry.idlePhaseIndex : 0,
          },
          true,
        )
      }
      sprite.anims.timeScale = plan.playbackTimeScale
      if (paused) {
        sprite.anims.pause()
      } else if (sprite.anims.isPaused) {
        sprite.anims.resume()
      }

      if (
        !paused &&
        plan.effectType &&
        plan.impactFrameIndex &&
        sprite.anims.currentFrame
      ) {
        const frameIdx = sprite.anims.currentFrame.index
        if (
          frameIdx === plan.impactFrameIndex &&
          entry.lastImpactFrame !== frameIdx
        ) {
          this.spawnActionEffect(plan.effectType, entry.renderX, entry.renderY)
        }
        entry.lastImpactFrame = frameIdx
      } else {
        entry.lastImpactFrame = -1
      }
    } else {
      if (sprite.anims.isPlaying) {
        sprite.stop()
      }
      if (
        sprite.texture.key !== plan.textureKey ||
        (plan.staticFrame !== undefined &&
          Number(sprite.frame.name) !== plan.staticFrame)
      ) {
        sprite.setTexture(plan.textureKey, plan.staticFrame)
      }
      entry.lastImpactFrame = -1
    }
  }

  syncVillagers(
    villagers: Record<VillagerId, VillagerInstance>,
    tileSizePx: number,
    village?: VillageState | null,
  ) {
    this.lastTileSizePx = tileSizePx
    if (village !== undefined) {
      this.lastVillage = village
    }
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
            this.applyHDSpritePlayback(existing, false, true)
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
        const hasIdleSheet =
          this.scene.textures.exists('villager_farmer_idle') &&
          this.scene.textures.get('villager_farmer_idle').key !== '__MISSING'
        const hasWalkSheet =
          this.scene.textures.exists('villager_farmer_walk') &&
          this.scene.textures.get('villager_farmer_walk').key !== '__MISSING'
        const hasBaseHD =
          this.scene.textures.exists('villager_farmer_base') &&
          this.scene.textures.get('villager_farmer_base').key !== '__MISSING'
        let hdSprite: Phaser.GameObjects.Sprite | undefined
        const children: Phaser.GameObjects.GameObject[] = [g]
        if (hasIdleSheet || hasWalkSheet || hasBaseHD) {
          g.fillStyle(0x182b1c, 0.3).fillEllipse(0, 8, 18, 7)
          const initialTex = hasIdleSheet
            ? 'villager_farmer_idle'
            : hasWalkSheet
              ? 'villager_farmer_walk'
              : 'villager_farmer_base'
          hdSprite = this.scene.add
            .sprite(
              0,
              8,
              initialTex,
              hasIdleSheet || hasWalkSheet ? 0 : undefined,
            )
            .setOrigin(0.5, hasIdleSheet || hasWalkSheet ? 0.91 : 0.94)
            .setDisplaySize(
              hasIdleSheet || hasWalkSheet ? 30 : 28,
              hasIdleSheet || hasWalkSheet ? 45 : 42,
            )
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
        const newEntry: VillagerSpriteEntry = {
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
          idlePhaseIndex: index % 4,
          lastFacing: villager.facing,
          animKey,
          walkFrame: 0,
          walkTimerSec: 0,
          visualSignature,
          lastImpactFrame: -1,
        }
        if (hdSprite) {
          this.applyHDSpritePlayback(newEntry, false, true)
        }
        this.sprites.set(villager.id, newEntry)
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

    const view = this.scene.cameras?.main?.worldView
    const cullMargin = 96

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

      const inViewport =
        !view ||
        view.width <= 0 ||
        (entry.renderX >= view.x - cullMargin &&
          entry.renderX <= view.x + view.width + cullMargin &&
          entry.renderY >= view.y - cullMargin &&
          entry.renderY <= view.y + view.height + cullMargin)

      if (entry.hdSprite) {
        this.applyHDSpritePlayback(entry, paused, inViewport)
      } else {
        entry.container.setVisible(inViewport)
        if (inViewport) {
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

    // Step and draw bounded environmental action particles
    this.effectGraphics.clear()
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      if (!paused) {
        p.age += dtSec
        p.x += p.vx * dtSec
        p.y += p.vy * dtSec
        p.vy += p.gravity * dtSec
      }
      if (p.age >= p.maxAge) {
        this.particles.splice(i, 1)
        continue
      }
      const t = p.age / p.maxAge
      const alpha = Math.max(0, 1 - t)
      if (p.ring) {
        this.effectGraphics
          .lineStyle(1.4, p.color, alpha * 0.75)
          .strokeEllipse(p.x, p.y, p.size + t * 18, (p.size + t * 18) * 0.45)
      } else {
        this.effectGraphics
          .fillStyle(p.color, alpha * 0.85)
          .fillCircle(p.x, p.y, p.size)
      }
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
    this.particles.length = 0
    this.ringGraphics.destroy()
    this.effectGraphics.destroy()
    this.nameLabel.destroy()
  }
}
