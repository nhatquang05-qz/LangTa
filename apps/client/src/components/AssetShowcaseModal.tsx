import { useEffect, useRef, useState } from 'react'
import { catalogs } from '@langta/game-data'
import { TERRAIN_PALETTE } from '../game/landscape'
import { getAllVillagerAnimationDefinitions } from '../game/VillagerAnimationRegistry'

type ShowcaseCategory =
  | 'visual_test_scenario'
  | 'scale_comparison'
  | 'terrain'
  | 'buildings'
  | 'construction'
  | 'trees'
  | 'villagers'
  | 'crops'
  | 'animals'
  | 'icons'

type BgMode = 'checker' | 'meadow' | 'dark' | 'paper'
type AnimDir = 'south' | 'west' | 'east' | 'north'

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
  sheet?: {
    cols: number
    rows: number
    frameWidth: number
    frameHeight: number
    fps: number
  }
}

const DIR_ROW: Record<AnimDir, number> = {
  south: 0,
  west: 1,
  east: 2,
  north: 3,
}

const SHOWCASE_ITEMS: ShowcaseItem[] = [
  {
    id: 'visual_test_diorama',
    name: 'Visual Test Scenario (Toàn bộ HD Assets)',
    category: 'visual_test_scenario',
    filePath: '/assets/buildings/building_straw_house.webp',
    sourceWidth: 512,
    sourceHeight: 512,
    displayWidth: 640,
    displayHeight: 360,
    origin: { x: 0.5, y: 0.5 },
  },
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
    origin: { x: 0.5, y: 0.86 },
  },
  {
    id: 'terrain_grass',
    name: 'Đất cỏ liền mạch (Grass)',
    category: 'terrain',
    filePath: '/assets/terrain/terrain_grass.webp',
    sourceWidth: 256,
    sourceHeight: 256,
    displayWidth: 64,
    displayHeight: 64,
    footprint: { width: 1, height: 1 },
    origin: { x: 0.5, y: 0.5 },
  },
  {
    id: 'terrain_dirt',
    name: 'Đất nện / Đường làng (Dirt)',
    category: 'terrain',
    filePath: '/assets/terrain/terrain_dirt.webp',
    sourceWidth: 256,
    sourceHeight: 256,
    displayWidth: 64,
    displayHeight: 64,
    footprint: { width: 1, height: 1 },
    origin: { x: 0.5, y: 0.5 },
  },
  {
    id: 'terrain_shallow_water',
    name: 'Nước sông nông (Shallow Water)',
    category: 'terrain',
    filePath: '/assets/terrain/terrain_shallow_water.webp',
    sourceWidth: 256,
    sourceHeight: 256,
    displayWidth: 64,
    displayHeight: 64,
    footprint: { width: 1, height: 1 },
    origin: { x: 0.5, y: 0.5 },
  },
  {
    id: 'terrain_riverbank_transition',
    name: 'Bờ sông trang trí (Riverbank SE)',
    category: 'terrain',
    filePath: '/assets/terrain/terrain_riverbank_transition.webp',
    sourceWidth: 256,
    sourceHeight: 256,
    displayWidth: 96,
    displayHeight: 96,
    footprint: { width: 1, height: 1 },
    origin: { x: 0.5, y: 0.5 },
  },
  {
    id: 'building_straw_house',
    name: 'Nhà tranh khởi đầu (2×2)',
    category: 'buildings',
    filePath: '/assets/buildings/building_straw_house.webp',
    sourceWidth: 512,
    sourceHeight: 512,
    displayWidth: 82,
    displayHeight: 82,
    footprint: { width: 2, height: 2 },
    origin: { x: 0.5, y: 0.86 },
  },
  {
    id: 'building_storehouse',
    name: 'Kho vật liệu khởi đầu (2×2)',
    category: 'buildings',
    filePath: '/assets/buildings/building_storehouse.webp',
    sourceWidth: 512,
    sourceHeight: 512,
    displayWidth: 82,
    displayHeight: 82,
    footprint: { width: 2, height: 2 },
    origin: { x: 0.5, y: 0.9 },
  },
  {
    id: 'building_straw_house_construction',
    name: 'Nhà tranh — 4 giai đoạn thi công (2×2)',
    category: 'construction',
    filePath: '/assets/buildings/building_straw_house_construction_sheet.webp',
    sourceWidth: 1024,
    sourceHeight: 1024,
    displayWidth: 82,
    displayHeight: 82,
    footprint: { width: 2, height: 2 },
    origin: { x: 0.5, y: 0.86 },
    sheet: { cols: 2, rows: 2, frameWidth: 512, frameHeight: 512, fps: 0 },
  },
  {
    id: 'nature_timber_tree',
    name: 'Cây gỗ tự nhiên (1×1)',
    category: 'trees',
    filePath: '/assets/trees/nature_timber_tree.webp',
    sourceWidth: 512,
    sourceHeight: 768,
    displayWidth: 56,
    displayHeight: 84,
    footprint: { width: 1, height: 1 },
    origin: { x: 0.5, y: 0.87 },
  },
  {
    id: 'nature_bamboo_clump',
    name: 'Bụi tre làng (1×1)',
    category: 'trees',
    filePath: '/assets/trees/nature_bamboo_clump.webp',
    sourceWidth: 512,
    sourceHeight: 768,
    displayWidth: 50,
    displayHeight: 75,
    footprint: { width: 1, height: 1 },
    origin: { x: 0.5, y: 0.88 },
  },
  ...getAllVillagerAnimationDefinitions().map((def) => ({
    id: `anim_${def.id.toLowerCase()}`,
    name: `${def.labelVi} [${def.status === 'VERIFIED' ? 'HD' : 'DRAFT/FALLBACK'}]`,
    category: 'villagers' as ShowcaseCategory,
    filePath:
      def.assetPath ??
      `/assets/villagers/villager_farmer_${def.fallbackAction.toLowerCase()}_sheet.webp`,
    sourceWidth: 1024,
    sourceHeight: 1536,
    displayWidth: def.displayWidth,
    displayHeight: def.displayHeight,
    footprint: { width: 1, height: 1 },
    origin: { x: def.originX, y: def.originY },
    sheet: {
      cols: 4,
      rows: 4,
      frameWidth: def.frameWidth,
      frameHeight: def.frameHeight,
      fps: def.frameRate,
    },
  })),
  {
    id: 'crop_paddy_stages',
    name: 'Lúa nước (Chưa có ảnh HD)',
    category: 'crops',
    filePath: '/assets/crops/crop_paddy_stages.webp',
    sourceWidth: 1024,
    sourceHeight: 256,
    displayWidth: 32,
    displayHeight: 32,
    footprint: { width: 1, height: 1 },
    origin: { x: 0.5, y: 0.82 },
  },
  {
    id: 'animal_chicken',
    name: 'Gà thả vườn (Chưa có ảnh HD)',
    category: 'animals',
    filePath: '/assets/animals/animal_chicken_sheet.webp',
    sourceWidth: 256,
    sourceHeight: 256,
    displayWidth: 24,
    displayHeight: 24,
    footprint: { width: 1, height: 1 },
    origin: { x: 0.5, y: 0.82 },
  },
  {
    id: 'icon_res_rice',
    name: 'Biểu tượng Gạo (Chưa có ảnh HD)',
    category: 'icons',
    filePath: '/assets/icons/resources/icon_res_rice.png',
    sourceWidth: 128,
    sourceHeight: 128,
    displayWidth: 24,
    displayHeight: 24,
    origin: { x: 0.5, y: 0.5 },
  },
]

const DIORAMA_ASSET_URLS: Record<string, string> = {
  grass: '/assets/terrain/terrain_grass.webp',
  dirt: '/assets/terrain/terrain_dirt.webp',
  water: '/assets/terrain/terrain_shallow_water.webp',
  riverbank: '/assets/terrain/terrain_riverbank_transition.webp',
  tree: '/assets/trees/nature_timber_tree.webp',
  bamboo: '/assets/trees/nature_bamboo_clump.webp',
  strawHouse: '/assets/buildings/building_straw_house.webp',
  storehouse: '/assets/buildings/building_storehouse.webp',
  farmer: '/assets/villagers/villager_farmer_base_sheet.webp',
}

interface Props {
  open: boolean
  initialCategory?: ShowcaseCategory
  onClose: () => void
}

export function AssetShowcaseModal({
  open,
  initialCategory = 'scale_comparison',
  onClose,
}: Props) {
  const [category, setCategory] = useState<ShowcaseCategory>(initialCategory)
  const [selectedId, setSelectedId] = useState<string>(
    initialCategory === 'visual_test_scenario'
      ? 'visual_test_diorama'
      : 'scale_scene',
  )
  const [zoom, setZoom] = useState<number>(
    initialCategory === 'visual_test_scenario' ? 1.5 : 2,
  )
  const [bgMode, setBgMode] = useState<BgMode>('checker')
  const [terrainRepeat, setTerrainRepeat] = useState<1 | 3 | 5>(3)
  const [animDir, setAnimDir] = useState<AnimDir>('south')
  const [playing, setPlaying] = useState<boolean>(true)
  const [showcaseFps, setShowcaseFps] = useState<number>(0) // 0 = default sheet FPS
  const [animFrame, setAnimFrame] = useState<number>(0)
  const [constructionStage, setConstructionStage] = useState<0 | 1 | 2 | 3>(0)
  const [showFootprint, setShowFootprint] = useState<boolean>(
    initialCategory !== 'visual_test_scenario',
  )
  const [showOrigin, setShowOrigin] = useState<boolean>(
    initialCategory !== 'visual_test_scenario',
  )
  const [showDepthAnchor, setShowDepthAnchor] = useState<boolean>(
    initialCategory !== 'visual_test_scenario',
  )
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null)
  const [assetMissing, setAssetMissing] = useState<boolean>(true)
  const [packImages, setPackImages] = useState<
    Record<string, HTMLImageElement>
  >({})
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const filtered = SHOWCASE_ITEMS.filter((i) => i.category === category)
  const item =
    SHOWCASE_ITEMS.find((i) => i.id === selectedId) ??
    filtered[0] ??
    SHOWCASE_ITEMS[0]

  useEffect(() => {
    if (!open || !playing || !item.sheet || item.sheet.fps <= 0) return
    const effectiveFps = showcaseFps > 0 ? showcaseFps : item.sheet.fps
    const ms = Math.round(1000 / effectiveFps)
    const id = window.setInterval(() => {
      setAnimFrame((f) => (f + 1) % (item.sheet?.cols ?? 4))
    }, ms)
    return () => window.clearInterval(id)
  }, [open, playing, item.sheet, showcaseFps])

  useEffect(() => {
    if (!open) return
    let cancelled = false
    const entries = Object.entries(DIORAMA_ASSET_URLS)
    const loaded: Record<string, HTMLImageElement> = {}
    let remaining = entries.length
    for (const [k, url] of entries) {
      const img = new Image()
      img.onload = () => {
        loaded[k] = img
        remaining--
        if (!cancelled && remaining === 0) setPackImages({ ...loaded })
      }
      img.onerror = () => {
        remaining--
        if (!cancelled && remaining === 0) setPackImages({ ...loaded })
      }
      img.src = url
    }
    return () => {
      cancelled = true
    }
  }, [open])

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
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'

    if (item.category !== 'visual_test_scenario') {
      if (bgMode === 'checker') {
        const sq = 16
        for (let y = 0; y < H; y += sq) {
          for (let x = 0; x < W; x += sq) {
            ctx.fillStyle =
              ((x / sq + y / sq) & 1) === 0 ? '#e8e4d8' : '#d6d0c0'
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
    }

    ctx.save()
    ctx.translate(
      W / 2,
      H / 2 +
        (item.category === 'visual_test_scenario' || item.category === 'terrain'
          ? 0
          : 28),
    )
    ctx.scale(zoom, zoom)

    const drawShadow = (cx: number, cy: number, rx: number, ry: number) => {
      ctx.fillStyle = 'rgba(20, 38, 22, 0.3)'
      ctx.beginPath()
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    if (item.category === 'visual_test_scenario') {
      const halfW = 240
      const halfH = 140
      if (packImages.grass) {
        const pat = ctx.createPattern(packImages.grass, 'repeat')
        if (pat && typeof DOMMatrix !== 'undefined' && 'setTransform' in pat) {
          pat.setTransform(new DOMMatrix().scale(0.5, 0.5))
        }
        ctx.fillStyle = pat ?? TERRAIN_PALETTE.grass
      } else {
        ctx.fillStyle = TERRAIN_PALETTE.grass
      }
      ctx.fillRect(-halfW, -halfH, halfW * 2, halfH * 2)

      if (packImages.dirt) {
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(-halfW, 38)
        ctx.quadraticCurveTo(-20, 18, halfW, 42)
        ctx.lineTo(halfW, 74)
        ctx.quadraticCurveTo(-20, 50, -halfW, 70)
        ctx.closePath()
        ctx.clip()
        const dPat = ctx.createPattern(packImages.dirt, 'repeat')
        if (
          dPat &&
          typeof DOMMatrix !== 'undefined' &&
          'setTransform' in dPat
        ) {
          dPat.setTransform(new DOMMatrix().scale(0.45, 0.45))
        }
        ctx.fillStyle = dPat ?? TERRAIN_PALETTE.dirt
        ctx.fillRect(-halfW, -halfH, halfW * 2, halfH * 2)
        ctx.restore()
      }

      ctx.save()
      ctx.beginPath()
      ctx.moveTo(45, halfH)
      ctx.lineTo(halfW, -20)
      ctx.lineTo(halfW, halfH)
      ctx.closePath()
      ctx.clip()
      if (packImages.water) {
        const wPat = ctx.createPattern(packImages.water, 'repeat')
        if (
          wPat &&
          typeof DOMMatrix !== 'undefined' &&
          'setTransform' in wPat
        ) {
          wPat.setTransform(new DOMMatrix().scale(0.5, 0.5))
        }
        ctx.fillStyle = wPat ?? TERRAIN_PALETTE.shallow_water
      } else {
        ctx.fillStyle = TERRAIN_PALETTE.shallow_water
      }
      ctx.fillRect(-halfW, -halfH, halfW * 2, halfH * 2)
      ctx.restore()

      if (packImages.bamboo) {
        drawShadow(-145, -16, 22, 9)
        ctx.drawImage(packImages.bamboo, -172, -88, 54, 81)
      }
      if (packImages.tree) {
        drawShadow(-105, -24, 28, 12)
        ctx.drawImage(packImages.tree, -138, -102, 66, 99)
      }
      if (packImages.strawHouse) {
        drawShadow(-42, 16, 40, 17)
        ctx.drawImage(packImages.strawHouse, -84, -56, 84, 84)
      }
      if (packImages.storehouse) {
        drawShadow(56, 8, 38, 16)
        ctx.drawImage(packImages.storehouse, 16, -66, 82, 82)
      }
      if (packImages.farmer) {
        drawShadow(2, 42, 11, 4.5)
        ctx.drawImage(packImages.farmer, -12, 2, 28, 42)
      }
      if (packImages.tree) {
        drawShadow(-148, 66, 28, 12)
        ctx.drawImage(packImages.tree, -180, -12, 64, 96)
      }
    } else if (item.category === 'scale_comparison') {
      if (showFootprint) {
        ctx.strokeStyle = 'rgba(40, 80, 180, 0.45)'
        ctx.lineWidth = 0.8
        for (let gx = -3; gx <= 3; gx++) {
          ctx.beginPath()
          ctx.moveTo(gx * 32, -56)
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
      if (packImages.strawHouse) {
        drawShadow(-46, 8, 36, 15)
        ctx.drawImage(packImages.strawHouse, -87, -62, 82, 82)
      }
      if (packImages.farmer) {
        drawShadow(14, 10, 10, 4)
        ctx.drawImage(packImages.farmer, 0, -30, 28, 42)
      }
      if (packImages.tree) {
        drawShadow(64, 8, 24, 10)
        ctx.drawImage(packImages.tree, 34, -68, 58, 87)
      }
    } else if (
      item.category === 'terrain' &&
      loadedImg &&
      item.id !== 'terrain_riverbank_transition'
    ) {
      // Seamless 1x1, 3x3, or 5x5 repeat preview to verify zero seams
      const tileDraw = 40
      const total = terrainRepeat * tileDraw
      const start = -total / 2
      for (let ry = 0; ry < terrainRepeat; ry++) {
        for (let rx = 0; rx < terrainRepeat; rx++) {
          ctx.drawImage(
            loadedImg,
            start + rx * tileDraw,
            start + ry * tileDraw,
            tileDraw + 0.3,
            tileDraw + 0.3,
          )
        }
      }
    } else if (item.category === 'construction' && loadedImg && item.sheet) {
      const col = constructionStage % 2
      const row = Math.floor(constructionStage / 2)
      const dx = -item.displayWidth * item.origin.x
      const dy = -item.displayHeight * item.origin.y + 8
      ctx.drawImage(
        loadedImg,
        col * item.sheet.frameWidth,
        row * item.sheet.frameHeight,
        item.sheet.frameWidth,
        item.sheet.frameHeight,
        dx,
        dy,
        item.displayWidth,
        item.displayHeight,
      )
    } else if (item.sheet && loadedImg) {
      const row = DIR_ROW[animDir]
      const col = animFrame % item.sheet.cols
      const dx = -item.displayWidth * item.origin.x
      const dy = -item.displayHeight * item.origin.y + 8
      drawShadow(0, 8, 12, 5)
      ctx.drawImage(
        loadedImg,
        col * item.sheet.frameWidth,
        row * item.sheet.frameHeight,
        item.sheet.frameWidth,
        item.sheet.frameHeight,
        dx,
        dy,
        item.displayWidth,
        item.displayHeight,
      )
    } else if (loadedImg) {
      const dx = -item.displayWidth * item.origin.x
      const dy = -item.displayHeight * item.origin.y + 8
      ctx.drawImage(loadedImg, dx, dy, item.displayWidth, item.displayHeight)
    } else {
      ctx.fillStyle = '#c5924d'
      ctx.beginPath()
      ctx.arc(0, -8, 14, 0, Math.PI * 2)
      ctx.fill()
    }

    if (
      item.category !== 'visual_test_scenario' &&
      item.category !== 'terrain' &&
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
    if (
      item.category !== 'visual_test_scenario' &&
      item.category !== 'terrain' &&
      showDepthAnchor
    ) {
      ctx.strokeStyle = '#dc2626'
      ctx.lineWidth = 0.8
      ctx.setLineDash([3, 3])
      ctx.beginPath()
      ctx.moveTo(-90, 10)
      ctx.lineTo(90, 10)
      ctx.stroke()
      ctx.setLineDash([])
    }
    if (
      item.category !== 'visual_test_scenario' &&
      item.category !== 'terrain' &&
      showOrigin
    ) {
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
    terrainRepeat,
    animDir,
    animFrame,
    constructionStage,
    showFootprint,
    showOrigin,
    showDepthAnchor,
    loadedImg,
    packImages,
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
        style={{ width: 'min(980px, 95vw)', maxHeight: '92vh' }}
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
            Asset Showcase & Visual Test Scenario (Dev Only · HD 2D)
          </h2>
          <button type="button" className="ghost-btn" onClick={onClose}>
            Đóng
          </button>
        </div>

        <div className="switches" style={{ flexWrap: 'wrap' }}>
          {(
            [
              ['visual_test_scenario', 'Visual Test Scenario'],
              ['scale_comparison', 'So sánh tỷ lệ'],
              ['terrain', 'Địa hình (3×3 / 5×5)'],
              ['buildings', `Công trình (2/${catalogs.buildings.length} HD)`],
              ['construction', 'Thi công (4 giai đoạn)'],
              ['trees', 'Cây cối (2 HD)'],
              ['villagers', 'Nhân vật (Walk/Build)'],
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
            gridTemplateColumns: '240px 1fr',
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
                padding: '0.55rem',
                borderRadius: '8px',
                background: 'rgba(38, 62, 50, 0.06)',
                fontSize: '0.78rem',
                wordBreak: 'break-word',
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
                {item.category === 'visual_test_scenario'
                  ? `✓ Đã nạp ${Object.keys(packImages).length}/9 HD assets`
                  : assetMissing
                    ? '⚠ Chưa có ảnh HD — Procedural Fallback'
                    : '✓ Đã nạp ảnh HD WebP thực tế'}
              </div>
            </div>
          </div>

          <div
            style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
          >
            <div className="switches" style={{ flexWrap: 'wrap' }}>
              {[0.5, 1, 1.5, 2, 3].map((z) => (
                <button
                  key={z}
                  type="button"
                  aria-pressed={Math.abs(zoom - z) < 0.05}
                  onClick={() => setZoom(z)}
                >
                  {Math.round(z * 100)}%
                </button>
              ))}
              {item.category === 'terrain' &&
                item.id !== 'terrain_riverbank_transition' && (
                  <>
                    {([1, 3, 5] as const).map((rep) => (
                      <button
                        key={rep}
                        type="button"
                        aria-pressed={terrainRepeat === rep}
                        onClick={() => setTerrainRepeat(rep)}
                      >
                        Lặp {rep}×{rep}
                      </button>
                    ))}
                  </>
                )}
              {item.category === 'construction' && (
                <>
                  {(
                    [
                      [0, 'F0: Móng (0–25%)'],
                      [1, 'F1: Khung (25–50%)'],
                      [2, 'F2: Mái (50–99%)'],
                      [3, 'F3: Hoàn thiện'],
                    ] as const
                  ).map(([st, label]) => (
                    <button
                      key={st}
                      type="button"
                      aria-pressed={constructionStage === st}
                      onClick={() => setConstructionStage(st)}
                    >
                      {label}
                    </button>
                  ))}
                </>
              )}
              {item.sheet && item.sheet.fps > 0 && (
                <>
                  {(['south', 'west', 'east', 'north'] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={animDir === d}
                      onClick={() => setAnimDir(d)}
                    >
                      {d.toUpperCase()}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-pressed={playing}
                    onClick={() => setPlaying((v) => !v)}
                  >
                    {playing
                      ? `Tạm dừng (F${animFrame})`
                      : `Phát (F${animFrame})`}
                  </button>
                  <label
                    style={{
                      fontSize: '0.76rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                    }}
                  >
                    FPS:{' '}
                    {showcaseFps > 0
                      ? showcaseFps
                      : `${item.sheet.fps} (mặc định)`}
                    <input
                      type="range"
                      min={0}
                      max={14}
                      step={1}
                      value={showcaseFps}
                      onChange={(e) => setShowcaseFps(Number(e.target.value))}
                      style={{ width: '4.5rem' }}
                    />
                  </label>
                </>
              )}
              {item.category !== 'visual_test_scenario' &&
                item.category !== 'terrain' && (
                  <>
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
                  </>
                )}
            </div>

            {item.category !== 'visual_test_scenario' &&
              item.category !== 'terrain' && (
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
                </div>
              )}

            <canvas
              ref={canvasRef}
              width={640}
              height={360}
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
