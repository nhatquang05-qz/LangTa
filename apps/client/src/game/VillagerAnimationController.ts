import type Phaser from 'phaser'
import type {
  TilePosition,
  VillagerFacing,
  VillagerInstance,
  VillageState,
} from '@langta/shared'
import {
  getVillagerAnimationDefinition,
  registerAllVillagerAnimations,
  type ActionEffectType,
  type VillagerActionState,
} from './VillagerAnimationRegistry'

export type { VillagerActionState }

export interface ResolvedVillagerPlayback {
  action: VillagerActionState
  resolvedAction: VillagerActionState
  facing: VillagerFacing
  animKey: string | null
  textureKey: string
  staticFrame?: number
  originX: number
  originY: number
  displayWidth: number
  displayHeight: number
  isFallback: boolean
  effectType: ActionEffectType
  impactFrameIndex?: number
  playbackTimeScale: number
}

/**
 * Authoritative Villager Animation Controller.
 * Maps real VillageState (needs, tasks, jobs, movement, cargo, festivals) into canonical
 * animation states following strict 8-tier priority, target-aware facing, and zero-restart playback.
 * Never mutates simulation state.
 */
export class VillagerAnimationController {
  private readonly scene: Phaser.Scene

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    registerAllVillagerAnimations(scene)
  }

  private hasTexture(key: string): boolean {
    return (
      this.scene.textures.exists(key) &&
      this.scene.textures.get(key).key !== '__MISSING'
    )
  }

  /**
   * Resolves the villager's real cargo presence from VillageState personal inventory.
   */
  public hasCargo(
    villager: VillagerInstance,
    village?: VillageState | null,
  ): boolean {
    if (villager.state === 'TRANSPORTING') return true
    if (!village) return false
    const personalInv = village.inventories?.[`villager_${villager.id}`]
    if (personalInv) {
      for (const qty of Object.values(personalInv.items)) {
        if ((qty ?? 0) > 0) return true
      }
    }
    return false
  }

  /**
   * Finds the world tile target the villager is currently working on so they face it naturally.
   */
  public resolveActionTargetTile(
    villager: VillagerInstance,
    village?: VillageState | null,
  ): TilePosition | null {
    if (!village || !villager.currentJobId) return null
    const job = village.jobs[villager.currentJobId]
    if (!job) return null
    const target = job.target
    if (target.kind === 'natural_object' || target.kind === 'deposit') {
      return target.tile
    }
    const b = village.buildings[target.buildingId]
    if (b) return { x: b.x + 1, y: b.y + 1 }
    return null
  }

  /**
   * 8-Tier Animation Priority Resolution:
   * 1. SLEEP
   * 2. EAT / DRINK
   * 3. REST
   * 4. Active Work (BUILD, CHOP, MINE, DIG, PLANT, WATER, HARVEST, FISH, FEED, COOK)
   * 5. Moving with cargo (CARRY)
   * 6. Moving without cargo (WALK)
   * 7. CELEBRATE (active village festival while idle)
   * 8. IDLE
   */
  public resolveActionState(
    villager: VillagerInstance,
    village?: VillageState | null,
  ): VillagerActionState {
    // 1. Sleeping (never overridden by cargo)
    if (villager.state === 'SLEEPING') return 'SLEEP'

    // 2. Eating or Drinking
    if (villager.state === 'EATING') {
      return villager.needs.thirst < villager.needs.hunger ? 'DRINK' : 'EAT'
    }

    // 3. Resting
    if (villager.state === 'RESTING') return 'REST'

    const isMoving = villager.movement.status === 'MOVING'

    // 4. Active Work (ONLY when NOT moving and task is IN_PROGRESS at a valid WorkPoint)
    if (
      !isMoving &&
      (villager.state === 'BUILDING' ||
        villager.state === 'WORKING' ||
        villager.state === 'GATHERING')
    ) {
      const job =
        village && villager.currentJobId
          ? village.jobs[villager.currentJobId]
          : undefined
      const task =
        village && villager.currentTaskId
          ? village.tasks[villager.currentTaskId]
          : undefined

      // If assigned to a job whose task is not yet IN_PROGRESS (e.g. waiting/travelling), stay IDLE.
      if (task && task.status !== 'IN_PROGRESS') {
        return 'IDLE'
      }

      // Direct subTaskKind synchronization (authoritative for all workplace tasks)
      if (task?.subTaskKind) {
        switch (task.subTaskKind) {
          case 'PREPARE_SOIL':
            return 'DIG'
          case 'PLANT_CROP':
          case 'FERTILIZE_CROP':
            return 'PLANT'
          case 'WATER_CROP':
            return 'WATER'
          case 'HARVEST_CROP':
          case 'COLLECT_ANIMAL':
            return 'HARVEST'
          case 'FEED_ANIMALS':
          case 'FEED_POND':
            return 'FEED'
          case 'HARVEST_POND':
            return 'FISH'
          case 'PRODUCE_BATCH':
            if (job?.type === 'cooking') return 'COOK'
            return 'BUILD'
          case 'BUILD_STRUCTURE':
            break
        }
      }

      // Construction: only play BUILD when actively contributing work (not paused/waiting materials)
      if (
        villager.state === 'BUILDING' ||
        job?.category === 'construction' ||
        job?.target.kind === 'construction_site'
      ) {
        const site =
          village && job?.target.kind === 'construction_site'
            ? village.constructionSites[job.target.siteId]
            : undefined
        if (
          !site ||
          (site.status !== 'PAUSED' && site.status !== 'WAITING_MATERIALS')
        ) {
          return 'BUILD'
        }
        return 'IDLE'
      }

      // Gathering tasks: distinguish CHOP vs MINE vs DIG by target resource/object
      if (
        job?.category === 'gathering' ||
        job?.target.kind === 'natural_object' ||
        job?.target.kind === 'deposit'
      ) {
        if (job?.target.kind === 'natural_object' && village) {
          const natObj = village.world.objects[job.target.objectId]
          if (natObj?.assetKey === 'tree' || natObj?.assetKey === 'bamboo') {
            return 'CHOP'
          }
          if (natObj?.assetKey === 'boulder' || natObj?.assetKey === 'pebble') {
            return 'MINE'
          }
        }
        if (job?.target.kind === 'deposit') {
          if (
            job.target.resourceId === 'stone' ||
            job.target.resourceId === 'iron_ore' ||
            job.target.resourceId === 'coal'
          ) {
            return 'MINE'
          }
          return 'DIG'
        }
        return 'DIG'
      }

      // Farming fallback (look up farm by buildingId cleanly)
      if (job?.category === 'farming' && job.target.kind === 'building') {
        const bid = job.target.buildingId
        const farm = village
          ? Object.values(village.farms).find((f) => f.buildingId === bid)
          : undefined
        if (farm?.state === 'READY_TO_HARVEST') return 'HARVEST'
        if (farm?.state === 'GROWING' || farm?.state === 'PLANTED') {
          return 'WATER'
        }
        if (farm?.state === 'EMPTY' || farm?.state === 'PREPARING_SOIL') {
          return 'DIG'
        }
        return 'PLANT'
      }

      if (job?.type === 'cooking') return 'COOK'
      if (job?.type === 'fishing') return 'FISH'
      if (job?.type === 'animal_care') return 'FEED'
      return 'IDLE'
    }

    // 5 & 6. Moving (with cargo -> CARRY, without cargo -> WALK)
    if (isMoving) {
      return this.hasCargo(villager, village) ? 'CARRY' : 'WALK'
    }

    // 7. Celebrating during an active village festival
    if (village?.culture?.activeFestival) {
      return 'CELEBRATE'
    }

    // 8. Default Idle
    return 'IDLE'
  }

  /**
   * Determines facing direction without floating-point jitter:
   * - While moving: follows displacement vector `(dx, dy)`
   * - While working: faces toward `actionTargetTile`
   * - While idle: preserves `previousFacing` / `villager.facing`
   */
  public resolveFacing(
    villager: VillagerInstance,
    action: VillagerActionState,
    dx: number,
    dy: number,
    previousFacing: VillagerFacing,
    village?: VillageState | null,
  ): VillagerFacing {
    if (action === 'WALK' || action === 'CARRY') {
      if (Math.hypot(dx, dy) > 0.35) {
        if (Math.abs(dx) >= Math.abs(dy)) {
          return dx < 0 ? 'west' : 'east'
        }
        return dy < 0 ? 'north' : 'south'
      }
      return previousFacing
    }

    if (
      action !== 'IDLE' &&
      action !== 'SLEEP' &&
      action !== 'REST' &&
      action !== 'CELEBRATE'
    ) {
      const target = this.resolveActionTargetTile(villager, village)
      if (target) {
        const tx = target.x - villager.movement.logicalPosition.x
        const ty = target.y - villager.movement.logicalPosition.y
        if (Math.hypot(tx, ty) > 0.15) {
          if (Math.abs(tx) >= Math.abs(ty)) {
            return tx < 0 ? 'west' : 'east'
          }
          return ty < 0 ? 'north' : 'south'
        }
      }
    }

    return villager.facing || previousFacing
  }

  /**
   * Resolves final playback parameters (with clean fallback chain if an action has no verified sheet).
   */
  public resolvePlayback(
    villager: VillagerInstance,
    dx: number,
    dy: number,
    previousFacing: VillagerFacing,
    village?: VillageState | null,
  ): ResolvedVillagerPlayback {
    const action = this.resolveActionState(villager, village)
    const facing = this.resolveFacing(
      villager,
      action,
      dx,
      dy,
      previousFacing,
      village,
    )
    const primaryDef = getVillagerAnimationDefinition(action)

    // Walk/Carry speed-matched playback scaling (presentation-only, never alters gameplay speed)
    const speedRatio =
      action === 'WALK' || action === 'CARRY'
        ? Math.max(
            0.85,
            Math.min(1.25, (villager.movement.baseSpeed || 1.6) / 1.6),
          )
        : 1

    let currentDef = primaryDef
    let isFallback = false
    for (let hop = 0; hop < 3; hop++) {
      if (currentDef.assetPath && this.hasTexture(currentDef.textureKey)) {
        const animKey = `${currentDef.textureKey}_${facing}`
        if (this.scene.anims.exists(animKey)) {
          return {
            action,
            resolvedAction: currentDef.id,
            facing,
            animKey,
            textureKey: currentDef.textureKey,
            originX: currentDef.originX,
            originY: currentDef.originY,
            displayWidth: currentDef.displayWidth,
            displayHeight: currentDef.displayHeight,
            isFallback,
            effectType: primaryDef.effectType,
            impactFrameIndex:
              primaryDef.impactFrameIndex ?? currentDef.impactFrameIndex,
            playbackTimeScale: speedRatio,
          }
        }
      }
      if (currentDef.fallbackAction === currentDef.id) break
      currentDef = getVillagerAnimationDefinition(currentDef.fallbackAction)
      isFallback = true
    }

    return {
      action,
      resolvedAction: 'IDLE',
      facing,
      animKey: null,
      textureKey: 'villager_farmer_base',
      originX: 0.5,
      originY: 0.94,
      displayWidth: 28,
      displayHeight: 42,
      isFallback: true,
      effectType: primaryDef.effectType,
      playbackTimeScale: 1,
    }
  }
}
