import type { WorldState, TerrainType } from '@langta/simulation'

export type WorldNaturalObject = WorldState['objects'][string]

export const TERRAIN_PALETTE: Record<TerrainType, string> = {
  grass: '#8eb35c',
  fertile_soil: '#7e9f4e',
  dirt: '#c5ab76',
  sand: '#e2cc99',
  forest: '#5c8446',
  shallow_water: '#6eb8ad',
  deep_water: '#3f868d',
  clay_deposit: '#c1855c',
  stone_deposit: '#9ca49a',
  ore_deposit: '#7d857b',
}

type Brush = CanvasRenderingContext2D

export interface ChunkPaintOptions {
  objectsVisible: boolean
  spawnVisible: boolean
  gridVisible: boolean
  /** Pre-indexed natural objects inside or near this chunk for O(1) lookup */
  chunkObjects?: WorldNaturalObject[]
}

function deterministicHash(x: number, y: number, salt = 0): number {
  let h = (x * 374761393 + y * 668265263 + salt * 1442695041) | 0
  h = ((h ^ (h >> 13)) * 1274126177) | 0
  return ((h ^ (h >> 16)) >>> 0) / 4294967295
}

/**
 * Stylized High-Resolution 2D Seamless Terrain Chunk Painter (Non-Pixel Art).
 * Decouples logical tile coordinates from HD texture resolution (`tileRenderPx`).
 * Renders seamless feathered terrain transitions, organic riverbanks,
 * sunlit grass/wildflower ground details, soft shadows, and 3/4 illustrated foliage.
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

  g.save()
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'high'
  g.clearRect(0, 0, chunkPxW, chunkPxH)

  // 1. Base seamless terrain fill
  for (let ty = startY; ty < endY; ty++) {
    for (let tx = startX; tx < endX; tx++) {
      const t = w.tiles[ty * w.width + tx]
      if (!t) continue
      const lx = (tx - startX) * ts
      const ly = (ty - startY) * ts
      g.fillStyle = TERRAIN_PALETTE[t.terrainId]
      g.fillRect(lx - 0.5, ly - 0.5, ts + 1, ts + 1)
    }
  }

  // 2. Seamless neighbor terrain blending (eliminates boxy tile edges)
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
        // Only blend land-to-land or shallow-to-deep smoothly; shoreline handled in pass 3
        if (Boolean(nb.waterBody) !== Boolean(t.waterBody)) continue

        const nbColor = TERRAIN_PALETTE[nb.terrainId]
        const blendSpan = ts * 0.42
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
        g.globalAlpha = 0.52
        g.fillStyle = grad
        g.fillRect(lx, ly, ts, ts)
        g.restore()
      }
    }
  }

  // 3. Hand-painted ground variation, sunlit patches, wildflowers, mineral outcrops & water shimmer
  for (let ty = startY; ty < endY; ty++) {
    for (let tx = startX; tx < endX; tx++) {
      const t = w.tiles[ty * w.width + tx]
      if (!t) continue
      const lx = (tx - startX) * ts
      const ly = (ty - startY) * ts
      const r1 = deterministicHash(tx, ty, 1)
      const r2 = deterministicHash(tx, ty, 2)
      const r3 = deterministicHash(tx, ty, 3)

      if (t.waterBody) {
        // Natural curved sandy riverbank & gentle water foam against adjacent land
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
          bankGrad.addColorStop(0, 'rgba(222, 203, 152, 0.88)')
          bankGrad.addColorStop(0.55, 'rgba(235, 246, 238, 0.32)')
          bankGrad.addColorStop(1, 'rgba(110, 184, 173, 0)')
          g.fillStyle = bankGrad
          g.fillRect(rx, ry, rw, rh)
        }
        if (landTop) drawBank(lx, ly, lx, ly + ts * 0.38, lx, ly, ts, ts * 0.38)
        if (landBottom)
          drawBank(
            lx,
            ly + ts,
            lx,
            ly + ts * 0.62,
            lx,
            ly + ts * 0.62,
            ts,
            ts * 0.38,
          )
        if (landLeft)
          drawBank(lx, ly, lx + ts * 0.38, ly, lx, ly, ts * 0.38, ts)
        if (landRight)
          drawBank(
            lx + ts,
            ly,
            lx + ts * 0.62,
            ly,
            lx + ts * 0.62,
            ly,
            ts * 0.38,
            ts,
          )

        // Soft organic water shimmer ripples
        if (r1 < 0.45) {
          g.fillStyle =
            t.terrainId === 'deep_water'
              ? 'rgba(176, 230, 228, 0.24)'
              : 'rgba(232, 250, 244, 0.34)'
          g.beginPath()
          g.ellipse(
            lx + ts * (0.25 + r2 * 0.5),
            ly + ts * (0.28 + r3 * 0.44),
            ts * (0.18 + r2 * 0.14),
            ts * 0.055,
            0,
            0,
            Math.PI * 2,
          )
          g.fill()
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
      } else if (
        t.terrainId === 'grass' ||
        t.terrainId === 'fertile_soil' ||
        t.terrainId === 'forest'
      ) {
        // Soft painterly sunlit & shaded meadow patches (seamless organic brushwork)
        if (r1 < 0.42) {
          const rad = ts * (0.28 + r2 * 0.24)
          const cx = lx + ts * (0.2 + r2 * 0.6)
          const cy = ly + ts * (0.2 + r3 * 0.6)
          const patch = g.createRadialGradient(cx, cy, 0, cx, cy, rad)
          patch.addColorStop(0, 'rgba(232, 242, 168, 0.22)')
          patch.addColorStop(1, 'rgba(232, 242, 168, 0)')
          g.fillStyle = patch
          g.beginPath()
          g.arc(cx, cy, rad, 0, Math.PI * 2)
          g.fill()
        } else if (r1 > 0.72) {
          const rad = ts * (0.26 + r2 * 0.22)
          const cx = lx + ts * (0.25 + r3 * 0.5)
          const cy = ly + ts * (0.25 + r2 * 0.5)
          const patch = g.createRadialGradient(cx, cy, 0, cx, cy, rad)
          patch.addColorStop(0, 'rgba(56, 88, 38, 0.14)')
          patch.addColorStop(1, 'rgba(56, 88, 38, 0)')
          g.fillStyle = patch
          g.beginPath()
          g.arc(cx, cy, rad, 0, Math.PI * 2)
          g.fill()
        }

        // Delicate wildflower & grass blade accents on open meadow
        if (t.terrainId === 'grass' && r3 > 0.84) {
          g.fillStyle = r2 > 0.5 ? '#fff7d4' : '#f7d37e'
          g.beginPath()
          g.arc(
            lx + ts * (0.25 + r1 * 0.5),
            ly + ts * (0.25 + r2 * 0.5),
            ts * 0.045,
            0,
            Math.PI * 2,
          )
          g.fill()
        }
      } else {
        // Warm organic sand/dirt highlights
        if (r1 < 0.45) {
          const cx = lx + ts * (0.3 + r2 * 0.4)
          const cy = ly + ts * (0.3 + r3 * 0.4)
          const patch = g.createRadialGradient(cx, cy, 0, cx, cy, ts * 0.34)
          patch.addColorStop(0, 'rgba(255, 242, 206, 0.26)')
          patch.addColorStop(1, 'rgba(255, 242, 206, 0)')
          g.fillStyle = patch
          g.beginPath()
          g.arc(cx, cy, ts * 0.34, 0, Math.PI * 2)
          g.fill()
        }
      }
    }
  }

  // 4. Illustrated 3/4 natural objects (trees, bamboo, tufts, rocks) with soft drop shadows
  if (options.objectsVisible) {
    const objs =
      options.chunkObjects ??
      Object.values(w.objects).filter(
        (o) => o.x >= startX && o.x < endX && o.y >= startY && o.y < endY,
      )
    // Depth sort top-to-bottom within chunk so southern canopies overlap northern trunks cleanly
    const sorted = [...objs].sort((a, b) => a.y - b.y || a.x - b.x)
    for (const o of sorted) {
      const cx = (o.x - startX + 0.5) * ts
      const cy = (o.y - startY + 0.5) * ts
      switch (o.assetKey) {
        case 'tree': {
          // Soft ambient drop shadow
          const shadow = g.createRadialGradient(
            cx + ts * 0.1,
            cy + ts * 0.28,
            ts * 0.05,
            cx + ts * 0.1,
            cy + ts * 0.28,
            ts * 0.44,
          )
          shadow.addColorStop(0, 'rgba(24, 42, 28, 0.34)')
          shadow.addColorStop(1, 'rgba(24, 42, 28, 0)')
          g.fillStyle = shadow
          g.beginPath()
          g.ellipse(
            cx + ts * 0.1,
            cy + ts * 0.28,
            ts * 0.44,
            ts * 0.22,
            0,
            0,
            Math.PI * 2,
          )
          g.fill()

          // Tapered hand-painted trunk
          g.fillStyle = '#6f5136'
          g.beginPath()
          g.moveTo(cx - ts * 0.1, cy + ts * 0.28)
          g.lineTo(cx - ts * 0.06, cy - ts * 0.06)
          g.lineTo(cx + ts * 0.06, cy - ts * 0.06)
          g.lineTo(cx + ts * 0.1, cy + ts * 0.28)
          g.closePath()
          g.fill()

          // Lush multi-layered rounded foliage canopy with top-left sunlit rim
          g.fillStyle = '#2f5f3e'
          g.beginPath()
          g.arc(cx + ts * 0.04, cy - ts * 0.06, ts * 0.38, 0, Math.PI * 2)
          g.fill()
          g.fillStyle = '#477e4b'
          g.beginPath()
          g.arc(cx - ts * 0.04, cy - ts * 0.13, ts * 0.34, 0, Math.PI * 2)
          g.fill()
          g.fillStyle = '#6da15a'
          g.beginPath()
          g.arc(cx - ts * 0.1, cy - ts * 0.2, ts * 0.23, 0, Math.PI * 2)
          g.fill()
          g.fillStyle = '#9bc472'
          g.beginPath()
          g.arc(cx - ts * 0.14, cy - ts * 0.25, ts * 0.12, 0, Math.PI * 2)
          g.fill()
          break
        }
        case 'bamboo': {
          g.fillStyle = 'rgba(24, 42, 28, 0.24)'
          g.beginPath()
          g.ellipse(
            cx + ts * 0.06,
            cy + ts * 0.28,
            ts * 0.34,
            ts * 0.14,
            0,
            0,
            Math.PI * 2,
          )
          g.fill()
          for (let i = -1; i <= 1; i++) {
            const bx = cx + i * ts * 0.14
            g.strokeStyle = i === 0 ? '#5b8a49' : '#4a753d'
            g.lineWidth = Math.max(2.5, ts * 0.075)
            g.lineCap = 'round'
            g.beginPath()
            g.moveTo(bx, cy + ts * 0.26)
            g.quadraticCurveTo(
              bx + i * ts * 0.04,
              cy,
              bx + i * ts * 0.08,
              cy - ts * 0.32,
            )
            g.stroke()
            g.fillStyle = '#7db05d'
            g.beginPath()
            g.ellipse(
              bx + i * ts * 0.08,
              cy - ts * 0.22,
              ts * 0.17,
              ts * 0.08,
              i * 0.35,
              0,
              Math.PI * 2,
            )
            g.fill()
          }
          break
        }
        case 'tuft': {
          g.fillStyle = '#628a42'
          g.beginPath()
          g.arc(cx - ts * 0.09, cy + ts * 0.06, ts * 0.13, 0, Math.PI * 2)
          g.arc(cx + ts * 0.09, cy + ts * 0.08, ts * 0.11, 0, Math.PI * 2)
          g.fill()
          g.fillStyle = '#89b35b'
          g.beginPath()
          g.arc(cx - ts * 0.05, cy + ts * 0.02, ts * 0.08, 0, Math.PI * 2)
          g.fill()
          break
        }
        default: {
          const r = o.assetKey === 'boulder' ? ts * 0.3 : ts * 0.19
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

/**
 * Full-world painter retained for compatibility with small exports / tools.
 */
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
