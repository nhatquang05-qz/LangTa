import { useEffect, useRef, type PointerEvent } from 'react'
import { worldPixelSize } from '../game/coordinates'
import { TERRAIN_PALETTE } from '../game/landscape'
import { useGameView } from '../game/bridge'
import { isLandUnlocked } from '@langta/simulation'

const MINIMAP_PX = 160

export function Minimap() {
  const world = useGameView((s) => s.world)
  const villagers = useGameView((s) => s.village?.villagers)
  const selection = useGameView((s) => s.selection)
  const viewport = useGameView((s) => s.cameraViewport)
  const cameraActions = useGameView((s) => s.cameraActions)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const terrainCacheRef = useRef<HTMLCanvasElement | null>(null)
  const draggingRef = useRef(false)

  // Rebuild cached terrain bitmap only when world changes.
  useEffect(() => {
    if (!world) {
      terrainCacheRef.current = null
      return
    }
    const cache = terrainCacheRef.current ?? document.createElement('canvas')
    cache.width = MINIMAP_PX
    cache.height = MINIMAP_PX
    const ctx = cache.getContext('2d')
    if (!ctx) return

    const cellW = MINIMAP_PX / world.width
    const cellH = MINIMAP_PX / world.height
    ctx.clearRect(0, 0, MINIMAP_PX, MINIMAP_PX)

    // O(MINIMAP_PX^2) strided sampling so 256x256, 512x512, and 1024x1024 worlds render in < 1ms
    if (world.width > MINIMAP_PX || world.height > MINIMAP_PX) {
      for (let py = 0; py < MINIMAP_PX; py++) {
        const ty = Math.min(
          world.height - 1,
          Math.floor((py / MINIMAP_PX) * world.height),
        )
        const rowOffset = ty * world.width
        for (let px = 0; px < MINIMAP_PX; px++) {
          const tx = Math.min(
            world.width - 1,
            Math.floor((px / MINIMAP_PX) * world.width),
          )
          const tile = world.tiles[rowOffset + tx]
          if (!tile) continue
          ctx.fillStyle = isLandUnlocked(world, tx, ty)
            ? TERRAIN_PALETTE[tile.terrainId]
            : '#415c3c'
          ctx.fillRect(px, py, 1, 1)
        }
      }
    } else {
      for (const tile of world.tiles) {
        ctx.fillStyle = TERRAIN_PALETTE[tile.terrainId]
        ctx.fillRect(
          tile.x * cellW,
          tile.y * cellH,
          Math.ceil(cellW),
          Math.ceil(cellH),
        )
      }
    }

    // Highlight starting area on minimap.
    const { spawn } = world
    ctx.fillStyle = 'rgba(255, 245, 163, 0.35)'
    ctx.fillRect(
      spawn.x * cellW,
      spawn.y * cellH,
      spawn.width * cellW,
      spawn.height * cellH,
    )
    ctx.strokeStyle = '#fff5be'
    ctx.lineWidth = 1.5
    ctx.strokeRect(
      spawn.x * cellW + 0.5,
      spawn.y * cellH + 0.5,
      spawn.width * cellW - 1,
      spawn.height * cellH - 1,
    )

    terrainCacheRef.current = cache
  }, [world])

  // Redraw cached bitmap + camera viewport rectangle when viewport or world changes.
  useEffect(() => {
    const canvas = canvasRef.current
    const cache = terrainCacheRef.current
    if (!canvas || !cache || !world) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, MINIMAP_PX, MINIMAP_PX)
    ctx.drawImage(cache, 0, 0)

    // Overlay villager positions without rebuilding cached terrain bitmap.
    if (villagers) {
      const cellW = MINIMAP_PX / world.width
      const cellH = MINIMAP_PX / world.height
      const selectedId =
        selection?.kind === 'villager' ? selection.villagerId : null
      for (const v of Object.values(villagers)) {
        const vx = (v.movement.logicalPosition.x + 0.5) * cellW
        const vy = (v.movement.logicalPosition.y + 0.5) * cellH
        const isSelected = v.id === selectedId
        ctx.beginPath()
        ctx.arc(vx, vy, isSelected ? 3.2 : 2.1, 0, Math.PI * 2)
        ctx.fillStyle = isSelected ? '#ffe47a' : '#fff8e8'
        ctx.fill()
        ctx.lineWidth = 1
        ctx.strokeStyle = isSelected ? '#1a2e22' : '#2a4534'
        ctx.stroke()
      }
    }

    if (viewport) {
      const mapSize = worldPixelSize(world)
      const scaleX = MINIMAP_PX / mapSize.width
      const scaleY = MINIMAP_PX / mapSize.height
      const rx = Math.max(0, viewport.x * scaleX)
      const ry = Math.max(0, viewport.y * scaleY)
      const rw = Math.min(MINIMAP_PX - rx, Math.max(4, viewport.width * scaleX))
      const rh = Math.min(
        MINIMAP_PX - ry,
        Math.max(4, viewport.height * scaleY),
      )
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 1.5
      ctx.strokeRect(
        rx + 0.75,
        ry + 0.75,
        Math.max(2, rw - 1.5),
        Math.max(2, rh - 1.5),
      )
    }
  }, [world, viewport, villagers, selection])

  const focusFromEvent = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!world || !cameraActions || !canvasRef.current) return
    const rect = canvasRef.current.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const nx = Math.max(
      0,
      Math.min(1, (event.clientX - rect.left) / rect.width),
    )
    const ny = Math.max(
      0,
      Math.min(1, (event.clientY - rect.top) / rect.height),
    )
    const mapSize = worldPixelSize(world)
    cameraActions.focusWorldPoint({
      x: nx * mapSize.width,
      y: ny * mapSize.height,
    })
  }

  if (!world) return null

  return (
    <section className="minimap-panel" aria-label="Bản đồ thu nhỏ">
      <h2>Bản đồ thu nhỏ</h2>
      <canvas
        ref={canvasRef}
        className="minimap-canvas"
        width={MINIMAP_PX}
        height={MINIMAP_PX}
        role="button"
        tabIndex={0}
        aria-label="Nhấp vào bản đồ thu nhỏ để di chuyển camera"
        onPointerDown={(event) => {
          if (event.button !== 0) return
          draggingRef.current = true
          event.currentTarget.setPointerCapture(event.pointerId)
          focusFromEvent(event)
        }}
        onPointerMove={(event) => {
          if (draggingRef.current) focusFromEvent(event)
        }}
        onPointerUp={(event) => {
          draggingRef.current = false
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId)
          }
        }}
        onPointerCancel={() => {
          draggingRef.current = false
        }}
      />
    </section>
  )
}
