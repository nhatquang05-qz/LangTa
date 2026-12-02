import type Phaser from 'phaser'
import { ASSET_MANIFEST, type AssetManifestEntry } from './assetManifest'

export interface AssetLoadReport {
  loadedKeys: string[]
  missingKeys: string[]
  proceduralFallbackKeys: string[]
}

const loadReport: AssetLoadReport = {
  loadedKeys: [],
  missingKeys: [],
  proceduralFallbackKeys: [],
}

export function getAssetLoadReport(): Readonly<AssetLoadReport> {
  return loadReport
}

/**
 * Queues all configured HD PNG/WebP/Atlas assets from ASSET_MANIFEST into Phaser's Loader.
 * Entries with `path === null` stay on procedural fallback with zero network errors.
 */
export function queueManifestAssets(
  scene: Phaser.Scene,
  manifest: readonly AssetManifestEntry[] = ASSET_MANIFEST,
) {
  loadReport.loadedKeys = []
  loadReport.missingKeys = []
  loadReport.proceduralFallbackKeys = []

  scene.load.on('filecomplete', (key: string) => {
    if (!loadReport.loadedKeys.includes(key)) {
      loadReport.loadedKeys.push(key)
    }
    const tex = scene.textures.get(key)
    if (tex && tex.key !== '__MISSING') {
      // Enforce smooth LINEAR filtering for all HD Stylized 2D artwork
      tex.setFilter(1) // Phaser.Textures.FilterMode.LINEAR === 1
    }
  })

  scene.load.on('loaderror', (file: { key?: string }) => {
    if (file?.key && !loadReport.missingKeys.includes(file.key)) {
      loadReport.missingKeys.push(file.key)
    }
  })

  for (const entry of manifest) {
    if (!entry.path) {
      loadReport.proceduralFallbackKeys.push(entry.key)
      continue
    }
    if (entry.format === 'atlas' && entry.atlasPath) {
      scene.load.atlas(entry.key, entry.path, entry.atlasPath)
    } else if (entry.format === 'spritesheet') {
      scene.load.spritesheet(entry.key, entry.path, {
        frameWidth: entry.frameWidth,
        frameHeight: entry.frameHeight,
      })
    } else if (entry.format === 'png' || entry.format === 'webp') {
      scene.load.image(entry.key, entry.path)
    }
  }
}

/**
 * Checks whether an HD runtime texture is loaded and ready to replace procedural rendering.
 */
export function hasLoadedHDTexture(scene: Phaser.Scene, key: string): boolean {
  return (
    scene.textures.exists(key) && scene.textures.get(key).key !== '__MISSING'
  )
}
