import type Phaser from 'phaser'
import type { VillagerFacing } from '@langta/shared'

export type VillagerActionState =
  | 'IDLE'
  | 'WALK'
  | 'CARRY'
  | 'BUILD'
  | 'CHOP'
  | 'MINE'
  | 'DIG'
  | 'PLANT'
  | 'WATER'
  | 'HARVEST'
  | 'FISH'
  | 'FEED'
  | 'COOK'
  | 'EAT'
  | 'DRINK'
  | 'REST'
  | 'SLEEP'
  | 'CELEBRATE'

export type AnimationCategory =
  | 'core'
  | 'gathering'
  | 'farming'
  | 'aquaculture_animal'
  | 'production'
  | 'daily_life'

export type AnimationAvailabilityStatus =
  'INTEGRATED' | 'VERIFIED' | 'FALLBACK' | 'DRAFT' | 'NEEDS_REPLACEMENT'

export type ActionEffectType =
  | 'wood_chips'
  | 'stone_chips'
  | 'construction_dust'
  | 'soil_particles'
  | 'water_droplets'
  | 'harvest_sparkle'
  | 'fishing_ripples'
  | 'cooking_steam'
  | 'festival_confetti'
  | null

export interface VillagerAnimationDefinition {
  id: VillagerActionState
  labelVi: string
  textureKey: string
  assetPath: string | null
  draftAssetPath?: string
  directions: Record<VillagerFacing, [number, number]>
  frameWidth: number
  frameHeight: number
  frameRate: number
  repeat: number
  groundAnchorPixels: { x: number; y: number }
  originX: number
  originY: number
  displayWidth: number
  displayHeight: number
  category: AnimationCategory
  fallbackAction: VillagerActionState
  status: AnimationAvailabilityStatus
  effectType: ActionEffectType
  impactFrameIndex?: number // 1-based Phaser animation frame index for action particle trigger
  qualityNotes: string
}

const STANDARD_4DIR: Record<VillagerFacing, [number, number]> = {
  south: [0, 3],
  west: [4, 7],
  east: [8, 11],
  north: [12, 15],
}

const DEFAULT_ANCHOR = { x: 128, y: 376 }

/**
 * Centralized Villager Animation Registry (18 canonical states).
 * 8 sheets passed the Visual Quality Gate and are VERIFIED/INTEGRATED in runtime.
 * 10 low-res cropped draft sheets are marked NEEDS_REPLACEMENT and routed to clean semantic fallbacks.
 */
const INITIAL_DEFINITIONS: VillagerAnimationDefinition[] = [
  // === 8 VERIFIED & INTEGRATED RUNTIME HD SPRITESHEETS ===
  {
    id: 'IDLE',
    labelVi: 'Đứng nghỉ (Idle)',
    textureKey: 'villager_farmer_idle',
    assetPath: '/assets/villagers/villager_farmer_idle_sheet.webp',
    directions: STANDARD_4DIR,
    frameWidth: 256,
    frameHeight: 384,
    frameRate: 3,
    repeat: -1,
    groundAnchorPixels: DEFAULT_ANCHOR,
    originX: 0.5,
    originY: 0.91,
    displayWidth: 30,
    displayHeight: 45,
    category: 'core',
    fallbackAction: 'IDLE',
    status: 'VERIFIED',
    effectType: null,
    qualityNotes:
      'Passed visual gate: crisp 4 directions, gentle breathing, consistent foot anchor.',
  },
  {
    id: 'WALK',
    labelVi: 'Đi bộ (Walk)',
    textureKey: 'villager_farmer_walk',
    assetPath: '/assets/villagers/villager_farmer_walk_sheet.webp',
    directions: STANDARD_4DIR,
    frameWidth: 256,
    frameHeight: 384,
    frameRate: 8,
    repeat: -1,
    groundAnchorPixels: DEFAULT_ANCHOR,
    originX: 0.5,
    originY: 0.91,
    displayWidth: 30,
    displayHeight: 45,
    category: 'core',
    fallbackAction: 'IDLE',
    status: 'VERIFIED',
    effectType: null,
    qualityNotes:
      'Passed visual gate: crisp 4-direction stride cycle, clean alpha.',
  },
  {
    id: 'CARRY',
    labelVi: 'Vận chuyển hàng (Carry)',
    textureKey: 'villager_farmer_carry',
    assetPath: '/assets/villagers/villager_farmer_carry_sheet.webp',
    directions: STANDARD_4DIR,
    frameWidth: 256,
    frameHeight: 384,
    frameRate: 8,
    repeat: -1,
    groundAnchorPixels: DEFAULT_ANCHOR,
    originX: 0.5,
    originY: 0.91,
    displayWidth: 30,
    displayHeight: 45,
    category: 'core',
    fallbackAction: 'WALK',
    status: 'VERIFIED',
    effectType: null,
    qualityNotes:
      'Passed visual gate: wooden cargo crate built into sprite; no duplicate external box needed.',
  },
  {
    id: 'BUILD',
    labelVi: 'Xây dựng / Đóng búa (Build)',
    textureKey: 'villager_farmer_build',
    assetPath: '/assets/villagers/villager_farmer_build_sheet.webp',
    directions: STANDARD_4DIR,
    frameWidth: 256,
    frameHeight: 384,
    frameRate: 6,
    repeat: -1,
    groundAnchorPixels: DEFAULT_ANCHOR,
    originX: 0.5,
    originY: 0.91,
    displayWidth: 32,
    displayHeight: 48,
    category: 'core',
    fallbackAction: 'IDLE',
    status: 'VERIFIED',
    effectType: 'construction_dust',
    impactFrameIndex: 3,
    qualityNotes:
      'Passed visual gate: 4-dir hammering with carpentry bench; impact spark on frame 3.',
  },
  {
    id: 'CHOP',
    labelVi: 'Chặt cây / Tre (Chop)',
    textureKey: 'villager_farmer_chop',
    assetPath: '/assets/villagers/villager_farmer_chop_sheet.webp',
    directions: STANDARD_4DIR,
    frameWidth: 256,
    frameHeight: 384,
    frameRate: 5,
    repeat: -1,
    groundAnchorPixels: DEFAULT_ANCHOR,
    originX: 0.5,
    originY: 0.91,
    displayWidth: 32,
    displayHeight: 48,
    category: 'gathering',
    fallbackAction: 'IDLE',
    status: 'VERIFIED',
    effectType: 'wood_chips',
    impactFrameIndex: 3,
    qualityNotes: 'Passed visual gate: clean 4-direction axe swing cycle.',
  },
  {
    id: 'MINE',
    labelVi: 'Khai thác đá / Quặng (Mine)',
    textureKey: 'villager_farmer_mine',
    assetPath: '/assets/villagers/villager_farmer_mine_sheet.webp',
    directions: STANDARD_4DIR,
    frameWidth: 256,
    frameHeight: 384,
    frameRate: 5,
    repeat: -1,
    groundAnchorPixels: DEFAULT_ANCHOR,
    originX: 0.5,
    originY: 0.91,
    displayWidth: 32,
    displayHeight: 48,
    category: 'gathering',
    fallbackAction: 'IDLE',
    status: 'VERIFIED',
    effectType: 'stone_chips',
    impactFrameIndex: 4,
    qualityNotes: 'Passed visual gate: clean 4-direction pickaxe swing cycle.',
  },
  {
    id: 'DIG',
    labelVi: 'Cuốc đất / Đào ao (Dig)',
    textureKey: 'villager_farmer_dig',
    assetPath: '/assets/villagers/villager_farmer_dig_sheet.webp',
    directions: STANDARD_4DIR,
    frameWidth: 256,
    frameHeight: 384,
    frameRate: 5,
    repeat: -1,
    groundAnchorPixels: DEFAULT_ANCHOR,
    originX: 0.5,
    originY: 0.91,
    displayWidth: 32,
    displayHeight: 48,
    category: 'gathering',
    fallbackAction: 'IDLE',
    status: 'VERIFIED',
    effectType: 'soil_particles',
    impactFrameIndex: 4,
    qualityNotes: 'Passed visual gate: clean 4-direction hoe digging cycle.',
  },
  {
    id: 'PLANT',
    labelVi: 'Gieo hạt (Plant)',
    textureKey: 'villager_farmer_plant',
    assetPath: '/assets/villagers/villager_farmer_plant_sheet.webp',
    directions: STANDARD_4DIR,
    frameWidth: 256,
    frameHeight: 384,
    frameRate: 5,
    repeat: -1,
    groundAnchorPixels: DEFAULT_ANCHOR,
    originX: 0.5,
    originY: 0.91,
    displayWidth: 30,
    displayHeight: 45,
    category: 'farming',
    fallbackAction: 'IDLE',
    status: 'VERIFIED',
    effectType: 'soil_particles',
    impactFrameIndex: 3,
    qualityNotes:
      'Passed visual gate: clean 4-direction seed pouch & scatter motion.',
  },

  // === 10 DRAFT SHEETS (FAILED QUALITY GATE -> CLEAN FALLBACK IN RUNTIME) ===
  {
    id: 'WATER',
    labelVi: 'Tưới cây (Water)',
    textureKey: 'villager_farmer_water',
    assetPath: null,
    draftAssetPath: '/docs-draft/villager_farmer_water_sheet.webp',
    directions: STANDARD_4DIR,
    frameWidth: 256,
    frameHeight: 384,
    frameRate: 5,
    repeat: -1,
    groundAnchorPixels: DEFAULT_ANCHOR,
    originX: 0.5,
    originY: 0.91,
    displayWidth: 30,
    displayHeight: 45,
    category: 'farming',
    fallbackAction: 'PLANT',
    status: 'NEEDS_REPLACEMENT',
    effectType: 'water_droplets',
    impactFrameIndex: 3,
    qualityNotes:
      'Draft cropped from low-res overview: blurry, South row faces West, East frame 0 clipped.',
  },
  {
    id: 'HARVEST',
    labelVi: 'Thu hoạch (Harvest)',
    textureKey: 'villager_farmer_harvest',
    assetPath: null,
    draftAssetPath: '/docs-draft/villager_farmer_harvest_sheet.webp',
    directions: STANDARD_4DIR,
    frameWidth: 256,
    frameHeight: 384,
    frameRate: 6,
    repeat: -1,
    groundAnchorPixels: DEFAULT_ANCHOR,
    originX: 0.5,
    originY: 0.91,
    displayWidth: 30,
    displayHeight: 45,
    category: 'farming',
    fallbackAction: 'DIG',
    status: 'NEEDS_REPLACEMENT',
    effectType: 'harvest_sparkle',
    impactFrameIndex: 4,
    qualityNotes:
      'Draft cropped from low-res overview: blurry, South row faces West, inconsistent sickle/sheaf props.',
  },
  {
    id: 'FISH',
    labelVi: 'Câu cá / Đánh bắt (Fish)',
    textureKey: 'villager_farmer_fish',
    assetPath: null,
    draftAssetPath: '/docs-draft/villager_farmer_fish_sheet.webp',
    directions: STANDARD_4DIR,
    frameWidth: 256,
    frameHeight: 384,
    frameRate: 4,
    repeat: -1,
    groundAnchorPixels: DEFAULT_ANCHOR,
    originX: 0.5,
    originY: 0.91,
    displayWidth: 30,
    displayHeight: 45,
    category: 'aquaculture_animal',
    fallbackAction: 'IDLE',
    status: 'NEEDS_REPLACEMENT',
    effectType: 'fishing_ripples',
    impactFrameIndex: 2,
    qualityNotes:
      'Draft cropped from low-res overview: blurry rod & wrong facing directions on South row.',
  },
  {
    id: 'FEED',
    labelVi: 'Cho vật nuôi ăn (Feed)',
    textureKey: 'villager_farmer_feed',
    assetPath: null,
    draftAssetPath: '/docs-draft/villager_farmer_feed_sheet.webp',
    directions: STANDARD_4DIR,
    frameWidth: 256,
    frameHeight: 384,
    frameRate: 5,
    repeat: -1,
    groundAnchorPixels: DEFAULT_ANCHOR,
    originX: 0.5,
    originY: 0.91,
    displayWidth: 30,
    displayHeight: 45,
    category: 'aquaculture_animal',
    fallbackAction: 'PLANT',
    status: 'NEEDS_REPLACEMENT',
    effectType: 'soil_particles',
    impactFrameIndex: 3,
    qualityNotes:
      'Draft cropped from low-res overview: blurry and bakes duplicate chickens into frames.',
  },
  {
    id: 'COOK',
    labelVi: 'Nấu ăn / Chế biến (Cook)',
    textureKey: 'villager_farmer_cook',
    assetPath: null,
    draftAssetPath: '/docs-draft/villager_farmer_cook_sheet.webp',
    directions: STANDARD_4DIR,
    frameWidth: 256,
    frameHeight: 384,
    frameRate: 5,
    repeat: -1,
    groundAnchorPixels: DEFAULT_ANCHOR,
    originX: 0.5,
    originY: 0.91,
    displayWidth: 30,
    displayHeight: 45,
    category: 'production',
    fallbackAction: 'IDLE',
    status: 'NEEDS_REPLACEMENT',
    effectType: 'cooking_steam',
    impactFrameIndex: 2,
    qualityNotes:
      'Draft cropped from low-res overview: duplicates charcoal pot, inconsistent West frames, clipped North hat.',
  },
  {
    id: 'EAT',
    labelVi: 'Ăn cơm (Eat)',
    textureKey: 'villager_farmer_eat',
    assetPath: null,
    draftAssetPath: '/docs-draft/villager_farmer_eat_sheet.webp',
    directions: STANDARD_4DIR,
    frameWidth: 256,
    frameHeight: 384,
    frameRate: 4,
    repeat: -1,
    groundAnchorPixels: DEFAULT_ANCHOR,
    originX: 0.5,
    originY: 0.91,
    displayWidth: 30,
    displayHeight: 45,
    category: 'daily_life',
    fallbackAction: 'IDLE',
    status: 'NEEDS_REPLACEMENT',
    effectType: null,
    qualityNotes:
      'Draft cropped from low-res overview: blurry face/bowl, clipped North conical hat.',
  },
  {
    id: 'DRINK',
    labelVi: 'Uống nước (Drink)',
    textureKey: 'villager_farmer_drink',
    assetPath: null,
    draftAssetPath: '/docs-draft/villager_farmer_drink_sheet.webp',
    directions: STANDARD_4DIR,
    frameWidth: 256,
    frameHeight: 384,
    frameRate: 4,
    repeat: -1,
    groundAnchorPixels: DEFAULT_ANCHOR,
    originX: 0.5,
    originY: 0.91,
    displayWidth: 30,
    displayHeight: 45,
    category: 'daily_life',
    fallbackAction: 'IDLE',
    status: 'NEEDS_REPLACEMENT',
    effectType: null,
    qualityNotes:
      'Draft cropped from low-res overview: low detail & clipped North conical hat.',
  },
  {
    id: 'REST',
    labelVi: 'Nghỉ ngơi (Rest)',
    textureKey: 'villager_farmer_rest',
    assetPath: null,
    draftAssetPath: '/docs-draft/villager_farmer_rest_sheet.webp',
    directions: STANDARD_4DIR,
    frameWidth: 256,
    frameHeight: 384,
    frameRate: 3,
    repeat: -1,
    groundAnchorPixels: DEFAULT_ANCHOR,
    originX: 0.5,
    originY: 0.91,
    displayWidth: 30,
    displayHeight: 45,
    category: 'daily_life',
    fallbackAction: 'IDLE',
    status: 'NEEDS_REPLACEMENT',
    effectType: null,
    qualityNotes:
      'Draft cropped from low-res overview: blurry seated pose & repeated frames across rows.',
  },
  {
    id: 'SLEEP',
    labelVi: 'Ngủ (Sleep)',
    textureKey: 'villager_farmer_sleep',
    assetPath: null,
    draftAssetPath: '/docs-draft/villager_farmer_sleep_sheet.webp',
    directions: STANDARD_4DIR,
    frameWidth: 256,
    frameHeight: 384,
    frameRate: 2,
    repeat: -1,
    groundAnchorPixels: DEFAULT_ANCHOR,
    originX: 0.5,
    originY: 0.91,
    displayWidth: 30,
    displayHeight: 45,
    category: 'daily_life',
    fallbackAction: 'IDLE',
    status: 'NEEDS_REPLACEMENT',
    effectType: null,
    qualityNotes:
      'Draft cropped from low-res overview: identical horizontal mat repeated on all 4 direction rows.',
  },
  {
    id: 'CELEBRATE',
    labelVi: 'Ăn mừng lễ hội (Celebrate)',
    textureKey: 'villager_farmer_celebrate',
    assetPath: null,
    draftAssetPath: '/docs-draft/villager_farmer_celebrate_sheet.webp',
    directions: STANDARD_4DIR,
    frameWidth: 256,
    frameHeight: 384,
    frameRate: 6,
    repeat: -1,
    groundAnchorPixels: DEFAULT_ANCHOR,
    originX: 0.5,
    originY: 0.91,
    displayWidth: 30,
    displayHeight: 45,
    category: 'daily_life',
    fallbackAction: 'IDLE',
    status: 'NEEDS_REPLACEMENT',
    effectType: 'festival_confetti',
    impactFrameIndex: 2,
    qualityNotes:
      'Draft cropped from low-res overview: blurry, West/East rows face South, clipped North hat.',
  },
]

const registryMap = new Map<VillagerActionState, VillagerAnimationDefinition>()
for (const def of INITIAL_DEFINITIONS) {
  registryMap.set(def.id, def)
}

export function getAllVillagerAnimationDefinitions(): readonly VillagerAnimationDefinition[] {
  return [...registryMap.values()]
}

export function getVillagerAnimationDefinition(
  id: VillagerActionState,
): VillagerAnimationDefinition {
  return registryMap.get(id) ?? registryMap.get('IDLE')!
}

/**
 * Registers or overrides a villager animation definition at runtime without editing VillagerRenderer.
 */
export function registerVillagerAnimationDefinition(
  def: VillagerAnimationDefinition,
  scene?: Phaser.Scene,
) {
  registryMap.set(def.id, def)
  if (scene) {
    registerSingleAnimationInPhaser(scene, def)
  }
}

function registerSingleAnimationInPhaser(
  scene: Phaser.Scene,
  def: VillagerAnimationDefinition,
) {
  if (!def.assetPath) return
  if (
    !scene.textures.exists(def.textureKey) ||
    scene.textures.get(def.textureKey).key === '__MISSING'
  ) {
    return
  }

  for (const dir of ['south', 'west', 'east', 'north'] as const) {
    const [start, end] = def.directions[dir]
    const key = `${def.textureKey}_${dir}`
    if (!scene.anims.exists(key)) {
      scene.anims.create({
        key,
        frames: scene.anims.generateFrameNumbers(def.textureKey, {
          start,
          end,
        }),
        frameRate: def.frameRate,
        repeat: def.repeat,
      })
    }
  }
}

/**
 * Registers all verified runtime villager animations into Phaser's shared AnimationManager once.
 */
export function registerAllVillagerAnimations(scene: Phaser.Scene) {
  for (const def of registryMap.values()) {
    registerSingleAnimationInPhaser(scene, def)
  }
}
