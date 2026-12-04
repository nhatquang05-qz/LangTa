import Phaser from 'phaser'
import type { WorldState } from '@langta/simulation'
import {
  paintLandscapeChunk,
  type HDChunkTextures,
  type WorldNaturalObject,
} from './landscape'

export interface ChunkManagerConfig {
  /** Logical tiles per chunk side (e.g. 16 => 16x16 tiles per chunk) */
  chunkSizeTiles: number
  /** HD pixel resolution per logical tile inside each chunk texture (decoupled from logical tileSizePx) */
  tileRenderPx: number
  /** Extra chunks around the camera viewport to keep mounted smoothly */
  paddingChunks: number
  /** Maximum cached chunk CanvasTextures kept in GPU/texture memory (LRU eviction) */
  maxCachedChunks: number
}

export const DEFAULT_CHUNK_CONFIG: ChunkManagerConfig = {
  chunkSizeTiles: 16,
  tileRenderPx: 64,
  paddingChunks: 1,
  maxCachedChunks: 40,
}

export interface ChunkRenderOptions {
  objectsVisible: boolean
  spawnVisible: boolean
  gridVisible: boolean
}

export interface ChunkStats {
  totalChunks: number
  activeChunks: number
  cachedChunks: number
  estimatedTextureMb: number
  lastChunkBuildMs: number
}

interface ChunkRecord {
  key: string
  cx: number
  cy: number
  textureKey: string
  image: Phaser.GameObjects.Image | null
  dirty: boolean
  lastUsedFrame: number
  pixelWidth: number
  pixelHeight: number
}

/**
 * Chunk-based HD Terrain Renderer with camera viewport culling,
 * spatial object indexing, incremental chunk dirtying, and LRU texture caching.
 * Never mutates or unloads authoritative Simulation state.
 */
export class ChunkManager {
  private readonly scene: Phaser.Scene
  private readonly config: ChunkManagerConfig
  private world: WorldState | null = null
  private worldSignature = ''
  private options: ChunkRenderOptions = {
    objectsVisible: true,
    spawnVisible: false,
    gridVisible: false,
  }
  private chunks = new Map<string, ChunkRecord>()
  private objectsByChunk = new Map<string, WorldNaturalObject[]>()
  private frameCounter = 0
  private lastChunkBuildMs = 0

  constructor(scene: Phaser.Scene, config: Partial<ChunkManagerConfig> = {}) {
    this.scene = scene
    this.config = { ...DEFAULT_CHUNK_CONFIG, ...config }
  }

  private chunkKey(cx: number, cy: number): string {
    return `${cx},${cy}`
  }

  private textureKey(cx: number, cy: number): string {
    return `langta-chunk-${this.worldSignature}-${cx}-${cy}`
  }

  private rebuildSpatialIndex(world: WorldState) {
    this.objectsByChunk.clear()
    const cs = this.config.chunkSizeTiles
    for (const obj of Object.values(world.objects)) {
      const cx = Math.floor(obj.x / cs)
      const cy = Math.floor(obj.y / cs)
      const k = this.chunkKey(cx, cy)
      let bucket = this.objectsByChunk.get(k)
      if (!bucket) {
        bucket = []
        this.objectsByChunk.set(k, bucket)
      }
      bucket.push(obj)
    }
  }

  /**
   * Synchronizes the chunk manager with the latest world & visual options.
   * Reuses cached chunks when only simulation entities moved; incrementally
   * marks all chunks dirty only when visual toggles change.
   */
  public syncWorld(world: WorldState, options: ChunkRenderOptions) {
    const signature = `${world.seed}_${world.width}x${world.height}_${world.attempt}`
    const worldChanged =
      signature !== this.worldSignature || world.spawn !== this.world?.spawn
    const previous = this.world
    const terrainChanged =
      previous?.tiles !== world.tiles ||
      previous?.objects !== world.objects ||
        previous?.deposits !== world.deposits ||
      previous?.unlockedBounds !== world.unlockedBounds
    const optionsChanged =
      options.objectsVisible !== this.options.objectsVisible ||
      options.spawnVisible !== this.options.spawnVisible ||
      options.gridVisible !== this.options.gridVisible

    this.world = world
    this.options = { ...options }

    if (worldChanged) {
      this.clearAllChunks()
      this.worldSignature = signature
      this.rebuildSpatialIndex(world)
    } else if (optionsChanged || terrainChanged) {
      if (previous?.objects !== world.objects) this.rebuildSpatialIndex(world)
      for (const rec of this.chunks.values()) {
        rec.dirty = true
      }
    }
  }

  /**
   * Marks a single logical tile (and bordering chunks for seamless blending)
   * dirty so only the affected chunk re-renders on the next frame.
   */
  public markTileDirty(tx: number, ty: number) {
    if (!this.world) return
    const cs = this.config.chunkSizeTiles
    const cx = Math.floor(tx / cs)
    const cy = Math.floor(ty / cs)
    this.markChunkDirty(cx, cy)
    if (tx % cs === 0) this.markChunkDirty(cx - 1, cy)
    if (tx % cs === cs - 1) this.markChunkDirty(cx + 1, cy)
    if (ty % cs === 0) this.markChunkDirty(cx, cy - 1)
    if (ty % cs === cs - 1) this.markChunkDirty(cx, cy + 1)
  }

  public markChunkDirty(cx: number, cy: number) {
    const rec = this.chunks.get(this.chunkKey(cx, cy))
    if (rec) rec.dirty = true
  }

  /**
   * Updates visible chunks around the active Phaser camera viewport.
   * Only mounts/renders chunks inside viewport + padding ring and evicts
   * least-recently-used chunk textures beyond `maxCachedChunks`.
   */
  public update(camera: Phaser.Cameras.Scene2D.Camera) {
    const w = this.world
    if (!w) return

    this.frameCounter++
    const cs = this.config.chunkSizeTiles
    const chunkWorldPx = cs * w.tileSizePx
    const maxCx = Math.ceil(w.width / cs) - 1
    const maxCy = Math.ceil(w.height / cs) - 1

    const view = camera.worldView
    if (view.width <= 0 || view.height <= 0) return
    const pad = this.config.paddingChunks
    const minVisibleCx = Math.max(0, Math.floor(view.x / chunkWorldPx) - pad)
    const maxVisibleCx = Math.min(
      maxCx,
      Math.floor((view.x + view.width) / chunkWorldPx) + pad,
    )
    const minVisibleCy = Math.max(0, Math.floor(view.y / chunkWorldPx) - pad)
    const maxVisibleCy = Math.min(
      maxCy,
      Math.floor((view.y + view.height) / chunkWorldPx) + pad,
    )

    const activeKeys = new Set<string>()
    let buildMs = 0

    for (let cy = minVisibleCy; cy <= maxVisibleCy; cy++) {
      for (let cx = minVisibleCx; cx <= maxVisibleCx; cx++) {
        const land = w.unlockedBounds
        if (
          land &&
          (cx * cs >= land.x + land.width ||
            (cx + 1) * cs <= land.x ||
            cy * cs >= land.y + land.height ||
            (cy + 1) * cs <= land.y)
        )
          continue
        const key = this.chunkKey(cx, cy)
        activeKeys.add(key)

        let rec = this.chunks.get(key)
        if (!rec) {
          rec = {
            key,
            cx,
            cy,
            textureKey: this.textureKey(cx, cy),
            image: null,
            dirty: true,
            lastUsedFrame: this.frameCounter,
            pixelWidth: 0,
            pixelHeight: 0,
          }
          this.chunks.set(key, rec)
        }
        rec.lastUsedFrame = this.frameCounter

        if (rec.dirty || !this.scene.textures.exists(rec.textureKey)) {
          const t0 = performance.now()
          this.renderChunkTexture(rec, w)
          buildMs += performance.now() - t0
          rec.dirty = false
        }

        if (!rec.image) {
          const startX = cx * cs
          const startY = cy * cs
          const tilesW = Math.min(cs, w.width - startX)
          const tilesH = Math.min(cs, w.height - startY)
          const img = this.scene.add
            .image(startX * w.tileSizePx, startY * w.tileSizePx, rec.textureKey)
            .setOrigin(0, 0)
            .setDisplaySize(
              tilesW * w.tileSizePx + 0.5,
              tilesH * w.tileSizePx + 0.5,
            )
            .setDepth(0)
          rec.image = img
        } else {
          rec.image.setVisible(true)
        }
      }
    }

    if (buildMs > 0) {
      this.lastChunkBuildMs = buildMs
    }

    // Hide off-screen chunk GameObjects immediately (no draw calls outside viewport)
    for (const rec of this.chunks.values()) {
      if (!activeKeys.has(rec.key) && rec.image) {
        rec.image.setVisible(false)
      }
    }

    // LRU evict distant chunk textures when exceeding memory budget
    if (this.chunks.size > this.config.maxCachedChunks) {
      const evictable = [...this.chunks.values()]
        .filter((r) => !activeKeys.has(r.key))
        .sort((a, b) => a.lastUsedFrame - b.lastUsedFrame)
      let toRemove = this.chunks.size - this.config.maxCachedChunks
      for (const rec of evictable) {
        if (toRemove <= 0) break
        this.evictChunk(rec)
        toRemove--
      }
    }
  }

  private getHDTextures(): HDChunkTextures {
    const pick = (key: string): CanvasImageSource | null => {
      if (!this.scene.textures.exists(key)) return null
      const tex = this.scene.textures.get(key)
      if (!tex || tex.key === '__MISSING') return null
      return tex.getSourceImage() as CanvasImageSource
    }
    return {
      grass: pick('terrain_grass'),
      dirt: pick('terrain_dirt'),
      shallowWater: pick('terrain_shallow_water'),
      riverbankTransition: pick('terrain_riverbank_transition'),
      timberTree: pick('nature_timber_tree'),
      bambooClump: pick('nature_bamboo_clump'),
        rockStates: pick('nature_rock_states'),
    }
  }

  private getChunkObjectsWithLookahead(
    cx: number,
    cy: number,
    startX: number,
    startY: number,
    endX: number,
    endY: number,
  ): WorldNaturalObject[] {
    const result: WorldNaturalObject[] = []
    // Include own chunk + immediate neighbor chunks for tall canopies overlapping chunk edges
    for (let ny = cy; ny <= cy + 1; ny++) {
      for (let nx = cx - 1; nx <= cx + 1; nx++) {
        const bucket = this.objectsByChunk.get(this.chunkKey(nx, ny))
        if (!bucket) continue
        for (const o of bucket) {
          if (
            o.x >= startX - 1 &&
            o.x <= endX &&
            o.y >= startY &&
            o.y <= endY + 1
          ) {
            result.push(o)
          }
        }
      }
    }
    return result
  }

  private renderChunkTexture(rec: ChunkRecord, w: WorldState) {
    const cs = this.config.chunkSizeTiles
    const startX = rec.cx * cs
    const startY = rec.cy * cs
    const tilesW = Math.min(cs, w.width - startX)
    const tilesH = Math.min(cs, w.height - startY)
    const pixelW = Math.max(1, tilesW * this.config.tileRenderPx)
    const pixelH = Math.max(1, tilesH * this.config.tileRenderPx)

    let tex: Phaser.Textures.CanvasTexture
    if (
      this.scene.textures.exists(rec.textureKey) &&
      rec.pixelWidth === pixelW &&
      rec.pixelHeight === pixelH
    ) {
      tex = this.scene.textures.get(
        rec.textureKey,
      ) as Phaser.Textures.CanvasTexture
    } else {
      if (this.scene.textures.exists(rec.textureKey)) {
        this.scene.textures.remove(rec.textureKey)
      }
      tex = this.scene.textures.createCanvas(rec.textureKey, pixelW, pixelH)!
      // Explicitly enforce smooth LINEAR filtering (never nearest-neighbor for HD artwork)
      tex.setFilter(Phaser.Textures.FilterMode.LINEAR)
      rec.pixelWidth = pixelW
      rec.pixelHeight = pixelH
    }

    paintLandscapeChunk(
      tex.context,
      w,
      startX,
      startY,
      tilesW,
      tilesH,
      this.config.tileRenderPx,
      {
        ...this.options,
        chunkObjects: this.getChunkObjectsWithLookahead(
          rec.cx,
          rec.cy,
          startX,
          startY,
          startX + tilesW,
          startY + tilesH,
        ),
        hdTextures: this.getHDTextures(),
      },
    )
    const land = w.unlockedBounds
    if (land) {
      const ctx = tex.context,
        px = this.config.tileRenderPx
      const left = (land.x - startX) * px,
        top = (land.y - startY) * px
      const right = left + land.width * px,
        bottom = top + land.height * px
      ctx.fillStyle = '#415c3c'
      ctx.fillRect(0, 0, Math.max(0, left), pixelH)
      ctx.fillRect(Math.max(0, right), 0, Math.max(0, pixelW - right), pixelH)
      ctx.fillRect(0, 0, pixelW, Math.max(0, top))
      ctx.fillRect(0, Math.max(0, bottom), pixelW, Math.max(0, pixelH - bottom))
      ctx.strokeStyle = '#f4d57a'
      ctx.lineWidth = 4
      ctx.strokeRect(left, top, land.width * px, land.height * px)
    }
    tex.refresh()
  }

  private evictChunk(rec: ChunkRecord) {
    if (rec.image) {
      rec.image.destroy()
      rec.image = null
    }
    if (this.scene.textures.exists(rec.textureKey)) {
      this.scene.textures.remove(rec.textureKey)
    }
    this.chunks.delete(rec.key)
  }

  public clearAllChunks() {
    for (const rec of [...this.chunks.values()]) {
      this.evictChunk(rec)
    }
    this.chunks.clear()
    this.objectsByChunk.clear()
  }

  public getStats(): ChunkStats {
    const w = this.world
    const cs = this.config.chunkSizeTiles
    const totalChunks = w
      ? Math.ceil(w.width / cs) * Math.ceil(w.height / cs)
      : 0
    let activeChunks = 0
    let totalBytes = 0
    for (const rec of this.chunks.values()) {
      if (rec.image?.visible) activeChunks++
      totalBytes += rec.pixelWidth * rec.pixelHeight * 4
    }
    return {
      totalChunks,
      activeChunks,
      cachedChunks: this.chunks.size,
      estimatedTextureMb: Number((totalBytes / (1024 * 1024)).toFixed(1)),
      lastChunkBuildMs: Number(this.lastChunkBuildMs.toFixed(1)),
    }
  }

  public destroy() {
    this.clearAllChunks()
    this.world = null
  }
}
