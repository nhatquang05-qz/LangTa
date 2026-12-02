export type AssetCategory =
  | 'terrain'
  | 'buildings'
  | 'villagers'
  | 'portraits'
  | 'trees'
  | 'animals'
  | 'crops'
  | 'resources'
  | 'decorations'
  | 'effects'
  | 'ui'
  | 'audio'

export type AssetFormat =
  'webp' | 'png' | 'spritesheet' | 'atlas' | 'procedural'

export interface AssetManifestEntry {
  key: string
  category: AssetCategory
  path: string | null // null = rendered procedurally until HD artwork is dropped in
  atlasPath?: string | null
  format: AssetFormat
  filterMode: 'LINEAR'
  frameWidth: number
  frameHeight: number
  originX: number
  originY: number
  license: 'procedural-original' | 'cc0' | 'commissioned'
  author: string
  status: 'hd_ready' | 'procedural_ready' | 'pending_hd_art'
  version: string
}

/**
 * High-Resolution Stylized 2D Asset Pipeline Manifest (Non-Pixel Art).
 * Visual Phase 02: All 9 First Visual Test Pack HD WebP assets are registered
 * and preloaded with LINEAR filtering; unproduced categories keep procedural fallback.
 */
export const ASSET_MANIFEST: readonly AssetManifestEntry[] = Object.freeze([
  // === Visual Phase 02: First Visual Test Pack (9 HD WebP Assets) ===
  {
    key: 'terrain_grass',
    category: 'terrain',
    path: '/assets/terrain/terrain_grass.webp',
    atlasPath: null,
    format: 'webp',
    filterMode: 'LINEAR',
    frameWidth: 256,
    frameHeight: 256,
    originX: 0,
    originY: 0,
    license: 'commissioned',
    author: 'LangTa HD Art Pipeline',
    status: 'hd_ready',
    version: '0.2.0-hd',
  },
  {
    key: 'terrain_dirt',
    category: 'terrain',
    path: '/assets/terrain/terrain_dirt.webp',
    atlasPath: null,
    format: 'webp',
    filterMode: 'LINEAR',
    frameWidth: 256,
    frameHeight: 256,
    originX: 0,
    originY: 0,
    license: 'commissioned',
    author: 'LangTa HD Art Pipeline',
    status: 'hd_ready',
    version: '0.2.0-hd',
  },
  {
    key: 'terrain_shallow_water',
    category: 'terrain',
    path: '/assets/terrain/terrain_shallow_water.webp',
    atlasPath: null,
    format: 'webp',
    filterMode: 'LINEAR',
    frameWidth: 256,
    frameHeight: 256,
    originX: 0,
    originY: 0,
    license: 'commissioned',
    author: 'LangTa HD Art Pipeline',
    status: 'hd_ready',
    version: '0.2.0-hd',
  },
  {
    key: 'terrain_riverbank_transition',
    category: 'terrain',
    path: '/assets/terrain/terrain_riverbank_transition.webp',
    atlasPath: null,
    format: 'webp',
    filterMode: 'LINEAR',
    frameWidth: 256,
    frameHeight: 256,
    originX: 0.5,
    originY: 0.5,
    license: 'commissioned',
    author: 'LangTa HD Art Pipeline',
    status: 'hd_ready',
    version: '0.2.0-hd',
  },
  {
    key: 'nature_timber_tree',
    category: 'trees',
    path: '/assets/trees/nature_timber_tree.webp',
    atlasPath: null,
    format: 'webp',
    filterMode: 'LINEAR',
    frameWidth: 512,
    frameHeight: 768,
    originX: 0.5,
    originY: 0.87,
    license: 'commissioned',
    author: 'LangTa HD Art Pipeline',
    status: 'hd_ready',
    version: '0.2.0-hd',
  },
  {
    key: 'nature_bamboo_clump',
    category: 'trees',
    path: '/assets/trees/nature_bamboo_clump.webp',
    atlasPath: null,
    format: 'webp',
    filterMode: 'LINEAR',
    frameWidth: 512,
    frameHeight: 768,
    originX: 0.5,
    originY: 0.88,
    license: 'commissioned',
    author: 'LangTa HD Art Pipeline',
    status: 'hd_ready',
    version: '0.2.0-hd',
  },
  {
    key: 'building_straw_house',
    category: 'buildings',
    path: '/assets/buildings/building_straw_house.webp',
    atlasPath: null,
    format: 'webp',
    filterMode: 'LINEAR',
    frameWidth: 512,
    frameHeight: 512,
    originX: 0.5,
    originY: 0.86,
    license: 'commissioned',
    author: 'LangTa HD Art Pipeline',
    status: 'hd_ready',
    version: '0.2.0-hd',
  },
  {
    key: 'building_storehouse',
    category: 'buildings',
    path: '/assets/buildings/building_storehouse.webp',
    atlasPath: null,
    format: 'webp',
    filterMode: 'LINEAR',
    frameWidth: 512,
    frameHeight: 512,
    originX: 0.5,
    originY: 0.9,
    license: 'commissioned',
    author: 'LangTa HD Art Pipeline',
    status: 'hd_ready',
    version: '0.2.0-hd',
  },
  {
    key: 'villager_farmer_base',
    category: 'villagers',
    path: '/assets/villagers/villager_farmer_base_sheet.webp',
    atlasPath: null,
    format: 'webp',
    filterMode: 'LINEAR',
    frameWidth: 256,
    frameHeight: 384,
    originX: 0.5,
    originY: 0.94,
    license: 'commissioned',
    author: 'LangTa HD Art Pipeline',
    status: 'hd_ready',
    version: '0.2.0-hd',
  },
  {
    key: 'villager_farmer_walk',
    category: 'villagers',
    path: '/assets/villagers/villager_farmer_walk_sheet.webp',
    atlasPath: null,
    format: 'spritesheet',
    filterMode: 'LINEAR',
    frameWidth: 256,
    frameHeight: 384,
    originX: 0.5,
    originY: 0.9,
    license: 'commissioned',
    author: 'LangTa HD Art Pipeline',
    status: 'hd_ready',
    version: '0.3.0-fix',
  },
  {
    key: 'villager_farmer_build',
    category: 'villagers',
    path: '/assets/villagers/villager_farmer_build_sheet.webp',
    atlasPath: null,
    format: 'spritesheet',
    filterMode: 'LINEAR',
    frameWidth: 256,
    frameHeight: 384,
    originX: 0.5,
    originY: 0.9,
    license: 'commissioned',
    author: 'LangTa HD Art Pipeline',
    status: 'hd_ready',
    version: '0.3.0-fix',
  },
  {
    key: 'building_straw_house_construction',
    category: 'buildings',
    path: '/assets/buildings/building_straw_house_construction_sheet.webp',
    atlasPath: null,
    format: 'spritesheet',
    filterMode: 'LINEAR',
    frameWidth: 512,
    frameHeight: 512,
    originX: 0.5,
    originY: 0.86,
    license: 'commissioned',
    author: 'LangTa HD Art Pipeline',
    status: 'hd_ready',
    version: '0.3.0-fix',
  },

  // === Procedural Fallback Entries (Pending Future Visual Phases) ===
  {
    key: 'buildings_large_hd',
    category: 'buildings',
    path: null,
    atlasPath: null,
    format: 'webp',
    filterMode: 'LINEAR',
    frameWidth: 1024,
    frameHeight: 1024,
    originX: 0.5,
    originY: 0.85,
    license: 'procedural-original',
    author: 'LangTa HD 2D Engine',
    status: 'pending_hd_art',
    version: '0.2.0-hd',
  },
  {
    key: 'portraits_villagers_hd',
    category: 'portraits',
    path: null,
    atlasPath: null,
    format: 'webp',
    filterMode: 'LINEAR',
    frameWidth: 512,
    frameHeight: 512,
    originX: 0.5,
    originY: 0.5,
    license: 'procedural-original',
    author: 'LangTa HD 2D Engine',
    status: 'pending_hd_art',
    version: '0.2.0-hd',
  },
  {
    key: 'crops_paddy_hd',
    category: 'crops',
    path: null,
    atlasPath: null,
    format: 'webp',
    filterMode: 'LINEAR',
    frameWidth: 256,
    frameHeight: 256,
    originX: 0.5,
    originY: 0.82,
    license: 'procedural-original',
    author: 'LangTa HD 2D Engine',
    status: 'pending_hd_art',
    version: '0.2.0-hd',
  },
  {
    key: 'animals_rural_hd',
    category: 'animals',
    path: null,
    atlasPath: null,
    format: 'atlas',
    filterMode: 'LINEAR',
    frameWidth: 256,
    frameHeight: 256,
    originX: 0.5,
    originY: 0.82,
    license: 'procedural-original',
    author: 'LangTa HD 2D Engine',
    status: 'pending_hd_art',
    version: '0.2.0-hd',
  },
  {
    key: 'icons_items_hd',
    category: 'resources',
    path: null,
    atlasPath: null,
    format: 'png',
    filterMode: 'LINEAR',
    frameWidth: 128,
    frameHeight: 128,
    originX: 0.5,
    originY: 0.5,
    license: 'procedural-original',
    author: 'LangTa HD 2D Engine',
    status: 'pending_hd_art',
    version: '0.2.0-hd',
  },
  {
    key: 'effects_weather_rain',
    category: 'effects',
    path: null,
    format: 'procedural',
    filterMode: 'LINEAR',
    frameWidth: 64,
    frameHeight: 64,
    originX: 0,
    originY: 0,
    license: 'procedural-original',
    author: 'LangTa Procedural Engine',
    status: 'procedural_ready',
    version: '0.2.0-hd',
  },
  {
    key: 'audio_pentatonic_sfx',
    category: 'audio',
    path: null,
    format: 'procedural',
    filterMode: 'LINEAR',
    frameWidth: 0,
    frameHeight: 0,
    originX: 0,
    originY: 0,
    license: 'procedural-original',
    author: 'LangTa WebAudio Synth',
    status: 'procedural_ready',
    version: '0.2.0-hd',
  },
])

export function validateAssetManifest(
  manifest: readonly AssetManifestEntry[] = ASSET_MANIFEST,
): { ok: boolean; duplicateKeys: string[] } {
  const seen = new Set<string>()
  const duplicateKeys: string[] = []
  for (const entry of manifest) {
    if (seen.has(entry.key)) duplicateKeys.push(entry.key)
    seen.add(entry.key)
  }
  return { ok: duplicateKeys.length === 0, duplicateKeys }
}

export function estimateManifestTextureMemoryMb(
  manifest: readonly AssetManifestEntry[] = ASSET_MANIFEST,
): number {
  let bytes = 0
  for (const entry of manifest) {
    bytes += entry.frameWidth * entry.frameHeight * 4
  }
  return Number((bytes / (1024 * 1024)).toFixed(2))
}
