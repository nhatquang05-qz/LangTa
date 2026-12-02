import { useEffect, useRef, useState } from 'react'
import { catalogs } from '@langta/game-data'
import { TERRAIN_PALETTE } from '../game/landscape'

type ShowcaseCategory =
  | 'scale_comparison'
  | 'terrain'
  | 'buildings'
  | 'trees'
  | 'villagers'
  | 'crops'
  | 'animals'
  | 'icons'

type BgMode = 'checker' | 'meadow' | 'dark' | 'paper'

interface ShowcaseItem {
  id: string
  name: string
  category: ShowcaseCategory
  filePath: string
  sourceWidth: number
  sourceHeight: number
  displayWidth: number
  displayHeight: number
  footprint?: { width: number; height: number }
  origin: { x: number; y: number }
  animated?: boolean
}

const SHOWCASE_ITEMS: ShowcaseItem[] = [
  {
    id: 'scale_scene',
    name: 'So sánh tỷ lệ: Nhà tranh + Nông dân + Cây gỗ',
    category: 'scale_comparison',
    filePath: '/assets/buildings/building_straw_house.webp',
    sourceWidth: 512,
    sourceHeight: 512,
    displayWidth: 192,
    displayHeight: 128,
    footprint: { width: 2, height: 2 },
    origin: { x: 0.5, y: 0.85 },
    animated: true,
  },
  {
    id: 'terrain_grass',
    name: 'Đất cỏ liền mạch (Grass)',
    category: 'terrain',
    filePath: '/assets/terrain/terrain_grass.webp',
    sourceWidth: 256,
    sourceHeight: 256,
    displayWidth: 32,
    displayHeight: 32,
    footprint: { width: 1, height: 1 },
    origin: { x: 0, y: 0 },
  },
  {
    id: 'terrain_dirt',
    name: 'Đất nện / Đường làng (Dirt)',
    category: 'terrain',
    filePath: '/assets/terrain/terrain_dirt.webp',
    sourceWidth: 256,
    sourceHeight: 256,
    displayWidth: 32,
    displayHeight: 32,
    footprint: { width: 1, height: 1 },
    origin: { x: 0, y: 0 },
  },
  {
    id: 'terrain_shallow_water',
    name: 'Nước sông nông (Shallow Water)',
    category: 'terrain',
    filePath: '/assets/terrain/terrain_shallow_water.webp',
    sourceWidth: 256,
    sourceHeight: 256,
    displayWidth: 32,
    displayHeight: 32,
    footprint: { width: 1, height: 1 },
    origin: { x: 0, y: 0 },
  },
  {
    id: 'building_straw_house',
    name: 'Nhà tranh khởi đầu (2×2)',
    category: 'buildings',
    filePath: '/assets/buildings/building_straw_house.webp',
    sourceWidth: 512,
    sourceHeight: 512,
    displayWidth: 64,
    displayHeight: 74,
    footprint: { width: 2, height: 2 },
    origin: { x: 0.5, y: 0.85 },
  },
  {
    id: 'building_storehouse',
    name: 'Kho vật liệu khởi đầu (2×2)',
    category: 'buildings',
    filePath: '/assets/buildings/building_storehouse.webp',
    sourceWidth: 512,
    sourceHeight: 512,
    displayWidth: 64,
    displayHeight: 74,
    footprint: { width: 2, height: 2 },
    origin: { x: 0.5, y: 0.85 },
  },
  {
    id: 'building_communal_house',
    name: 'Đình làng (Landmark)',
    category: 'buildings',
    filePath: '/assets/buildings/building_communal_house.webp',
    sourceWidth: 1024,
    sourceHeight: 1024,
    displayWidth: 64,
    displayHeight: 74,
    footprint: { width: 2, height: 2 },
    origin: { x: 0.5, y: 0.85 },
  },
  {
    id: 'nature_timber_tree',
    name: 'Cây gỗ tự nhiên (1×1)',
    category: 'trees',
    filePath: '/assets/trees/nature_timber_tree.webp',
    sourceWidth: 512,
    sourceHeight: 768,
    displayWidth: 64,
    displayHeight: 96,
    footprint: { width: 1, height: 1 },
    origin: { x: 0.5, y: 0.88 },
  },
  {
    id: 'nature_bamboo_clump',
    name: 'Bụi tre làng (1×1)',
    category: 'trees',
    filePath: '/assets/trees/nature_bamboo_clump.webp',
    sourceWidth: 512,
    sourceHeight: 768,
    displayWidth: 64,
    displayHeight: 96,
    footprint: { width: 1, height: 1 },
    origin: { x: 0.5, y: 0.88 },
  },
  {
    id: 'villager_farmer_base',
    name: 'Nông dân mẫu (Áo bà ba + Nón lá)',
    category: 'villagers',
    filePath: '/assets/villagers/villager_farmer_base_sheet.webp',
    sourceWidth: 256,
    sourceHeight: 384,
    displayWidth: 28,
    displayHeight: 42,
    footprint: { width: 1, height: 1 },
    origin: { x: 0.5, y: 0.88 },
    animated: true,
  },
  {
    id: 'crop_paddy_stages',
    name: 'Lúa nước (4 giai đoạn)',
    category: 'crops',
    filePath: '/assets/crops/crop_paddy_stages.webp',
    sourceWidth: 1024,
    sourceHeight: 256,
    displayWidth: 32,
    displayHeight: 32,
    footprint: { width: 1, height: 1 },
    origin: { x: 0.5, y: 0.82 },
    animated: true,
  },
  {
    id: 'animal_chicken',
    name: 'Gà thả vườn',
    category: 'animals',
    filePath: '/assets/animals/animal_chicken_sheet.webp',
    sourceWidth: 256,
    sourceHeight: 256,
    displayWidth: 24,
    displayHeight: 24,
    footprint: { width: 1, height: 1 },
    origin: { x: 0.5, y: 0.82 },
    animated: true,
  },
  {
    id: 'icon_res_rice',
    name: 'Biểu tượng Gạo (128×128)',
    category: 'icons',
    filePath: '/assets/icons/resources/icon_res_rice.png',
    sourceWidth: 128,
    sourceHeight: 128,
    displayWidth: 24,
    displayHeight: 24,
    origin: { x: 0.5, y: 0.5 },
  },
]

interface Props {
  open: boolean
  onClose: () => void
}

export function AssetShowcaseModal({ open, onClose }: Props) {
  const [category, setCategory] = useState<ShowcaseCategory>('scale_comparison')
  const [selectedId, setSelectedId] = useState<string>('scale_scene')
  const [zoom, setZoom] = useState<number>(2)
  const [bgMode, setBgMode] = useState<BgMode>('checker')
  const [showFootprint, setShowFootprint] = useState<boolean>(true)
  const [showOrigin, setShowOrigin] = useState<boolean>(true)
  const [showDepthAnchor, setShowDepthAnchor] = useState<boolean>(true)
  const [playing, setPlaying] = useState<boolean>(true)
  const [frame, setFrame] = useState<number>(0)
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null)
  const [assetMissing, setAssetMissing] = useState<boolean>(true)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const filtered = SHOWCASE_ITEMS.filter((i) => i.category === category)
  const item =
    SHOWCASE_ITEMS.find((i) => i.id === selectedId) ??
    filtered[0] ??
    SHOWCASE_ITEMS[0]

  useEffect(() => {
    if (!open || !playing) return
    const timer = window.setInterval(() => {
      setFrame((f) => (f + 1) % 6)
    }, 220)
    return () => window.clearInterval(timer)
  }, [open, playing])

  // Attempt to load real HD asset from /assets/...; gracefully mark missing if procedural fallback active
  useEffect(() => {
    if (!open) return
    let cancelled = false
    const img = new Image()
    img.onload = () => {
      if (!cancelled) {
        setLoadedImg(img)
        setAssetMissing(false)
      }
    }
    img.onerror = () => {
      if (!cancelled) {
        setLoadedImg(null)
        setAssetMissing(true)
      }
    }
    img.src = item.filePath
    return () => {
      cancelled = true
    }
  }, [open, item.filePath])

  useEffect(() => {
    if (!open) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const W = canvas.width
    const H = canvas.height
    ctx.clearRect(0, 0, W, H)

    // Background
    if (bgMode === 'checker') {
      const sq = 16
      for (let y = 0; y < H; y += sq) {
        for (let x = 0; x < W; x += sq) {
          ctx.fillStyle = ((x / sq + y / sq) & 1) === 0 ? '#e8e4d8' : '#d6d0c0'
          ctx.fillRect(x, y, sq, sq)
        }
      }
    } else {
      ctx.fillStyle =
        bgMode === 'meadow'
          ? TERRAIN_PALETTE.grass
          : bgMode === 'dark'
            ? '#1c2b22'
            : '#faf8ef'
      ctx.fillRect(0, 0, W, H)
    }

    ctx.save()
    ctx.translate(W / 2, H / 2 + 24)
    ctx.scale(zoom, zoom)
    ctx.imageSmoothingEnabled = true

    const drawMockHouse = (ox: number, oy: number) => {
      // Soft shadow
      ctx.fillStyle = 'rgba(24, 42, 28, 0.28)'
      ctx.beginPath()
      ctx.ellipse(ox + 3, oy + 4, 34, 16, 0, 0, Math.PI * 2)
      ctx.fill()
      // Walls
      ctx.fillStyle = '#e5cfa2'
      ctx.fillRect(ox - 28, oy - 36, 56, 36)
      // Thatched roof
      ctx.fillStyle = '#c5924d'
      ctx.beginPath()
      ctx.moveTo(ox - 34, oy - 24)
      ctx.lineTo(ox, oy - 54)
      ctx.lineTo(ox + 34, oy - 24)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#5c4128'
      ctx.fillRect(ox - 6, oy - 16, 12, 16)
    }

    const drawMockTree = (ox: number, oy: number) => {
      ctx.fillStyle = 'rgba(24, 42, 28, 0.28)'
      ctx.beginPath()
      ctx.ellipse(ox + 3, oy + 2, 20, 9, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#6f5136'
      ctx.fillRect(ox - 4, oy - 26, 8, 28)
      ctx.fillStyle = '#2f5f3e'
      ctx.beginPath()
      ctx.arc(ox + 2, oy - 34, 22, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#4f8552'
      ctx.beginPath()
      ctx.arc(ox - 3, oy - 40, 18, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#86b868'
      ctx.beginPath()
      ctx.arc(ox - 7, oy - 46, 10, 0, Math.PI * 2)
      ctx.fill()
    }

    const drawMockVillager = (ox: number, oy: number, f: number) => {
      const bob = f % 2 === 1 ? -1.5 : 0
      const stride = [0, 2, 0, -2, 0, 1][f % 6]
      ctx.fillStyle = 'rgba(24, 42, 28, 0.32)'
      ctx.beginPath()
      ctx.ellipse(ox, oy + 2, 10, 4, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#36322d'
      ctx.fillRect(ox - 4, oy - 7 + stride * 0.4, 3, 8)
      ctx.fillRect(ox + 1, oy - 7 - stride * 0.4, 3, 8)
      ctx.fillStyle = '#6b4c35'
      ctx.fillRect(ox - 5, oy - 18 + bob, 10, 12)
      ctx.fillStyle = '#e5be94'
      ctx.beginPath()
      ctx.arc(ox, oy - 22 + bob, 4.5, 0, Math.PI * 2)
      ctx.fill()
      // Nón lá
      ctx.fillStyle = '#e5d093'
      ctx.beginPath()
      ctx.moveTo(ox - 9, oy - 24 + bob)
      ctx.lineTo(ox, oy - 31 + bob)
      ctx.lineTo(ox + 9, oy - 24 + bob)
      ctx.closePath()
      ctx.fill()
    }

    if (item.category === 'scale_comparison') {
      // Draw 6x3 logical 32px ground reference strip
      if (showFootprint) {
        ctx.strokeStyle = 'rgba(40, 80, 180, 0.45)'
        ctx.lineWidth = 0.8
        for (let gx = -3; gx <= 3; gx++) {
          ctx.beginPath()
          ctx.moveTo(gx * 32, -48)
          ctx.lineTo(gx * 32, 32)
          ctx.stroke()
        }
        for (let gy = -1; gy <= 1; gy++) {
          ctx.beginPath()
          ctx.moveTo(-96, gy * 32)
          ctx.lineTo(96, gy * 32)
          ctx.stroke()
        }
      }
      drawMockHouse(-42, 8)
      drawMockVillager(16, 12, frame)
      drawMockTree(60, 10)
    } else if (loadedImg) {
      const dx = -item.displayWidth * item.origin.x
      const dy = -item.displayHeight * item.origin.y
      ctx.drawImage(loadedImg, dx, dy, item.displayWidth, item.displayHeight)
    } else if (item.category === 'terrain') {
      ctx.fillStyle =
        item.id === 'terrain_dirt'
          ? TERRAIN_PALETTE.dirt
          : item.id === 'terrain_shallow_water'
            ? TERRAIN_PALETTE.shallow_water
            : TERRAIN_PALETTE.grass
      ctx.fillRect(-32, -32, 64, 64)
    } else if (item.category === 'buildings') {
      drawMockHouse(0, 8)
    } else if (item.category === 'trees') {
      drawMockTree(0, 10)
    } else if (item.category === 'villagers') {
      drawMockVillager(0, 10, frame)
    } else {
      ctx.fillStyle = '#c5924d'
      ctx.beginPath()
      ctx.arc(0, -8, 14, 0, Math.PI * 2)
      ctx.fill()
    }

    // Overlays (Logical footprint, Origin crosshair, Depth anchor line)
    if (
      showFootprint &&
      item.footprint &&
      item.category !== 'scale_comparison'
    ) {
      const fw = item.footprint.width * 32
      const fh = item.footprint.height * 32
      ctx.strokeStyle = '#2563eb'
      ctx.lineWidth = 1
      ctx.strokeRect(-fw / 2, -fh + 10, fw, fh)
    }
    if (showDepthAnchor) {
      ctx.strokeStyle = '#dc2626'
      ctx.lineWidth = 0.8
      ctx.setLineDash([3, 3])
      ctx.beginPath()
      ctx.moveTo(-90, 10)
      ctx.lineTo(90, 10)
      ctx.stroke()
      ctx.setLineDash([])
    }
    if (showOrigin) {
      ctx.strokeStyle = '#d97706'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(-6, 10)
      ctx.lineTo(6, 10)
      ctx.moveTo(0, 4)
      ctx.lineTo(0, 16)
      ctx.stroke()
    }

    ctx.restore()
  }, [
    open,
    item,
    zoom,
    bgMode,
    showFootprint,
    showOrigin,
    showDepthAnchor,
    frame,
    loadedImg,
  ])

  if (!open) return null

  return (
    <div
      className="menu-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Asset Showcase (Dev Only)"
    >
      <div
        className="menu-card"
        style={{ width: 'min(920px, 95vw)', maxHeight: '90vh' }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <h2 style={{ margin: 0 }}>
            Asset Showcase (Dev Only · HD Stylized 2D)
          </h2>
          <button type="button" className="ghost-btn" onClick={onClose}>
            Đóng
          </button>
        </div>

        <div className="switches" style={{ flexWrap: 'wrap' }}>
          {(
            [
              ['scale_comparison', 'So sánh tỷ lệ'],
              ['terrain', 'Địa hình'],
              ['buildings', `Công trình (${catalogs.buildings.length})`],
              ['trees', 'Cây cối'],
              ['villagers', 'Nhân vật'],
              ['crops', `Cây trồng (${catalogs.crops.length})`],
              ['animals', `Vật nuôi (${catalogs.animals.length})`],
              ['icons', `Icon (${catalogs.resources.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={category === key}
              onClick={() => {
                setCategory(key)
                const first = SHOWCASE_ITEMS.find((i) => i.category === key)
                if (first) setSelectedId(first.id)
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '220px 1fr',
            gap: '0.75rem',
            alignItems: 'start',
          }}
        >
          <div
            style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}
          >
            {filtered.map((entry) => (
              <button
                key={entry.id}
                type="button"
                aria-pressed={item.id === entry.id}
                style={{ textAlign: 'left' }}
                onClick={() => setSelectedId(entry.id)}
              >
                {entry.name}
              </button>
            ))}

            <div
              style={{
                marginTop: '0.5rem',
                padding: '0.5rem',
                borderRadius: '8px',
                background: 'rgba(38, 62, 50, 0.06)',
                fontSize: '0.78rem',
              }}
            >
              <div>
                <strong>ID:</strong> <code>{item.id}</code>
              </div>
              <div>
                <strong>File:</strong> <code>{item.filePath}</code>
              </div>
              <div>
                <strong>Ảnh nguồn HD:</strong> {item.sourceWidth}×
                {item.sourceHeight} px
              </div>
              <div>
                <strong>Hiển thị logic:</strong> {item.displayWidth}×
                {item.displayHeight} px
              </div>
              <div>
                <strong>Origin:</strong> ({item.origin.x}, {item.origin.y})
              </div>
              <div
                style={{
                  marginTop: '0.35rem',
                  color: assetMissing ? '#9a4a1a' : '#256c3b',
                  fontWeight: 700,
                }}
              >
                {assetMissing
                  ? '⚠ Chưa có ảnh HD — Đang hiển thị Procedural Fallback'
                  : '✓ Đã nạp ảnh HD thành công'}
              </div>
            </div>
          </div>

          <div
            style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
          >
            <div className="switches" style={{ flexWrap: 'wrap' }}>
              <label style={{ fontSize: '0.78rem' }}>
                Zoom {Math.round(zoom * 100)}%{' '}
                <input
                  type="range"
                  min={0.5}
                  max={3}
                  step={0.25}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                />
              </label>
              <button
                type="button"
                aria-pressed={bgMode === 'checker'}
                onClick={() => setBgMode('checker')}
              >
                Trong suốt
              </button>
              <button
                type="button"
                aria-pressed={bgMode === 'meadow'}
                onClick={() => setBgMode('meadow')}
              >
                Cỏ
              </button>
              <button
                type="button"
                aria-pressed={bgMode === 'dark'}
                onClick={() => setBgMode('dark')}
              >
                Tối
              </button>
              <button
                type="button"
                aria-pressed={bgMode === 'paper'}
                onClick={() => setBgMode('paper')}
              >
                Giấy dó
              </button>
            </div>

            <div className="switches" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                aria-pressed={showFootprint}
                onClick={() => setShowFootprint((v) => !v)}
              >
                Footprint (Xanh)
              </button>
              <button
                type="button"
                aria-pressed={showOrigin}
                onClick={() => setShowOrigin((v) => !v)}
              >
                Origin (Cam)
              </button>
              <button
                type="button"
                aria-pressed={showDepthAnchor}
                onClick={() => setShowDepthAnchor((v) => !v)}
              >
                Depth Anchor (Đỏ)
              </button>
              {item.animated && (
                <button
                  type="button"
                  aria-pressed={playing}
                  onClick={() => setPlaying((v) => !v)}
                >
                  {playing
                    ? `Tạm dừng (F${frame + 1})`
                    : `Phát (F${frame + 1})`}
                </button>
              )}
            </div>

            <canvas
              ref={canvasRef}
              width={620}
              height={320}
              style={{
                width: '100%',
                borderRadius: '10px',
                border: '1px solid rgba(38, 62, 50, 0.25)',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
