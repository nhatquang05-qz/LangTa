import type { WorldState, TerrainType } from '@langta/simulation'

export const TERRAIN_PALETTE: Record<TerrainType, string> = {
  grass: '#abc17b',
  fertile_soil: '#a0b96d',
  dirt: '#bbab77',
  sand: '#dec797',
  forest: '#76955e',
  shallow_water: '#80b8ac',
  deep_water: '#599b98',
  clay_deposit: '#be8967',
  stone_deposit: '#9fa59a',
  ore_deposit: '#898f84',
}

type Brush = CanvasRenderingContext2D

function rect(
  g: Brush,
  color: string,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  g.fillStyle = color
  g.fillRect(x, y, w, h)
}

// Each tile uses a 12-unit pixel art pattern scaled to world.tileSizePx.
export function paintLandscape(
  g: Brush,
  w: WorldState,
  objectsVisible: boolean,
  spawnVisible: boolean,
  gridVisible: boolean,
) {
  const pixelWidth = w.width * w.tileSizePx
  const pixelHeight = w.height * w.tileSizePx
  g.save()
  g.clearRect(0, 0, pixelWidth, pixelHeight)
  g.scale(w.tileSizePx / 12, w.tileSizePx / 12)
  for (const t of w.tiles) {
    const x = t.x * 12,
      y = t.y * 12
    rect(g, TERRAIN_PALETTE[t.terrainId], x, y, 12, 12)
    const offset = (t.x * 17 + t.y * 13) % 7
    if (t.waterBody) {
      if (offset < 4)
        rect(
          g,
          t.terrainId === 'deep_water' ? '#75ada5' : '#a0ccba',
          x + offset,
          y + 2 + offset,
          4,
          1,
        )
    } else if (t.terrainId.endsWith('_deposit')) {
      rect(g, '#696e60', x + 3, y + 6, 7, 3)
      rect(
        g,
        t.terrainId === 'ore_deposit' ? '#595f5b' : '#d2b69b',
        x + 4,
        y + 4,
        4,
        3,
      )
    } else if (
      t.terrainId === 'forest' ||
      t.terrainId === 'grass' ||
      t.terrainId === 'fertile_soil'
    ) {
      rect(g, '#68843b40', x + offset, y + 4, 2, 1)
      rect(g, '#edf1af55', x + offset + 2, y + 3, 1, 2)
    } else rect(g, '#f6e2a855', x + offset, y + 6, 2, 1)
  }
  if (objectsVisible)
    for (const o of Object.values(w.objects)) {
      const x = o.x * 12,
        y = o.y * 12
      switch (o.assetKey) {
        case 'tree':
          rect(g, '#677f50', x + 3, y + 9, 8, 2)
          rect(g, '#796745', x + 5, y + 6, 2, 5)
          rect(g, '#3d6b4b', x + 1, y + 4, 10, 4)
          rect(g, '#528252', x + 2, y + 2, 8, 5)
          rect(g, '#77a263', x + 4, y, 4, 4)
          break
        case 'bamboo':
          for (let i = 0; i < 3; i++) {
            rect(g, '#557948', x + 2 + i * 3, y + 1 + i, 1, 10 - i)
            rect(g, '#416e49', x + i * 3, y + 2 + i, 4, 2)
          }
          break
        case 'tuft':
          rect(g, '#77984e', x + 3, y + 6, 2, 3)
          rect(g, '#769148', x + 6, y + 4, 1, 4)
          break
        default: {
          const size = o.assetKey === 'boulder' ? 7 : 4
          rect(g, '#778278', x + 2, y + 6, size, 3)
          rect(g, '#bfc3ab', x + 3, y + 4, size - 2, 3)
        }
      }
    }
  if (spawnVisible) {
    const s = w.spawn
    rect(g, '#fff5a32a', s.x * 12, s.y * 12, s.width * 12, s.height * 12)
    g.strokeStyle = '#fff1bc'
    g.lineWidth = 0.75
    g.strokeRect(
      s.x * 12 + 0.5,
      s.y * 12 + 0.5,
      s.width * 12 - 1,
      s.height * 12 - 1,
    )
    for (const b of s.buildings) {
      const x = b.x * 12 + 2,
        y = b.y * 12 + 2,
        wide = b.width * 12 - 4,
        high = b.height * 12 - 4
      rect(
        g,
        b.definitionId === 'storehouse' ? '#756751' : '#b07651',
        x,
        y,
        wide,
        high,
      )
      rect(g, '#ead8a1', x + 2, y + 3, wide - 4, 2)
      rect(g, '#e5ce97', x + wide / 2 - 2, y + high - 6, 4, 6)
    }
    for (const p of s.villagers) {
      rect(g, '#695d44', p.x * 12 + 4, p.y * 12 + 5, 4, 4)
      rect(g, '#f6dfa2', p.x * 12 + 5, p.y * 12 + 3, 2, 3)
    }
  }
  if (gridVisible) {
    g.beginPath()
    g.lineWidth = 0.45
    g.strokeStyle = '#28473566'
    for (let x = 0; x <= w.width; x++) {
      g.moveTo(x * 12, 0)
      g.lineTo(x * 12, w.height * 12)
    }
    for (let y = 0; y <= w.height; y++) {
      g.moveTo(0, y * 12)
      g.lineTo(w.width * 12, y * 12)
    }
    g.stroke()
  }
  g.restore()
}
