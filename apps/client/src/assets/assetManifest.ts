export type AssetCategory =
  | 'terrain'
  | 'buildings'
  | 'villagers'
  | 'animals'
  | 'crops'
  | 'resources'
  | 'decorations'
  | 'effects'
  | 'ui'
  | 'audio'

export interface AssetManifestEntry {
  key: string
  category: AssetCategory
  path: string | null // null = rendered procedurally in Beta 0.1
  frameWidth: number
  frameHeight: number
  originX: number
  originY: number
  license: 'procedural-original' | 'cc0' | 'commissioned'
  author: string
  status: 'procedural_ready' | 'pending_pixel_art'
  version: string
}

export const ASSET_MANIFEST: readonly AssetManifestEntry[] = Object.freeze([
  {
    key: 'terrain_delta_tileset',
    category: 'terrain',
    path: null,
    frameWidth: 32,
    frameHeight: 32,
    originX: 0,
    originY: 0,
    license: 'procedural-original',
    author: 'LangTa Procedural Engine',
    status: 'procedural_ready',
    version: '0.1.0-beta.1',
  },
  {
    key: 'buildings_vietnamese_rural',
    category: 'buildings',
    path: null,
    frameWidth: 64,
    frameHeight: 64,
    originX: 0.5,
    originY: 0.85,
    license: 'procedural-original',
    author: 'LangTa Procedural Engine',
    status: 'procedural_ready',
    version: '0.1.0-beta.1',
  },
  {
    key: 'villagers_non_la_layered',
    category: 'villagers',
    path: null,
    frameWidth: 32,
    frameHeight: 32,
    originX: 0.5,
    originY: 0.85,
    license: 'procedural-original',
    author: 'LangTa Procedural Engine',
    status: 'procedural_ready',
    version: '0.1.0-beta.1',
  },
  {
    key: 'crops_paddy_stages',
    category: 'crops',
    path: null,
    frameWidth: 32,
    frameHeight: 32,
    originX: 0.5,
    originY: 0.8,
    license: 'procedural-original',
    author: 'LangTa Procedural Engine',
    status: 'pending_pixel_art',
    version: '0.1.0-beta.1',
  },
  {
    key: 'animals_rural_pack',
    category: 'animals',
    path: null,
    frameWidth: 32,
    frameHeight: 32,
    originX: 0.5,
    originY: 0.8,
    license: 'procedural-original',
    author: 'LangTa Procedural Engine',
    status: 'pending_pixel_art',
    version: '0.1.0-beta.1',
  },
  {
    key: 'effects_weather_rain',
    category: 'effects',
    path: null,
    frameWidth: 32,
    frameHeight: 32,
    originX: 0,
    originY: 0,
    license: 'procedural-original',
    author: 'LangTa Procedural Engine',
    status: 'procedural_ready',
    version: '0.1.0-beta.1',
  },
  {
    key: 'audio_pentatonic_sfx',
    category: 'audio',
    path: null,
    frameWidth: 0,
    frameHeight: 0,
    originX: 0,
    originY: 0,
    license: 'procedural-original',
    author: 'LangTa WebAudio Synth',
    status: 'procedural_ready',
    version: '0.1.0-beta.1',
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
