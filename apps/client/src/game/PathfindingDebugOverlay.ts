import type Phaser from 'phaser'
import { buildingAccessOffsets, catalogs } from '@langta/game-data'
import type { SelectionTarget, VillageState } from '@langta/shared'
import { getBuildingAccessPoints } from '@langta/simulation'

export interface DebugOverlayOptions {
  showNavGrid: boolean
  showPaths: boolean
  showAccessPoints: boolean
  selection: SelectionTarget | null
}

// Single reusable Graphics object for pathfinding debug overlays (zero per-tile DOM elements).
export class PathfindingDebugOverlay {
  private readonly graphics: Phaser.GameObjects.Graphics

  constructor(scene: Phaser.Scene) {
    this.graphics = scene.add.graphics().setDepth(9)
  }

  render(village: VillageState | null, options: DebugOverlayOptions) {
    this.graphics.clear()
    if (
      !village ||
      (!options.showNavGrid && !options.showPaths && !options.showAccessPoints)
    ) {
      return
    }

    const tilePx = village.world.tileSizePx
    const nav = village.navigation

    if (options.showNavGrid) {
      for (let i = 0; i < nav.cells.length; i++) {
        const cell = nav.cells[i]
        const px = cell.x * tilePx
        const py = cell.y * tilePx
        if (!cell.walkable) {
          this.graphics
            .fillStyle(0xd94848, 0.34)
            .fillRect(px + 1, py + 1, tilePx - 2, tilePx - 2)
        } else if (cell.movementCost >= 3) {
          this.graphics
            .fillStyle(0xe88b2e, 0.25)
            .fillRect(px + 1, py + 1, tilePx - 2, tilePx - 2)
        } else if (cell.movementCost >= 2) {
          this.graphics
            .fillStyle(0xe8c74a, 0.18)
            .fillRect(px + 1, py + 1, tilePx - 2, tilePx - 2)
        }
      }

      // Highlight reserved destination tiles.
      for (const res of Object.values(village.pathReservations)) {
        if (res.expiresAtTick < village.clock.tick) continue
        this.graphics
          .lineStyle(1.5, 0x3ad1c9, 0.9)
          .strokeRect(
            res.tile.x * tilePx + 3,
            res.tile.y * tilePx + 3,
            tilePx - 6,
            tilePx - 6,
          )
      }
    }

    if (options.showAccessPoints) {
      const buildingIds =
        options.selection?.kind === 'building'
          ? [options.selection.instanceId]
          : Object.keys(village.buildings)
      for (const id of buildingIds) {
        const points = getBuildingAccessPoints(
          village,
          id,
          catalogs,
          buildingAccessOffsets,
        )
        for (const pt of points) {
          const cx = (pt.tile.x + 0.5) * tilePx
          const cy = (pt.tile.y + 0.5) * tilePx
          const color = pt.source === 'explicit' ? 0x2ecc71 : 0x7be495
          this.graphics.fillStyle(color, 0.75).fillCircle(cx, cy, 4)
          this.graphics.lineStyle(1, 0x164a2d, 0.9).strokeCircle(cx, cy, 4)
        }
      }
    }

    if (options.showPaths) {
      const selectedId =
        options.selection?.kind === 'villager'
          ? options.selection.villagerId
          : null

      for (const villager of Object.values(village.villagers)) {
        const m = villager.movement
        if (m.path.length === 0 || m.waypointIndex >= m.path.length) continue
        const isSelected = villager.id === selectedId
        if (selectedId && !isSelected) continue

        const lineColor = m.status === 'BLOCKED' ? 0xe74c3c : 0x29d3c6
        const alpha = isSelected ? 0.95 : 0.6
        this.graphics.lineStyle(isSelected ? 2.5 : 1.5, lineColor, alpha)
        this.graphics.beginPath()
        this.graphics.moveTo(
          (m.logicalPosition.x + 0.5) * tilePx,
          (m.logicalPosition.y + 0.5) * tilePx,
        )
        for (let i = m.waypointIndex; i < m.path.length; i++) {
          const wp = m.path[i]
          this.graphics.lineTo((wp.x + 0.5) * tilePx, (wp.y + 0.5) * tilePx)
        }
        this.graphics.strokePath()

        // Current waypoint ring
        const curWp = m.path[m.waypointIndex]
        if (curWp) {
          this.graphics
            .lineStyle(1.5, 0xffe47a, 0.95)
            .strokeCircle((curWp.x + 0.5) * tilePx, (curWp.y + 0.5) * tilePx, 5)
        }

        // Target tile marker
        const targetWp = m.path[m.path.length - 1]
        if (targetWp) {
          const tx = (targetWp.x + 0.5) * tilePx
          const ty = (targetWp.y + 0.5) * tilePx
          this.graphics.fillStyle(0xffd24c, 0.95).fillCircle(tx, ty, 4.5)
        }
      }
    }
  }

  destroy() {
    this.graphics.destroy()
  }
}
