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

export type AssetFormat = 'webp' | 'png' | 'atlas' | 'procedural'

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
  status: 'procedural_ready' | 'pending_hd_art'
  version: string
}

/**
 * High-Resolution Stylized 2D Asset Pipeline Manifest (Non-Pixel Art).
 * Supports PNG, WebP, and Texture Atlases with LINEAR filtering by default.
 * Logical tile coordinates (32px world units) are decoupled from HD artwork resolution.
 */
export const ASSET_MANIFEST: readonly AssetManifestEntry[] = Object.freeze([
  {
    key: 'terrain_delta_hd',
    category: 'terrain',
    path: null,
    atlasPath: null,
    format: 'webp',
    filterMode: 'LINEAR',
    frameWidth: 256,
    frameHeight: 256,
    originX: 0,
    originY: 0,
    license: 'procedural-original',
    author: 'LangTa HD 2D Chunk Engine',
    status: 'procedural_ready',
    version: '0.2.0-hd',
  },
  {
    key: 'trees_vietnamese_hd',
    category: 'trees',
    path: null,
    atlasPath: null,
    format: 'webp',
    filterMode: 'LINEAR',
    frameWidth: 256,
    frameHeight: 512,
    originX: 0.5,
    originY: 0.88,
    license: 'procedural-original',
    author: 'LangTa HD 2D Chunk Engine',
    status: 'pending_hd_art',
    version: '0.2.0-hd',
  },
  {
    key: 'buildings_small_hd',
    category: 'buildings',
    path: null,
    atlasPath: null,
    format: 'webp',
    filterMode: 'LINEAR',
    frameWidth: 512,
    frameHeight: 512,
    originX: 0.5,
    originY: 0.85,
    license: 'procedural-original',
    author: 'LangTa HD 2D Engine',
    status: 'procedural_ready',
    version: '0.2.0-hd',
  },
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
    key: 'buildings_landmark_hd',
    category: 'buildings',
    path: null,
    atlasPath: null,
    format: 'webp',
    filterMode: 'LINEAR',
    frameWidth: 2048,
    frameHeight: 2048,
    originX: 0.5,
    originY: 0.85,
    license: 'procedural-original',
    author: 'LangTa HD 2D Engine',
    status: 'pending_hd_art',
    version: '0.2.0-hd',
  },
  {
    key: 'villagers_vietnamese_hd',
    category: 'villagers',
    path: null,
    atlasPath: null,
    format: 'atlas',
    filterMode: 'LINEAR',
    frameWidth: 256,
    frameHeight: 384,
    originX: 0.5,
    originY: 0.88,
    license: 'procedural-original',
    author: 'LangTa HD 2D Engine',
    status: 'procedural_ready',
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

/**
 * Estimates uncompressed RGBA GPU texture memory (MB) for single frames in the manifest.
 */
export function estimateManifestTextureMemoryMb(
  manifest: readonly AssetManifestEntry[] = ASSET_MANIFEST,
): number {
  let bytes = 0
  for (const entry of manifest) {
    bytes += entry.frameWidth * entry.frameHeight * 4
  }
  return Number((bytes / (1024 * 1024)).toFixed(2))
}
