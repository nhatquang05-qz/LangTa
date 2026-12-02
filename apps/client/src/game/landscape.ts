import type { WorldState, TerrainType } from '@langta/simulation'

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
): CanvasPattern | null {
  if (!img) return null
  const pat = g.createPattern(img, 'repeat')
  if (!pat) return null
  // World-space aligned pattern: 256px texture spans 4x4 logical tiles (at 64px/tile)
  // so chunk boundaries stitch pixel-perfectly and ground never looks repetitively tiled.
  if (typeof DOMMatrix !== 'undefined' && 'setTransform' in pat) {
    const scale = (tileRenderPx * 4) / 256
    const m = new DOMMatrix()
      .translate(-startX * tileRenderPx, -startY * tileRenderPx)
      .scale(scale, scale)
    pat.setTransform(m)
  }
  return pat
}

/**
 * Stylized High-Resolution 2D Seamless Terrain Chunk Painter (Non-Pixel Art).
 * Uses real HD WebP terrain patterns (grass, dirt, water, riverbank) and HD tree/bamboo sprites
 * when loaded, while seamlessly falling back to painterly procedural rendering for unproduced biomes.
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
  const grassPat = makeWorldPattern(g, hd?.grass, startX, startY, ts)
  const dirtPat = makeWorldPattern(g, hd?.dirt, startX, startY, ts)
  const waterPat = makeWorldPattern(g, hd?.shallowWater, startX, startY, ts)

  const fillTerrainBase = (
    terrainId: TerrainType,
    lx: number,
    ly: number,
    rw: number,
    rh: number,
  ) => {
    if (
      (terrainId === 'grass' ||
        terrainId === 'fertile_soil' ||
        terrainId === 'forest') &&
      grassPat
    ) {
      g.fillStyle = grassPat
      g.fillRect(lx, ly, rw, rh)
      if (terrainId === 'fertile_soil') {
        g.fillStyle = 'rgba(72, 102, 34, 0.22)'
        g.fillRect(lx, ly, rw, rh)
      } else if (terrainId === 'forest') {
        g.fillStyle = 'rgba(28, 62, 26, 0.32)'
        g.fillRect(lx, ly, rw, rh)
      }
      return
    }
    if ((terrainId === 'dirt' || terrainId === 'sand') && dirtPat) {
      g.fillStyle = dirtPat
      g.fillRect(lx, ly, rw, rh)
      if (terrainId === 'sand') {
        g.fillStyle = 'rgba(248, 232, 190, 0.42)'
        g.fillRect(lx, ly, rw, rh)
      }
      return
    }
    if (
      (terrainId === 'shallow_water' || terrainId === 'deep_water') &&
      waterPat
    ) {
      g.fillStyle = waterPat
      g.fillRect(lx, ly, rw, rh)
      if (terrainId === 'deep_water') {
        g.fillStyle = 'rgba(18, 66, 78, 0.4)'
        g.fillRect(lx, ly, rw, rh)
      }
      return
    }
    g.fillStyle = TERRAIN_PALETTE[terrainId]
    g.fillRect(lx, ly, rw, rh)
  }

  g.save()
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'high'
  g.clearRect(0, 0, chunkPxW, chunkPxH)

  // 1. Base seamless HD terrain fill (world-space pattern aligned across chunks)
  for (let ty = startY; ty < endY; ty++) {
    for (let tx = startX; tx < endX; tx++) {
      const t = w.tiles[ty * w.width + tx]
      if (!t) continue
      const lx = (tx - startX) * ts
      const ly = (ty - startY) * ts
      fillTerrainBase(t.terrainId, lx - 0.5, ly - 0.5, ts + 1, ts + 1)
    }
  }

  // 2. Seamless neighbor terrain blending (eliminates boxy tile borders)
  const neighbors: ReadonlyArray<[number, number]> = [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ]

  for (let ty = startY; ty < endY; ty++) {
    for (let tx = startX; tx < endX; tx++) {
      const t = w.tiles[ty * w.width + tx]
      if (!t) continue
      const lx = (tx - startX) * ts
      const ly = (ty - startY) * ts

      for (const [dx, dy] of neighbors) {
        const nb = getTile(tx + dx, ty + dy)
        if (!nb || nb.terrainId === t.terrainId) continue
        if (Boolean(nb.waterBody) !== Boolean(t.waterBody)) continue

        const nbColor = TERRAIN_PALETTE[nb.terrainId]
        const blendSpan = ts * 0.45
        let grad: CanvasGradient
        if (dx === -1) {
          grad = g.createLinearGradient(lx, ly, lx + blendSpan, ly)
        } else if (dx === 1) {
          grad = g.createLinearGradient(lx + ts, ly, lx + ts - blendSpan, ly)
        } else if (dy === -1) {
          grad = g.createLinearGradient(lx, ly, lx, ly + blendSpan)
        } else {
          grad = g.createLinearGradient(lx, ly + ts, lx, ly + ts - blendSpan)
        }
        grad.addColorStop(0, nbColor)
        grad.addColorStop(1, 'rgba(0,0,0,0)')
        g.save()
        g.globalAlpha = 0.48
        g.fillStyle = grad
        g.fillRect(lx, ly, ts, ts)
        g.restore()
      }
    }
  }

  // 3. Natural riverbanks (smooth feathered shoreline + selective HD riverbank accent) & mineral deposits
  for (let ty = startY; ty < endY; ty++) {
    for (let tx = startX; tx < endX; tx++) {
      const t = w.tiles[ty * w.width + tx]
      if (!t) continue
      const lx = (tx - startX) * ts
      const ly = (ty - startY) * ts

      if (t.waterBody) {
        const landTop = !getTile(tx, ty - 1)?.waterBody
        const landBottom = !getTile(tx, ty + 1)?.waterBody
        const landLeft = !getTile(tx - 1, ty)?.waterBody
        const landRight = !getTile(tx + 1, ty)?.waterBody

        const drawBank = (
          x0: number,
          y0: number,
          x1: number,
          y1: number,
          rx: number,
          ry: number,
          rw: number,
          rh: number,
        ) => {
          const bankGrad = g.createLinearGradient(x0, y0, x1, y1)
          bankGrad.addColorStop(0, 'rgba(196, 152, 94, 0.88)')
          bankGrad.addColorStop(0.45, 'rgba(224, 212, 168, 0.44)')
          bankGrad.addColorStop(0.75, 'rgba(235, 248, 240, 0.24)')
          bankGrad.addColorStop(1, 'rgba(79, 143, 126, 0)')
          g.fillStyle = bankGrad
          g.fillRect(rx, ry, rw, rh)
        }
        if (landTop) drawBank(lx, ly, lx, ly + ts * 0.42, lx, ly, ts, ts * 0.42)
        if (landBottom)
          drawBank(
            lx,
            ly + ts,
            lx,
            ly + ts * 0.58,
            lx,
            ly + ts * 0.58,
            ts,
            ts * 0.42,
          )
        if (landLeft)
          drawBank(lx, ly, lx + ts * 0.42, ly, lx, ly, ts * 0.42, ts)
        if (landRight)
          drawBank(
            lx + ts,
            ly,
            lx + ts * 0.58,
            ly,
            lx + ts * 0.58,
            ly,
            ts * 0.42,
            ts,
          )

        // Selectively apply HD diagonal riverbank_transition ONLY on matching NW inner-bend corners
        // (its artwork has grassy land on top-left and water on bottom-right)
        if (
          hd?.riverbankTransition &&
          landLeft &&
          landTop &&
          !landRight &&
          !landBottom
        ) {
          g.drawImage(
            hd.riverbankTransition,
            lx - ts * 0.28,
            ly - ts * 0.28,
            ts * 1.4,
            ts * 1.4,
          )
        }
      } else if (t.terrainId.endsWith('_deposit')) {
        // Softly shaded illustrated mineral outcrop
        g.fillStyle = 'rgba(32, 42, 30, 0.24)'
        g.beginPath()
        g.ellipse(
          lx + ts * 0.54,
          ly + ts * 0.7,
          ts * 0.36,
          ts * 0.17,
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
          ts * 0.3,
          ts * 0.21,
          -0.1,
          0,
          Math.PI * 2,
        )
        g.fill()
        g.fillStyle = 'rgba(255, 250, 232, 0.28)'
        g.beginPath()
        g.ellipse(
          lx + ts * 0.43,
          ly + ts * 0.47,
          ts * 0.14,
          ts * 0.08,
          -0.2,
          0,
          Math.PI * 2,
        )
        g.fill()
      } else if (!grassPat && !dirtPat) {
        // Procedural sunlit accents only when HD textures aren't loaded yet
        const r1 = deterministicHash(tx, ty, 1)
        const r2 = deterministicHash(tx, ty, 2)
        if (r1 < 0.35) {
          const cx = lx + ts * (0.25 + r2 * 0.5)
          const cy = ly + ts * (0.25 + r1 * 0.5)
          const patch = g.createRadialGradient(cx, cy, 0, cx, cy, ts * 0.32)
          patch.addColorStop(0, 'rgba(232, 242, 168, 0.22)')
          patch.addColorStop(1, 'rgba(232, 242, 168, 0)')
          g.fillStyle = patch
          g.beginPath()
          g.arc(cx, cy, ts * 0.32, 0, Math.PI * 2)
          g.fill()
        }
      }
    }
  }

  // 4. Natural Objects: HD WebP Trees & Bamboo + Procedural Rocks/Tufts (depth-sorted top-to-bottom)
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
        const dh = dw * 1.5 // 512x768 aspect ratio
        const groundY = cy + ts * 0.32
        // Soft ground shadow
        const sh = g.createRadialGradient(
          cx + ts * 0.14,
          groundY,
          ts * 0.06,
          cx + ts * 0.14,
          groundY,
          dw * 0.42,
        )
        sh.addColorStop(0, 'rgba(20, 38, 22, 0.34)')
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
        const dh = dw * 1.5 // 512x768 aspect ratio
        const groundY = cy + ts * 0.34
        const sh = g.createRadialGradient(
          cx + ts * 0.1,
          groundY,
          ts * 0.05,
          cx + ts * 0.1,
          groundY,
          dw * 0.38,
        )
        sh.addColorStop(0, 'rgba(20, 38, 22, 0.3)')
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

      // Skip lookahead objects outside this chunk if they are small ground details
      if (o.x < startX || o.x >= endX || o.y < startY || o.y >= endY) continue

      switch (o.assetKey) {
        case 'tree': {
          g.fillStyle = 'rgba(24, 42, 28, 0.3)'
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
          const r = o.assetKey === 'boulder' ? ts * 0.28 : ts * 0.17
          g.fillStyle = 'rgba(28, 36, 30, 0.25)'
          g.beginPath()
          g.ellipse(
            cx + ts * 0.05,
            cy + r * 0.56,
            r * 1.1,
            r * 0.52,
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

  // 5. Optional spawn bounds (Dev Mode only)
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

  // 6. Optional logical tile grid (hidden in normal gameplay; shown in Build or Dev Mode)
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
