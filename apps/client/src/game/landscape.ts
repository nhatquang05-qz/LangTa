import type { WorldState, TerrainType } from '@langta/simulation'
import { worldGenerationConfig } from '@langta/game-data'

export type WorldNaturalObject = WorldState['objects'][string]

export const TERRAIN_PALETTE: Record<TerrainType, string> = {
  grass: '#7ea844',
  fertile_soil: '#6d963b',
  dirt: '#cf8e4a',
  sand: '#e3c88f',
  forest: '#4c7638',
  shallow_water: '#4f8f7e',
  deep_water: '#2e6b6b',
  clay_deposit: '#bd7c4d',
  stone_deposit: '#98a096',
  ore_deposit: '#788078',
}

type Brush = CanvasRenderingContext2D

export interface HDChunkTextures {
  rockStates?: CanvasImageSource | null
  grass?: CanvasImageSource | null
  dirt?: CanvasImageSource | null
  shallowWater?: CanvasImageSource | null
  riverbankTransition?: CanvasImageSource | null
  timberTree?: CanvasImageSource | null
  bambooClump?: CanvasImageSource | null
}

export interface ChunkPaintOptions {
  objectsVisible: boolean
  spawnVisible: boolean
  gridVisible: boolean
  /** Pre-indexed natural objects inside or overlapping this chunk for O(1) lookup */
  chunkObjects?: WorldNaturalObject[]
  /** Loaded HD WebP/PNG image sources from Phaser TextureManager */
  hdTextures?: HDChunkTextures
}

function deterministicHash(x: number, y: number, salt = 0): number {
  let h = (x * 374761393 + y * 668265263 + salt * 1442695041) | 0
  h = ((h ^ (h >> 13)) * 1274126177) | 0
  return ((h ^ (h >> 16)) >>> 0) / 4294967295
}

function makeWorldPattern(
  g: Brush,
  img: CanvasImageSource | null | undefined,
  startX: number,
  startY: number,
  tileRenderPx: number,
  tilesPerRepeat = 4,
): CanvasPattern | null {
  if (!img) return null
  const pat = g.createPattern(img, 'repeat')
  if (!pat) return null
  // World-space aligned pattern: 256px texture spans `tilesPerRepeat` logical tiles
  // so chunk boundaries stitch pixel-perfectly and ground never looks repetitively tiled.
  if (typeof DOMMatrix !== 'undefined' && 'setTransform' in pat) {
    const scale = (tileRenderPx * tilesPerRepeat) / 256
    const m = new DOMMatrix()
      .translate(-startX * tileRenderPx, -startY * tileRenderPx)
      .scale(scale, scale)
    pat.setTransform(m)
  }
  return pat
}

// Reusable scratch canvases for ultra-fast organic multi-layer terrain splatting:
// Low-res mask canvas (8px/tile => 144x144 with halo) blurred ONCE in <0.3ms,
// then smoothly upscaled for world-space HD texture `source-in`.
let splatScratch: HTMLCanvasElement | null = null
let splatCtx: CanvasRenderingContext2D | null = null
let maskScratch: HTMLCanvasElement | null = null
let maskCtx: CanvasRenderingContext2D | null = null
let blurScratch: HTMLCanvasElement | null = null
let blurCtx: CanvasRenderingContext2D | null = null

function getSplatLayers(
  w: number,
  h: number,
  maskW: number,
  maskH: number,
): {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  maskCanvas: HTMLCanvasElement
  maskCtx: CanvasRenderingContext2D
  blurCanvas: HTMLCanvasElement
  blurCtx: CanvasRenderingContext2D
} | null {
  if (typeof document === 'undefined') return null
  if (!splatScratch) {
    splatScratch = document.createElement('canvas')
    splatCtx = splatScratch.getContext('2d')
    maskScratch = document.createElement('canvas')
    maskCtx = maskScratch.getContext('2d')
    blurScratch = document.createElement('canvas')
    blurCtx = blurScratch.getContext('2d')
  }
  if (
    !splatScratch ||
    !splatCtx ||
    !maskScratch ||
    !maskCtx ||
    !blurScratch ||
    !blurCtx
  ) {
    return null
  }
  if (splatScratch.width !== w || splatScratch.height !== h) {
    splatScratch.width = w
    splatScratch.height = h
  }
  if (maskScratch.width !== maskW || maskScratch.height !== maskH) {
    maskScratch.width = maskW
    maskScratch.height = maskH
    blurScratch.width = maskW
    blurScratch.height = maskH
  }
  return {
    canvas: splatScratch,
    ctx: splatCtx,
    maskCanvas: maskScratch,
    maskCtx,
    blurCanvas: blurScratch,
    blurCtx,
  }
}

/**
 * Draws a continuous, corner-aware organic terrain layer onto `g` using a single-pass
 * low-res feathered alpha mask (8px/tile -> 144x144 with halo, <0.3ms per layer)
 * + world-space HD texture pattern (`source-in`).
 */
function splatTerrainLayer(
  g: Brush,
  w: WorldState,
  startX: number,
  startY: number,
  tilesW: number,
  tilesH: number,
  ts: number,
  predicate: (t: TerrainType) => boolean,
  fillStyle: string | CanvasPattern,
  featherRatio = 0.34,
  tintOverlay?: string,
) {
  const chunkPxW = tilesW * ts
  const chunkPxH = tilesH * ts
  const ms = 8
  const haloPx = ms
  const maskW = tilesW * ms + haloPx * 2
  const maskH = tilesH * ms + haloPx * 2

  const hasTile = (tx: number, ty: number): boolean => {
    const cx = Math.max(0, Math.min(w.width - 1, tx))
    const cy = Math.max(0, Math.min(w.height - 1, ty))
    const tile = w.tiles[cy * w.width + cx]
    return tile ? predicate(tile.terrainId) : false
  }

  let anyMatch = false
  for (let ty = startY - 1; ty <= startY + tilesH && !anyMatch; ty++) {
    for (let tx = startX - 1; tx <= startX + tilesW; tx++) {
      if (hasTile(tx, ty)) {
        anyMatch = true
        break
      }
    }
  }
  if (!anyMatch) return

  const layers = getSplatLayers(chunkPxW, chunkPxH, maskW, maskH)
  if (!layers) {
    g.save()
    g.fillStyle = fillStyle
    for (let ty = startY; ty < startY + tilesH; ty++) {
      for (let tx = startX; tx < startX + tilesW; tx++) {
        if (hasTile(tx, ty)) {
          g.fillRect((tx - startX) * ts, (ty - startY) * ts, ts + 0.5, ts + 0.5)
        }
      }
    }
    g.restore()
    return
  }

  const {
    canvas,
    ctx,
    maskCanvas,
    maskCtx: mctx,
    blurCanvas,
    blurCtx: bctx,
  } = layers

  // Step A: Paint all matching tiles into ONE single path on the tiny 144x144 mask (NO filter in loop!)
  mctx.clearRect(0, 0, maskW, maskH)
  mctx.fillStyle = '#ffffff'
  mctx.beginPath()

  const pad = ms * 0.14
  const r = ms * 0.36
  for (let ty = startY - 1; ty <= startY + tilesH; ty++) {
    for (let tx = startX - 1; tx <= startX + tilesW; tx++) {
      if (!hasTile(tx, ty)) continue
      const lx = (tx - startX + 1) * ms
      const ly = (ty - startY + 1) * ms

      const n = hasTile(tx, ty - 1)
      const s = hasTile(tx, ty + 1)
      const we = hasTile(tx - 1, ty)
      const e = hasTile(tx + 1, ty)

      const x0 = lx - (we ? pad : -ms * 0.04)
      const y0 = ly - (n ? pad : -ms * 0.04)
      const x1 = lx + ms + (e ? pad : -ms * 0.04)
      const y1 = ly + ms + (s ? pad : -ms * 0.04)

      mctx.roundRect(x0, y0, x1 - x0, y1 - y0, [
        !n && !we ? r : 0,
        !n && !e ? r : 0,
        !s && !e ? r : 0,
        !s && !we ? r : 0,
      ])

      if (n && e && hasTile(tx + 1, ty - 1)) {
        mctx.rect(lx + ms * 0.65, ly - ms * 0.35, ms * 0.7, ms * 0.7)
      }
      if (s && e && hasTile(tx + 1, ty + 1)) {
        mctx.rect(lx + ms * 0.65, ly + ms * 0.65, ms * 0.7, ms * 0.7)
      }
    }
  }
  mctx.fill()

  // Step B: ONE single fast blur pass on 144x144 (<0.3ms!)
  const blurPx = Math.max(1.5, ms * featherRatio)
  bctx.save()
  bctx.clearRect(0, 0, maskW, maskH)
  bctx.filter = `blur(${blurPx.toFixed(1)}px)`
  bctx.drawImage(maskCanvas, 0, 0)
  bctx.restore()

  // Step C: Smoothly upscale inner mask to chunkPxW x chunkPxH & composite world-space HD texture
  ctx.save()
  ctx.globalCompositeOperation = 'source-over'
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.clearRect(0, 0, chunkPxW, chunkPxH)
  ctx.drawImage(
    blurCanvas,
    haloPx,
    haloPx,
    tilesW * ms,
    tilesH * ms,
    0,
    0,
    chunkPxW,
    chunkPxH,
  )

  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = fillStyle
  ctx.fillRect(0, 0, chunkPxW, chunkPxH)

  if (tintOverlay) {
    ctx.globalCompositeOperation = 'source-atop'
    ctx.fillStyle = tintOverlay
    ctx.fillRect(0, 0, chunkPxW, chunkPxH)
  }
  ctx.restore()

  g.drawImage(canvas, 0, 0)
}

/**
 * Stylized High-Resolution 2D Seamless Terrain Chunk Painter (Non-Pixel Art).
 * Uses multi-layer organic alpha-masked terrain splatting + world-space HD textures
 * (grass, dirt, shallow water) so Grass/Dirt/Sand/Water/Deep-Water transitions curve
 * naturally with zero checkerboard grid, zero dark tile corners, and zero chunk seams.
 */
export function paintLandscapeChunk(
  g: Brush,
  w: WorldState,
  startX: number,
  startY: number,
  tilesW: number,
  tilesH: number,
  tileRenderPx: number,
  options: ChunkPaintOptions,
) {
  const ts = tileRenderPx
  const chunkPxW = tilesW * ts
  const chunkPxH = tilesH * ts
  const endX = Math.min(w.width, startX + tilesW)
  const endY = Math.min(w.height, startY + tilesH)

  const getTile = (tx: number, ty: number) => {
    if (tx < 0 || ty < 0 || tx >= w.width || ty >= w.height) return undefined
    return w.tiles[ty * w.width + tx]
  }

  const hd = options.hdTextures
  const grassPat = makeWorldPattern(g, hd?.grass, startX, startY, ts, 4)
  const dirtPat = makeWorldPattern(g, hd?.dirt, startX, startY, ts, 4)
  const waterPat = makeWorldPattern(g, hd?.shallowWater, startX, startY, ts, 4)

  g.save()
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'high'
  g.clearRect(0, 0, chunkPxW, chunkPxH)

  // === LAYER 0: Continuous Shallow Water base (world-space seamless) ===
  g.fillStyle = waterPat ?? TERRAIN_PALETTE.shallow_water
  g.fillRect(0, 0, chunkPxW, chunkPxH)

  // === LAYER 1: Deep Water organic channel blending (Shallow Water -> Deep Water) ===
  splatTerrainLayer(
    g,
    w,
    startX,
    startY,
    tilesW,
    tilesH,
    ts,
    (t) => t === 'deep_water',
    waterPat ?? TERRAIN_PALETTE.deep_water,
    0.38,
    'rgba(14, 58, 72, 0.44)',
  )

  // === LAYER 2: Sandy Shoreline / Alluvial Bank (All non-water land over water) ===
  splatTerrainLayer(
    g,
    w,
    startX,
    startY,
    tilesW,
    tilesH,
    ts,
    (t) => t !== 'shallow_water' && t !== 'deep_water',
    dirtPat ?? TERRAIN_PALETTE.sand,
    0.26,
    'rgba(246, 229, 184, 0.36)',
  )

  // === LAYER 3: Dirt / Rural Soil (Dirt + Deposits + Grass/Forest base) ===
  splatTerrainLayer(
    g,
    w,
    startX,
    startY,
    tilesW,
    tilesH,
    ts,
    (t) =>
      t === 'dirt' ||
      t === 'clay_deposit' ||
      t === 'stone_deposit' ||
      t === 'ore_deposit',
    dirtPat ?? TERRAIN_PALETTE.dirt,
    0.3,
  )

  // === LAYER 4: Lush Meadow Grass (Grass + Fertile Soil + Forest) ===
  splatTerrainLayer(
    g,
    w,
    startX,
    startY,
    tilesW,
    tilesH,
    ts,
    (t) => t === 'grass' || t === 'fertile_soil' || t === 'forest',
    grassPat ?? TERRAIN_PALETTE.grass,
    0.32,
  )

  // === LAYER 5: Fertile Soil & Forest biome subtle painterly depth ===
  splatTerrainLayer(
    g,
    w,
    startX,
    startY,
    tilesW,
    tilesH,
    ts,
    (t) => t === 'fertile_soil',
    grassPat ?? TERRAIN_PALETTE.fertile_soil,
    0.36,
    'rgba(62, 92, 26, 0.16)',
  )
  splatTerrainLayer(
    g,
    w,
    startX,
    startY,
    tilesW,
    tilesH,
    ts,
    (t) => t === 'forest',
    grassPat ?? TERRAIN_PALETTE.forest,
    0.36,
    'rgba(24, 56, 22, 0.24)',
  )

  // === LAYER 6: Decorative Riverbank Accent & Mineral Deposit Outcrops ===
  for (let ty = startY; ty < endY; ty++) {
    for (let tx = startX; tx < endX; tx++) {
      const t = w.tiles[ty * w.width + tx]
      if (!t) continue
      const lx = (tx - startX) * ts
      const ly = (ty - startY) * ts

      if (t.waterBody && hd?.riverbankTransition) {
        // New riverbank_transition.webp has WATER on top-left and GRASS/PEBBLES on bottom-right.
        // Only place as a decorative accent on matching SE diagonal inner-bend corners
        // (water on N+W, land on S+E) — never stamped blindly on all 4 cardinal directions.
        const waterN = Boolean(getTile(tx, ty - 1)?.waterBody)
        const waterW = Boolean(getTile(tx - 1, ty)?.waterBody)
        const landS = !getTile(tx, ty + 1)?.waterBody
        const landE = !getTile(tx + 1, ty)?.waterBody
        if (waterN && waterW && landS && landE) {
          g.save()
          g.globalAlpha = 0.85
          g.drawImage(
            hd.riverbankTransition,
            lx - ts * 0.12,
            ly - ts * 0.12,
            ts * 1.35,
            ts * 1.35,
          )
          g.restore()
        }
      } else if (t.depositId && w.deposits[t.depositId]?.resourceId === 'stone' && hd?.rockStates) {
        const ratio = w.deposits[t.depositId].remaining / worldGenerationConfig.depositAmount
        const frame = ratio > 0.75 ? 0 : ratio > 0.4 ? 1 : ratio > 0.15 ? 2 : 3
        g.drawImage(hd.rockStates, frame % 2 * 512, Math.floor(frame / 2) * 512, 512, 512, lx, ly - ts * 0.15, ts, ts)
      } else if (t.terrainId.endsWith('_deposit')) {
        // Softly shaded illustrated mineral outcrop
        g.fillStyle = 'rgba(32, 42, 30, 0.22)'
        g.beginPath()
        g.ellipse(
          lx + ts * 0.54,
          ly + ts * 0.7,
          ts * 0.34,
          ts * 0.16,
          0,
          0,
          Math.PI * 2,
        )
        g.fill()
        g.fillStyle =
          t.terrainId === 'ore_deposit'
            ? '#596360'
            : t.terrainId === 'clay_deposit'
              ? '#cb8b61'
              : '#b5bab0'
        g.beginPath()
        g.ellipse(
          lx + ts * 0.5,
          ly + ts * 0.54,
          ts * 0.28,
          ts * 0.2,
          -0.1,
          0,
          Math.PI * 2,
        )
        g.fill()
        g.fillStyle = 'rgba(255, 250, 232, 0.26)'
        g.beginPath()
        g.ellipse(
          lx + ts * 0.43,
          ly + ts * 0.47,
          ts * 0.13,
          ts * 0.075,
          -0.2,
          0,
          Math.PI * 2,
        )
        g.fill()
      }
    }
  }

  // === LAYER 7: Natural Objects (HD WebP Trees & Bamboo + Ground Details, depth-sorted) ===
  if (options.objectsVisible) {
    const objs =
      options.chunkObjects ??
      Object.values(w.objects).filter(
        (o) =>
          o.x >= startX - 1 && o.x <= endX && o.y >= startY && o.y <= endY + 1,
      )
    const sorted = [...objs].sort((a, b) => a.y - b.y || a.x - b.x)

    for (const o of sorted) {
      const cx = (o.x - startX + 0.5) * ts
      const cy = (o.y - startY + 0.5) * ts
      const scaleVar = 0.9 + deterministicHash(o.x, o.y, 9) * 0.22

      if (o.assetKey === 'tree' && hd?.timberTree) {
        const dw = ts * 1.65 * scaleVar
        const dh = dw * 1.5
        const groundY = cy + ts * 0.32
        const sh = g.createRadialGradient(
          cx + ts * 0.14,
          groundY,
          ts * 0.06,
          cx + ts * 0.14,
          groundY,
          dw * 0.42,
        )
        sh.addColorStop(0, 'rgba(20, 38, 22, 0.32)')
        sh.addColorStop(1, 'rgba(20, 38, 22, 0)')
        g.fillStyle = sh
        g.beginPath()
        g.ellipse(
          cx + ts * 0.14,
          groundY,
          dw * 0.42,
          dw * 0.19,
          0,
          0,
          Math.PI * 2,
        )
        g.fill()
        g.drawImage(hd.timberTree, cx - dw * 0.5, groundY - dh * 0.87, dw, dh)
        continue
      }

      if (o.assetKey === 'bamboo' && hd?.bambooClump) {
        const dw = ts * 1.45 * scaleVar
        const dh = dw * 1.5
        const groundY = cy + ts * 0.34
        const sh = g.createRadialGradient(
          cx + ts * 0.1,
          groundY,
          ts * 0.05,
          cx + ts * 0.1,
          groundY,
          dw * 0.38,
        )
        sh.addColorStop(0, 'rgba(20, 38, 22, 0.28)')
        sh.addColorStop(1, 'rgba(20, 38, 22, 0)')
        g.fillStyle = sh
        g.beginPath()
        g.ellipse(
          cx + ts * 0.1,
          groundY,
          dw * 0.38,
          dw * 0.16,
          0,
          0,
          Math.PI * 2,
        )
        g.fill()
        g.drawImage(hd.bambooClump, cx - dw * 0.5, groundY - dh * 0.88, dw, dh)
        continue
      }

      if (o.x < startX || o.x >= endX || o.y < startY || o.y >= endY) continue

        if ((o.assetKey === 'boulder' || o.assetKey === 'pebble') && hd?.rockStates) {
          const initial = worldGenerationConfig.objects.find(def => def.id === o.definitionId)?.amount ?? o.remaining
          const remaining = initial > 0 ? o.remaining / initial : 0
          const frame = remaining > 0.75 ? 0 : remaining > 0.4 ? 1 : remaining > 0.15 ? 2 : 3
          const size = ts * (o.assetKey === 'boulder' ? 1.3 : 0.7)
          g.drawImage(hd.rockStates, frame % 2 * 512, Math.floor(frame / 2) * 512, 512, 512, cx - size / 2, cy + ts * 0.35 - size * 0.88, size, size)
          continue
        }
        switch (o.assetKey) {
        case 'tree': {
          g.fillStyle = 'rgba(24, 42, 28, 0.28)'
          g.beginPath()
          g.ellipse(
            cx + ts * 0.1,
            cy + ts * 0.28,
            ts * 0.4,
            ts * 0.2,
            0,
            0,
            Math.PI * 2,
          )
          g.fill()
          g.fillStyle = '#6f5136'
          g.fillRect(cx - ts * 0.07, cy - ts * 0.06, ts * 0.14, ts * 0.34)
          g.fillStyle = '#3d7243'
          g.beginPath()
          g.arc(cx, cy - ts * 0.12, ts * 0.36, 0, Math.PI * 2)
          g.fill()
          break
        }
        case 'bamboo': {
          g.fillStyle = '#537e47'
          g.fillRect(cx - ts * 0.1, cy - ts * 0.25, ts * 0.2, ts * 0.5)
          break
        }
        case 'tuft': {
          g.fillStyle = '#5c853d'
          g.beginPath()
          g.arc(cx - ts * 0.09, cy + ts * 0.06, ts * 0.12, 0, Math.PI * 2)
          g.arc(cx + ts * 0.09, cy + ts * 0.08, ts * 0.1, 0, Math.PI * 2)
          g.fill()
          break
        }
        default: {
          const r = o.assetKey === 'boulder' ? ts * 0.26 : ts * 0.16
          g.fillStyle = 'rgba(28, 36, 30, 0.22)'
          g.beginPath()
          g.ellipse(
            cx + ts * 0.05,
            cy + r * 0.56,
            r * 1.05,
            r * 0.48,
            0,
            0,
            Math.PI * 2,
          )
          g.fill()
          g.fillStyle = '#889088'
          g.beginPath()
          g.ellipse(cx, cy + ts * 0.02, r, r * 0.72, 0, 0, Math.PI * 2)
          g.fill()
          g.fillStyle = '#c0c5b8'
          g.beginPath()
          g.ellipse(
            cx - r * 0.22,
            cy - r * 0.2,
            r * 0.55,
            r * 0.34,
            -0.2,
            0,
            Math.PI * 2,
          )
          g.fill()
        }
      }
    }
  }

  // === LAYER 8: Optional Dev Spawn Bounds ===
  if (options.spawnVisible) {
    const s = w.spawn
    const ix0 = Math.max(startX, s.x)
    const iy0 = Math.max(startY, s.y)
    const ix1 = Math.min(endX, s.x + s.width)
    const iy1 = Math.min(endY, s.y + s.height)
    if (ix1 > ix0 && iy1 > iy0) {
      g.fillStyle = 'rgba(255, 245, 163, 0.14)'
      g.fillRect(
        (ix0 - startX) * ts,
        (iy0 - startY) * ts,
        (ix1 - ix0) * ts,
        (iy1 - iy0) * ts,
      )
    }
  }

  // === LAYER 9: Optional Logical Tile Grid (Build Mode / Dev Mode only) ===
  if (options.gridVisible) {
    g.beginPath()
    g.lineWidth = Math.max(1, ts / 32)
    g.strokeStyle = 'rgba(31, 43, 30, 0.18)'
    for (let x = 0; x <= tilesW; x++) {
      g.moveTo(x * ts, 0)
      g.lineTo(x * ts, chunkPxH)
    }
    for (let y = 0; y <= tilesH; y++) {
      g.moveTo(0, y * ts)
      g.lineTo(chunkPxW, y * ts)
    }
    g.stroke()
  }

  g.restore()
}

export function paintLandscape(
  g: Brush,
  w: WorldState,
  objectsVisible: boolean,
  spawnVisible: boolean,
  gridVisible: boolean,
) {
  paintLandscapeChunk(g, w, 0, 0, w.width, w.height, w.tileSizePx, {
    objectsVisible,
    spawnVisible,
    gridVisible,
  })
}
