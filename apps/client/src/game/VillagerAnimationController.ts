import type Phaser from 'phaser'
import type { VillagerFacing, VillagerInstance } from '@langta/shared'

export type VillagerActionState =
  | 'IDLE'
  | 'WALKING'
  | 'CARRYING'
  | 'BUILDING'
  | 'CHOPPING_WOOD'
  | 'MINING'
  | 'DIGGING'
  | 'PLANTING'
  | 'WATERING'
  | 'HARVESTING'
  | 'FISHING'
  | 'FEEDING_ANIMALS'
  | 'COOKING'
  | 'CRAFTING'
  | 'EATING'
  | 'DRINKING'
  | 'RESTING'
  | 'SLEEPING'
  | 'CELEBRATING'

export interface ActionSheetSpec {
  textureKey: string
  frameRate: number
  originY: number
  displayWidth: number
  displayHeight: number
  directions: Record<VillagerFacing, [number, number]>
}

export interface ResolvedVillagerAnim {
  action: VillagerActionState
  facing: VillagerFacing
  animKey: string | null
  textureKey: string
  staticFrame?: number
  originY: number
  displayWidth: number
  displayHeight: number
  isFallback: boolean
}

const DEFAULT_WALK_SPEC: ActionSheetSpec = {
  textureKey: 'villager_farmer_walk',
  frameRate: 8,
  originY: 0.9,
  displayWidth: 30,
  displayHeight: 45,
  directions: {
    south: [0, 3],
    west: [4, 7],
    east: [8, 11],
    north: [12, 15],
  },
}

const DEFAULT_BUILD_SPEC: ActionSheetSpec = {
  textureKey: 'villager_farmer_build',
  frameRate: 5,
  originY: 0.9,
  displayWidth: 32,
  displayHeight: 48,
  directions: {
    south: [0, 3],
    west: [4, 7],
    east: [8, 11],
    north: [12, 15],
  },
}

/**
 * Extensible Animation Controller & Registry for Villager HD Spritesheets.
 * Currently backed by real spritesheets for WALKING (8 FPS) and BUILDING (5 FPS).
 * All other action states resolve cleanly to documented fallbacks until their dedicated sheets arrive.
 */
export class VillagerAnimationController {
  private readonly scene: Phaser.Scene
  private readonly registry = new Map<VillagerActionState, ActionSheetSpec>()

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.registerActionSpritesheet('WALKING', DEFAULT_WALK_SPEC)
    this.registerActionSpritesheet('BUILDING', DEFAULT_BUILD_SPEC)
  }

  /**
   * Registers a 4-direction spritesheet for any VillagerActionState without modifying VillagerRenderer.
   */
  public registerActionSpritesheet(
    action: VillagerActionState,
    spec: ActionSheetSpec,
  ) {
    this.registry.set(action, spec)
    if (!this.hasTexture(spec.textureKey)) return

    for (const dir of ['south', 'west', 'east', 'north'] as const) {
      const [start, end] = spec.directions[dir]
      const key = `${spec.textureKey}_${dir}`
      if (!this.scene.anims.exists(key)) {
        this.scene.anims.create({
          key,
          frames: this.scene.anims.generateFrameNumbers(spec.textureKey, {
            start,
            end,
          }),
          frameRate: spec.frameRate,
          repeat: -1,
        })
      }
    }
  }

  private hasTexture(key: string): boolean {
    return (
      this.scene.textures.exists(key) &&
      this.scene.textures.get(key).key !== '__MISSING'
    )
  }

  /**
   * Maps authoritative simulation villager state & movement into a canonical VillagerActionState.
   * Guarantees BUILDING hammering only triggers when actually contributing construction work
   * (never while walking to site or waiting for materials).
   */
  public resolveActionState(villager: VillagerInstance): VillagerActionState {
    const isMoving = villager.movement.status === 'MOVING'

    if (isMoving) {
      return villager.state === 'TRANSPORTING' ? 'CARRYING' : 'WALKING'
    }

    switch (villager.state) {
      case 'BUILDING':
        return 'BUILDING'
      case 'WORKING': {
        if (villager.occupationId === 'builder') return 'BUILDING'
        if (villager.occupationId === 'woodcutter') return 'CHOPPING_WOOD'
        if (villager.occupationId === 'farmer') return 'HARVESTING'
        if (villager.occupationId === 'fisher') return 'FISHING'
        if (villager.occupationId === 'herder') return 'FEEDING_ANIMALS'
        if (villager.occupationId === 'cook') return 'COOKING'
        return 'CRAFTING'
      }
      case 'TRANSPORTING':
        return 'CARRYING'
      case 'EATING':
        return 'EATING'
      case 'RESTING':
        return 'RESTING'
      case 'SLEEPING':
        return 'SLEEPING'
      default:
        return 'IDLE'
    }
  }

  /**
   * Computes facing direction from an actual movement displacement vector when moving,
   * otherwise uses authoritative villager.facing.
   */
  public resolveFacing(
    villager: VillagerInstance,
    dx: number,
    dy: number,
  ): VillagerFacing {
    if (Math.hypot(dx, dy) > 0.25) {
      if (Math.abs(dx) >= Math.abs(dy)) {
        return dx < 0 ? 'west' : 'east'
      }
      return dy < 0 ? 'north' : 'south'
    }
    return villager.facing
  }

  /**
   * Resolves the exact Phaser texture/animation to play for a villager.
   * Uses real sheets for WALKING and BUILDING; gracefully falls back to walk-frame-0 (directional idle)
   * or static farmer sprite for states that don't yet have dedicated sheets.
   */
  public resolvePlayback(
    villager: VillagerInstance,
    dx: number,
    dy: number,
  ): ResolvedVillagerAnim {
    const action = this.resolveActionState(villager)
    const facing = this.resolveFacing(villager, dx, dy)

    // 1. Direct registered spritesheet (WALKING, BUILDING, or any future registered sheet)
    const direct = this.registry.get(action)
    if (direct && this.hasTexture(direct.textureKey)) {
      const animKey = `${direct.textureKey}_${facing}`
      if (this.scene.anims.exists(animKey)) {
        return {
          action,
          facing,
          animKey,
          textureKey: direct.textureKey,
          originY: direct.originY,
          displayWidth: direct.displayWidth,
          displayHeight: direct.displayHeight,
          isFallback: false,
        }
      }
    }

    // 2. Fallback for CARRYING while moving -> reuse WALKING animation smoothly
    const walkSpec = this.registry.get('WALKING')
    if (
      action === 'CARRYING' &&
      villager.movement.status === 'MOVING' &&
      walkSpec &&
      this.hasTexture(walkSpec.textureKey)
    ) {
      return {
        action,
        facing,
        animKey: `${walkSpec.textureKey}_${facing}`,
        textureKey: walkSpec.textureKey,
        originY: walkSpec.originY,
        displayWidth: walkSpec.displayWidth,
        displayHeight: walkSpec.displayHeight,
        isFallback: true,
      }
    }

    // 3. Fallback for IDLE & non-building static states -> directional frame 0 of walk sheet
    // (guarantees 100% consistent character scale & foot anchor with WALKING!)
    if (walkSpec && this.hasTexture(walkSpec.textureKey)) {
      const [firstFrame] = walkSpec.directions[facing]
      return {
        action,
        facing,
        animKey: null,
        textureKey: walkSpec.textureKey,
        staticFrame: firstFrame,
        originY: walkSpec.originY,
        displayWidth: walkSpec.displayWidth,
        displayHeight: walkSpec.displayHeight,
        isFallback: true,
      }
    }

    // 4. Final fallback -> static prototype farmer sprite
    return {
      action,
      facing,
      animKey: null,
      textureKey: 'villager_farmer_base',
      originY: 0.94,
      displayWidth: 28,
      displayHeight: 42,
      isFallback: true,
    }
  }
}
