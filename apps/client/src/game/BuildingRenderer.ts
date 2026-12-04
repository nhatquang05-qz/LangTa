import type Phaser from 'phaser'
import { registry } from '@langta/game-data'
import type {
  BuildingDefinition,
  BuildingInstance,
  BuildingInstanceId,
  BuildingRotation,
  ConstructionSite,
  FarmInstance,
  TilePosition,
} from '@langta/shared'
import { rotateFootprint } from '@langta/simulation'

function drawEntranceNotch(
  g: Phaser.GameObjects.Graphics,
  px: number,
  py: number,
  pw: number,
  ph: number,
  rotation: BuildingRotation,
  color: number,
) {
  g.fillStyle(color, 1)
  const notch = Math.max(4, Math.min(pw, ph) * 0.22)
  const thick = 4
  if (rotation === 0) {
    g.fillRect(px + (pw - notch) / 2, py + ph - thick - 2, notch, thick)
  } else if (rotation === 90) {
    g.fillRect(px + 2, py + (ph - notch) / 2, thick, notch)
  } else if (rotation === 180) {
    g.fillRect(px + (pw - notch) / 2, py + 2, notch, thick)
  } else {
    g.fillRect(px + pw - thick - 2, py + (ph - notch) / 2, thick, notch)
  }
}

function drawBuildingVisual(
  g: Phaser.GameObjects.Graphics,
  building: BuildingInstance,
  def: BuildingDefinition,
  tileSizePx: number,
) {
  const fp = rotateFootprint(def.footprint, building.rotation)
  const x = building.x * tileSizePx
  const y = building.y * tileSizePx
  const w = fp.width * tileSizePx
  const h = fp.height * tileSizePx
  const pad = 3

  // Ground shadow
  g.fillStyle(0x223225, 0.25)
  g.fillRect(x + pad + 2, y + pad + 3, w - pad * 2, h - pad * 2)

  if (def.id === 'well') {
    const cx = x + w / 2
    const cy = y + h / 2
    const r = Math.min(w, h) * 0.34
    g.fillStyle(0x8b9286, 1).fillCircle(cx, cy, r)
    g.fillStyle(0x4f9090, 1).fillCircle(cx, cy, r * 0.65)
    g.lineStyle(2, 0x6b583d, 1)
    g.lineBetween(cx - r, cy - 2, cx + r, cy - 2)
    return
  }

  if (def.id === 'fish_pond') {
    g.fillStyle(0x8e7952, 1).fillRect(
      x + pad,
      y + pad,
      w - pad * 2,
      h - pad * 2,
    )
    g.fillStyle(0x5da09a, 1).fillRect(
      x + pad + 3,
      y + pad + 3,
      w - pad * 2 - 6,
      h - pad * 2 - 6,
    )
    return
  }

  if (def.category === 'agriculture') {
    const baseColor = def.id === 'rice_field' ? 0x6f9e48 : 0x5c8b47
    const stripeColor = def.id === 'rice_field' ? 0x99bd5f : 0x7ea859
    g.fillStyle(0x6e7b49, 1).fillRect(x + 2, y + 2, w - 4, h - 4)
    g.fillStyle(baseColor, 1).fillRect(x + 4, y + 4, w - 8, h - 8)
    g.fillStyle(stripeColor, 1)
    for (let row = y + 8; row < y + h - 6; row += 8) {
      g.fillRect(x + 7, row, w - 14, 3)
    }
    drawEntranceNotch(
      g,
      x + 2,
      y + 2,
      w - 4,
      h - 4,
      building.rotation,
      0xd8c98a,
    )
    return
  }

  if (def.id === 'banyan_tree') {
    const cx = x + w / 2
    const cy = y + h / 2
    g.fillStyle(0x6e5638, 1).fillRect(cx - 4, cy, 8, h * 0.35)
    g.fillStyle(0x3f6e44, 1).fillCircle(cx, cy - 2, Math.min(w, h) * 0.36)
    g.fillStyle(0x5b8f50, 1).fillCircle(cx - 4, cy - 6, Math.min(w, h) * 0.24)
    return
  }

  if (def.category === 'housing') {
    const roof = def.id === 'straw_house' ? 0xc29356 : 0xa95a42
    const ridge = def.id === 'straw_house' ? 0xdfc085 : 0xd07c59
    g.fillStyle(0xdec99d, 1).fillRect(
      x + pad,
      y + pad,
      w - pad * 2,
      h - pad * 2,
    )
    g.fillStyle(roof, 1).fillRect(x + 2, y + 2, w - 4, h * 0.62)
    g.fillStyle(ridge, 1).fillRect(x + 6, y + 7, w - 12, 4)
    drawEntranceNotch(
      g,
      x + pad,
      y + pad,
      w - pad * 2,
      h - pad * 2,
      building.rotation,
      0x5c4733,
    )
    return
  }

  if (def.category === 'logistics') {
    g.fillStyle(0x8e724e, 1).fillRect(
      x + pad,
      y + pad,
      w - pad * 2,
      h - pad * 2,
    )
    g.fillStyle(0x6f573b, 1).fillRect(x + 2, y + 2, w - 4, h * 0.55)
    g.fillStyle(0xc5a87a, 1).fillRect(x + 6, y + 6, w - 12, 3)
    drawEntranceNotch(
      g,
      x + pad,
      y + pad,
      w - pad * 2,
      h - pad * 2,
      building.rotation,
      0x433524,
    )
    return
  }

  if (def.category === 'production' || def.category === 'extraction') {
    g.fillStyle(0xb99a74, 1).fillRect(
      x + pad,
      y + pad,
      w - pad * 2,
      h - pad * 2,
    )
    g.fillStyle(0x7d4c3b, 1).fillRect(x + 2, y + 2, w - 4, h * 0.58)
    // Chimney / workshop stack
    g.fillStyle(0x564d47, 1).fillRect(x + w - 14, y + 4, 7, 12)
    g.fillStyle(0xd8d6ce, 0.7).fillCircle(x + w - 10, y + 2, 4)
    drawEntranceNotch(
      g,
      x + pad,
      y + pad,
      w - pad * 2,
      h - pad * 2,
      building.rotation,
      0x3f3229,
    )
    return
  }

  // Services / Culture / Technology fallback
  const roofColor =
    def.category === 'culture'
      ? 0x9c4636
      : def.category === 'services'
        ? 0x8b6c46
        : 0x55737d
  g.fillStyle(0xe1cfa6, 1).fillRect(x + pad, y + pad, w - pad * 2, h - pad * 2)
  g.fillStyle(roofColor, 1).fillRect(x + 2, y + 2, w - 4, h * 0.58)
  drawEntranceNotch(
    g,
    x + pad,
    y + pad,
    w - pad * 2,
    h - pad * 2,
    building.rotation,
    0x4f3e2d,
  )
}

function drawConstructionVisual(
  g: Phaser.GameObjects.Graphics,
  building: BuildingInstance,
  def: BuildingDefinition,
  site: ConstructionSite | undefined,
  tileSizePx: number,
) {
  const fp = rotateFootprint(def.footprint, building.rotation)
  const x = building.x * tileSizePx
  const y = building.y * tileSizePx
  const w = fp.width * tileSizePx
  const h = fp.height * tileSizePx
  const pad = 3
  const pct = Math.round(building.constructionProgress * 100)

  // Cleared construction plot (0%+)
  g.fillStyle(0xa6946b, 0.85).fillRect(x + 2, y + 2, w - 4, h - 4)
  g.lineStyle(1.5, 0x6e5938, 0.9).strokeRect(x + 2.5, y + 2.5, w - 5, h - 5)

  // Corner planning pegs (0%+)
  g.fillStyle(0x5b4426, 1)
  g.fillRect(x + 3, y + 3, 4, 4)
  g.fillRect(x + w - 7, y + 3, 4, 4)
  g.fillRect(x + 3, y + h - 7, 4, 4)
  g.fillRect(x + w - 7, y + h - 7, 4, 4)

  // Stage 1 (1–25%): Foundation slab
  if (pct >= 1) {
    g.fillStyle(0x9a9c91, 1).fillRect(
      x + pad + 2,
      y + pad + 2,
      w - (pad + 2) * 2,
      h - (pad + 2) * 2,
    )
  }

  // Stage 2 (26–50%): Timber framing
  if (pct >= 26) {
    g.lineStyle(3, 0x7d5d38, 1)
    g.strokeRect(x + 7, y + 7, w - 14, h - 14)
    g.lineBetween(x + 7, y + h / 2, x + w - 7, y + h / 2)
    g.lineBetween(x + w / 2, y + 7, x + w / 2, y + h - 7)
  }

  // Stage 3 (51–75%): Main walls / structure
  if (pct >= 51) {
    g.fillStyle(0xd4bc8e, 0.95).fillRect(x + 6, y + 8, w - 12, h - 14)
    g.lineStyle(2, 0x6c5132, 1).strokeRect(x + 6, y + 8, w - 12, h - 14)
  }

  // Stage 4 (76–99%): Roof framing & finishing
  if (pct >= 76) {
    g.fillStyle(0xb67d4c, 0.92).fillRect(x + 4, y + 4, w - 8, h * 0.56)
    drawEntranceNotch(
      g,
      x + pad,
      y + pad,
      w - pad * 2,
      h - pad * 2,
      building.rotation,
      0x5c4733,
    )
  }

  // Progress bar along top of site
  const barW = Math.max(16, w - 10)
  const barH = 5
  const barX = x + (w - barW) / 2
  const barY = y + 3
  g.fillStyle(0x1f2b22, 0.85).fillRect(barX, barY, barW, barH)
  const statusColor =
    site?.status === 'PAUSED'
      ? 0xe0a030
      : site?.status === 'WAITING_MATERIALS'
        ? 0xe67e22
        : site?.status === 'WAITING_WORKERS'
          ? 0x4aa3df
          : 0x46b958
  if (pct > 0) {
    g.fillStyle(statusColor, 1).fillRect(
      barX + 1,
      barY + 1,
      Math.max(2, ((barW - 2) * pct) / 100),
      barH - 2,
    )
  }

  // Status indicator badge (top-right corner)
  g.fillStyle(statusColor, 1).fillCircle(x + w - 7, y + h - 7, 4)
  g.lineStyle(1, 0x1f2b22, 1).strokeCircle(x + w - 7, y + h - 7, 4)
}

export function resolveConstructionStageFrame(progress: number): 0 | 1 | 2 {
  if (progress <= 0.25) return 0
  if (progress <= 0.5) return 1
  return 2
}

export class BuildingRenderer {
  private readonly scene: Phaser.Scene
  private readonly visuals = new Map<
    BuildingInstanceId,
    {
      g: Phaser.GameObjects.Graphics
      sprite?: Phaser.GameObjects.Image
      lastStatus: BuildingInstance['status']
      signature: string
    }
  >()
  private readonly highlightGraphics: Phaser.GameObjects.Graphics
  private readonly previewGraphics: Phaser.GameObjects.Graphics
  private previewSprite: Phaser.GameObjects.Image | null = null

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.highlightGraphics = scene.add.graphics().setDepth(12)
    this.previewGraphics = scene.add.graphics().setDepth(15)
  }

  private getHDBuildingTextureKey(definitionId: string): string | null {
    const key = `building_${definitionId}`
    if (!this.scene.textures.exists(key)) return null
    const tex = this.scene.textures.get(key)
    return tex && tex.key !== '__MISSING' ? key : null
  }

  private getHDConstructionSheetKey(definitionId: string): string | null {
    const key = `building_${definitionId}_construction`
    if (!this.scene.textures.exists(key)) return null
    const tex = this.scene.textures.get(key)
    return tex && tex.key !== '__MISSING' ? key : null
  }

  private playCompletionEffect(cx: number, cy: number, radius: number) {
    const ring = this.scene.add
      .circle(cx, cy, radius * 0.45, 0xffe885, 0.28)
      .setStrokeStyle(2.5, 0xfff5c0, 0.95)
      .setDepth(17)
    this.scene.tweens.add({
      targets: ring,
      scale: 1.85,
      alpha: 0,
      duration: 650,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    })
  }

  syncBuildings(
    buildings: Record<BuildingInstanceId, BuildingInstance>,
    constructionSites: Record<string, ConstructionSite>,
    tileSizePx: number,
    farms: Record<string, FarmInstance> = {},
  ) {
    const farmByBuilding = new Map(Object.values(farms).map(farm => [farm.buildingId, farm]))
    const siteByBuilding = new Map<BuildingInstanceId, ConstructionSite>()
    for (const site of Object.values(constructionSites)) {
      siteByBuilding.set(site.buildingId, site)
    }

    const activeIds = new Set(Object.keys(buildings))
    for (const [id, entry] of this.visuals.entries()) {
      if (!activeIds.has(id)) {
        entry.g.destroy()
        entry.sprite?.destroy()
        this.visuals.delete(id)
      }
    }

    for (const building of Object.values(buildings)) {
      const def = registry.buildings.get(building.definitionId)
      if (!def) continue
      const site = siteByBuilding.get(building.id)
      const pct = Math.round(building.constructionProgress * 100)
      const farm = farmByBuilding.get(building.id)
      const riceKey = building.definitionId === 'rice_field' && building.status === 'completed' && this.scene.textures.exists('building_rice_field_stages') ? 'building_rice_field_stages' : null
      const riceFrame = !farm ? 0 : (farm.state === 'HARVESTED' || (farm.totalHarvests > 0 && ['READY_TO_PLANT', 'WAITING_SEEDS'].includes(farm.state))) ? 5 : farm.state === 'READY_TO_HARVEST' ? 4 : farm.state === 'MATURE' ? 3 : ['PLANTED', 'GERMINATING', 'GROWING', 'WAITING_WATER'].includes(farm.state) ? (farm.growthProgress >= 0.75 ? 3 : farm.growthProgress >= 0.3 ? 2 : 1) : 0
      const hdKey =
        building.status === 'completed'
          ? this.getHDBuildingTextureKey(building.definitionId)
          : null
      const hdConstructKey =
        building.status !== 'completed'
          ? this.getHDConstructionSheetKey(building.definitionId)
          : null
      const stageFrame = hdConstructKey
        ? resolveConstructionStageFrame(building.constructionProgress)
        : -1
      const signature = `${building.definitionId}:${building.x}:${building.y}:${building.rotation}:${building.status}:${pct}:${site?.status ?? ''}:${tileSizePx}:${hdKey ?? ''}:${hdConstructKey ?? ''}:${stageFrame}:${riceKey}:${riceFrame}`
      const existing = this.visuals.get(building.id)
      if (existing && existing.signature === signature) continue

      const g = existing ? existing.g : this.scene.add.graphics()
      g.clear()
      const fp = rotateFootprint(def.footprint, building.rotation)
      const baseDepth =
        def.category === 'agriculture' ? 1 : 2 + (building.y + fp.height) * 0.01
      const x = building.x * tileSizePx
      const y = building.y * tileSizePx
      const w = fp.width * tileSizePx
      const h = fp.height * tileSizePx
      const originY = def.id === 'storehouse' ? 0.9 : 0.86
      const visualScale = 1.28

      // Trigger celebratory completion effect only when transitioning from under_construction -> completed
      if (
        existing &&
        existing.lastStatus !== 'completed' &&
        building.status === 'completed'
      ) {
        this.playCompletionEffect(
          x + w * 0.5,
          y + h * 0.6,
          Math.max(w, h) * 0.55,
        )
      }

      if (riceKey) {
        const sprite = existing?.sprite
          ? existing.sprite.setTexture(riceKey, riceFrame)
          : this.scene.add.image(0, 0, riceKey, riceFrame)
        const size = Math.min(w, h) / 0.95
        sprite.setOrigin(0.5, 0.88).setPosition(x + w / 2, y + h)
          .setDisplaySize(size, size).setDepth(1).setVisible(true)
          .setFlipX(building.rotation === 90 || building.rotation === 270)
        this.visuals.set(building.id, { g, sprite, lastStatus: building.status, signature })
      } else if (building.status === 'completed' && hdKey) {
        // Soft elliptical ground shadow underneath completed HD building
        g.setDepth(baseDepth - 0.002)
        g.fillStyle(0x182b1c, 0.28)
        g.fillEllipse(x + w * 0.52, y + h * 0.88, w * 1.08, h * 0.44)

        const sprite = existing?.sprite
          ? existing.sprite.setTexture(hdKey)
          : this.scene.add.image(0, 0, hdKey)
        sprite
          .setOrigin(0.5, originY)
          .setPosition(x + w * 0.5, y + h)
          .setDisplaySize(w * visualScale, h * visualScale)
          .setFlipX(building.rotation === 90 || building.rotation === 270)
          .setDepth(baseDepth)
          .setVisible(true)
        this.visuals.set(building.id, {
          g,
          sprite,
          lastStatus: building.status,
          signature,
        })
      } else if (building.status !== 'completed' && hdConstructKey) {
        // Progress-based HD construction stage (0: 0-25%, 1: 25-50%, 2: 50-99%) — never time-looped
        const sprite = existing?.sprite
          ? existing.sprite.setTexture(hdConstructKey, stageFrame)
          : this.scene.add.image(0, 0, hdConstructKey, stageFrame)
        sprite
          .setOrigin(0.5, originY)
          .setPosition(x + w * 0.5, y + h)
          .setDisplaySize(w * visualScale, h * visualScale)
          .setFlipX(building.rotation === 90 || building.rotation === 270)
          .setDepth(baseDepth)
          .setVisible(true)

        // Subtle progress bar + status indicator over the construction site
        g.setDepth(baseDepth + 0.003)
        const barW = Math.max(24, w - 10)
        const barX = x + (w - barW) / 2
        const barY = y + h + 2
        g.fillStyle(0x1b2620, 0.82).fillRoundedRect(barX, barY, barW, 5, 2)
        g.fillStyle(
          site?.status === 'PAUSED'
            ? 0xd69e2e
            : site?.status === 'WAITING_MATERIALS'
              ? 0xe07a5f
              : 0x62c370,
          1,
        ).fillRoundedRect(
          barX + 1,
          barY + 1,
          Math.max(
            2,
            (barW - 2) *
              Math.min(1, Math.max(0, building.constructionProgress)),
          ),
          3,
          1,
        )

        this.visuals.set(building.id, {
          g,
          sprite,
          lastStatus: building.status,
          signature,
        })
      } else {
        existing?.sprite?.setVisible(false)
        g.setDepth(baseDepth)
        if (building.status === 'completed') {
          drawBuildingVisual(g, building, def, tileSizePx)
        } else {
          drawConstructionVisual(g, building, def, site, tileSizePx)
        }
        this.visuals.set(building.id, {
          g,
          sprite: existing?.sprite,
          lastStatus: building.status,
          signature,
        })
      }
    }
  }

  drawHighlights(
    tileSizePx: number,
    selected: BuildingInstance | null,
    hovered: BuildingInstance | null,
    demolishMode: boolean,
    demolishTarget: BuildingInstance | null,
  ) {
    this.highlightGraphics.clear()

    const drawOutline = (
      b: BuildingInstance,
      strokeColor: number,
      fillColor: number,
      fillAlpha: number,
      lineWidth: number,
    ) => {
      const def = registry.buildings.get(b.definitionId)
      if (!def) return
      const fp = rotateFootprint(def.footprint, b.rotation)
      const x = b.x * tileSizePx
      const y = b.y * tileSizePx
      const w = fp.width * tileSizePx
      const h = fp.height * tileSizePx
      if (fillAlpha > 0) {
        this.highlightGraphics
          .fillStyle(fillColor, fillAlpha)
          .fillRect(x, y, w, h)
      }
      this.highlightGraphics
        .lineStyle(lineWidth, strokeColor, 1)
        .strokeRect(x + 1, y + 1, w - 2, h - 2)
    }

    if (
      hovered &&
      hovered.id !== selected?.id &&
      hovered.id !== demolishTarget?.id
    ) {
      drawOutline(
        hovered,
        demolishMode ? 0xe64a4a : 0xfff8d1,
        demolishMode ? 0xe64a4a : 0xfff8d1,
        demolishMode ? 0.25 : 0.14,
        2,
      )
    }
    if (selected && selected.id !== demolishTarget?.id) {
      drawOutline(selected, 0xffe47a, 0xffe47a, 0.12, 2.5)
    }
    if (demolishTarget) {
      drawOutline(demolishTarget, 0xff4d4d, 0xff4d4d, 0.32, 3)
    }
  }

  drawPreview(
    tileSizePx: number,
    anchor: TilePosition | null,
    definitionId: string | null,
    rotation: BuildingRotation,
    valid: boolean,
  ) {
    this.previewGraphics.clear()
    if (!anchor || !definitionId) return
    const def = registry.buildings.get(definitionId)
    if (!def) return
    const fp = rotateFootprint(def.footprint, rotation)
    const x = anchor.x * tileSizePx
    const y = anchor.y * tileSizePx
    const w = fp.width * tileSizePx
    const h = fp.height * tileSizePx
    const fill = valid ? 0x3fb950 : 0xe5484d
    const stroke = valid ? 0x8ef09a : 0xff8a8e

    this.previewGraphics.fillStyle(fill, 0.34).fillRect(x, y, w, h)
    this.previewGraphics
      .lineStyle(2, stroke, 0.95)
      .strokeRect(x + 1, y + 1, w - 2, h - 2)

    // Internal footprint grid lines
    this.previewGraphics.lineStyle(1, stroke, 0.45)
    for (let dx = 1; dx < fp.width; dx++) {
      this.previewGraphics.lineBetween(
        x + dx * tileSizePx,
        y,
        x + dx * tileSizePx,
        y + h,
      )
    }
    for (let dy = 1; dy < fp.height; dy++) {
      this.previewGraphics.lineBetween(
        x,
        y + dy * tileSizePx,
        x + w,
        y + dy * tileSizePx,
      )
    }

    drawEntranceNotch(
      this.previewGraphics,
      x + 2,
      y + 2,
      w - 4,
      h - 4,
      rotation,
      stroke,
    )

    const hdKey = this.getHDBuildingTextureKey(definitionId)
    if (hdKey) {
      const originY = def.id === 'storehouse' ? 0.9 : 0.86
      const sprite = this.previewSprite
        ? this.previewSprite.setTexture(hdKey)
        : this.scene.add.image(0, 0, hdKey)
      sprite
        .setOrigin(0.5, originY)
        .setPosition(x + w * 0.5, y + h)
        .setDisplaySize(w * 1.28, h * 1.28)
        .setFlipX(rotation === 90 || rotation === 270)
        .setAlpha(0.75)
        .setTint(valid ? 0xdfffe4 : 0xffb3b3)
        .setDepth(16)
        .setVisible(true)
      this.previewSprite = sprite
    } else if (this.previewSprite) {
      this.previewSprite.setVisible(false)
    }
  }

  clearPreview() {
    this.previewGraphics.clear()
    this.previewSprite?.setVisible(false)
  }

  destroy() {
    for (const entry of this.visuals.values()) {
      entry.g.destroy()
      entry.sprite?.destroy()
    }
    this.visuals.clear()
    this.highlightGraphics.destroy()
    this.previewGraphics.destroy()
    this.previewSprite?.destroy()
    this.previewSprite = null
  }
}
