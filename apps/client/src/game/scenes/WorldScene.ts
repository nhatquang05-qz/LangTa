import Phaser from 'phaser'
import { catalogs } from '@langta/game-data'
import type {
  CameraViewportRect,
  ScreenPosition,
  TilePosition,
  WorldState,
} from '@langta/shared'
import {
  getBuildingAtTile,
  validateBuildingPlacement,
} from '@langta/simulation'
import { DEFAULT_CAMERA_CONFIG } from '../cameraConfig.ts'
import { CameraController } from '../CameraController.ts'
import { InputManager } from '../InputManager.ts'
import { BuildingRenderer } from '../BuildingRenderer.ts'
import { PathfindingDebugOverlay } from '../PathfindingDebugOverlay.ts'
import { VillagerRenderer } from '../VillagerRenderer.ts'
import { isWithinTileBounds, tileBounds, worldToTile } from '../coordinates.ts'
import { ChunkManager } from '../ChunkManager.ts'
import { useGameView } from '../bridge'

function sameTile(a: TilePosition | null, b: TilePosition | null): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return a.x === b.x && a.y === b.y
}

function viewportChanged(
  a: CameraViewportRect | null,
  b: CameraViewportRect,
): boolean {
  if (!a) return true
  return (
    Math.abs(a.x - b.x) > 0.5 ||
    Math.abs(a.y - b.y) > 0.5 ||
    Math.abs(a.width - b.width) > 0.5 ||
    Math.abs(a.height - b.height) > 0.5
  )
}

export class WorldScene extends Phaser.Scene {
  private cameraController: CameraController | null = null
  private inputManager: InputManager | null = null
  private villagerRenderer: VillagerRenderer | null = null
  private chunkManager: ChunkManager | null = null
  private hoverGraphics: Phaser.GameObjects.Graphics | null = null
  private selectionGraphics: Phaser.GameObjects.Graphics | null = null
  private destinationMarkerGraphics: Phaser.GameObjects.Graphics | null = null
  private dayNightOverlay: Phaser.GameObjects.Rectangle | null = null
  private weatherGraphics: Phaser.GameObjects.Graphics | null = null
  private lastDayPhase: string | null = null
  private weatherAnimTick = 0
  private lastReportedZoom = -1
  private lastReportedViewport: CameraViewportRect | null = null
  private lastWorldRef: WorldState | null = null
  private simAccumulatorMs = 0

  constructor() {
    super('world')
  }

  create() {
    this.lastReportedZoom = -1
    this.lastReportedViewport = null
    this.lastWorldRef = null
    this.simAccumulatorMs = 0

    this.hoverGraphics = this.add.graphics().setDepth(10)
    this.selectionGraphics = this.add.graphics().setDepth(11)
    this.destinationMarkerGraphics = this.add.graphics().setDepth(12)
    this.dayNightOverlay = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, 0x101833, 0)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(50)
    this.weatherGraphics = this.add.graphics().setScrollFactor(0).setDepth(51)
    this.lastDayPhase = null
    this.weatherAnimTick = 0
    const renderer = new BuildingRenderer(this)
    const villagerRenderer = new VillagerRenderer(this)
    const debugOverlay = new PathfindingDebugOverlay(this)
    this.villagerRenderer = villagerRenderer

    const initialState = useGameView.getState()
    const controller = new CameraController(this.cameras.main, {
      ...DEFAULT_CAMERA_CONFIG,
      moveSpeed: initialState.cameraSpeed,
      edgeScrollEnabled: initialState.edgeScrollEnabled,
    })
    this.cameraController = controller

    const resolveTileAtScreen = (
      point: ScreenPosition | null,
    ): TilePosition | null => {
      const world = useGameView.getState().world
      if (!point || !world) return null
      const worldPos = controller.screenToWorldPoint(point)
      const tile = worldToTile(worldPos, world.tileSizePx)
      return isWithinTileBounds(tile, world) ? tile : null
    }

    const updateHoverFromScreen = (point: ScreenPosition | null) => {
      const state = useGameView.getState()
      const next = resolveTileAtScreen(point)
      if (!sameTile(state.hoveredTile, next)) {
        state.setHoveredTile(next)
      }
      let nextVillagerId: string | null = null
      if (
        point &&
        state.village &&
        state.inputMode !== 'build' &&
        state.inputMode !== 'demolish'
      ) {
        const worldPos = controller.screenToWorldPoint(point)
        const hit = villagerRenderer.findAtWorldPoint(
          state.village.villagers,
          worldPos,
          state.village.world.tileSizePx,
        )
        nextVillagerId = hit ? hit.id : null
      }
      if (state.hoveredVillagerId !== nextVillagerId) {
        state.setHoveredVillager(nextVillagerId)
      }
    }

    const input = new InputManager(this, {
      onHoverScreen: updateHoverFromScreen,
      onSelectScreen: (point) => {
        const state = useGameView.getState()
        if (state.village) {
          const worldPos = controller.screenToWorldPoint(point)
          const hitVillager = villagerRenderer.findAtWorldPoint(
            state.village.villagers,
            worldPos,
            state.village.world.tileSizePx,
          )
          if (hitVillager) {
            state.selectVillager(hitVillager.id)
            return
          }
        }
        const tile = resolveTileAtScreen(point)
        if (!tile) return
        const building = state.village
          ? getBuildingAtTile(state.village, tile.x, tile.y)
          : undefined
        if (building) {
          state.selectBuilding(building.id)
        } else if (state.selection?.kind === 'villager') {
          // Direct NPC Click-to-Move when a villager is already selected
          state.directMoveSelectedVillager(tile)
        } else {
          state.selectTile(tile)
        }
      },
      onPlaceScreen: (point) => {
        const tile = resolveTileAtScreen(point)
        if (!tile) return
        useGameView.getState().placeActiveBuilding(tile.x, tile.y)
      },
      onTerraformArea: (from, to) => {
        const start = resolveTileAtScreen(from),
          end = resolveTileAtScreen(to)
        if (start && end) useGameView.getState().terraformArea(start, end)
      },
      onDemolishScreen: (point) => {
        const tile = resolveTileAtScreen(point)
        if (!tile) return
        const state = useGameView.getState()
        const building = state.village
          ? getBuildingAtTile(state.village, tile.x, tile.y)
          : undefined
        if (building) {
          state.requestDemolish(building.id)
        }
      },
      onMoveTargetScreen: (point) => {
        const tile = resolveTileAtScreen(point)
        if (!tile) return
        useGameView.getState().issueMoveTargetAtTile(tile)
      },
      onContextCommandScreen: (point) => {
        const state = useGameView.getState()
        if (state.selection?.kind === 'villager') {
          const tile = resolveTileAtScreen(point)
          if (tile) {
            state.contextCommandSelectedVillager(tile)
            return
          }
        }
        state.cancelAction()
      },
      onCancelAction: () => {
        useGameView.getState().cancelAction()
      },
      onToggleBuildMenu: () => {
        useGameView.getState().toggleBuildMenu()
      },
      onRotatePreview: () => {
        useGameView.getState().rotatePreview()
      },
      onToggleDemolish: () => {
        useGameView.getState().toggleDemolishMode()
      },
      onDragDelta: (dx, dy) => {
        controller.panByScreenDelta(dx, dy)
        this.syncCameraSnapshot()
        updateHoverFromScreen(input.getPointerScreen())
      },
      onWheelZoom: (deltaY, point) => {
        controller.zoomAtScreenPoint(deltaY, point)
      },
      onBlur: () => {
        controller.stopMotion()
      },
    })
    input.setMode(initialState.inputMode)
    this.inputManager = input

    this.chunkManager = new ChunkManager(this)

    const drawTerrain = (s: ReturnType<typeof useGameView.getState>) => {
      if (!s.world || !this.chunkManager) return
      this.chunkManager.syncWorld(s.world, {
        objectsVisible: s.objectsVisible,
        spawnVisible: s.devMode && s.spawnVisible,
        gridVisible: s.gridVisible || s.inputMode === 'build',
      })
      this.chunkManager.update(this.cameras.main)
    }

    const drawTileHover = (s: ReturnType<typeof useGameView.getState>) => {
      const g = this.hoverGraphics
      if (!g) return
      g.clear()
      if (
        !s.world ||
        !s.hoveredTile ||
        s.inputMode === 'build' ||
        !isWithinTileBounds(s.hoveredTile, s.world)
      )
        return
      const bounds = tileBounds(s.hoveredTile, s.world.tileSizePx)
      g.fillStyle(0xfff8d1, 0.16).fillRect(
        bounds.x,
        bounds.y,
        bounds.width,
        bounds.height,
      )
      g.lineStyle(1.5, 0xfff8d1, 0.85).strokeRect(
        bounds.x + 0.75,
        bounds.y + 0.75,
        bounds.width - 1.5,
        bounds.height - 1.5,
      )
    }

    const drawTileSelection = (s: ReturnType<typeof useGameView.getState>) => {
      const g = this.selectionGraphics
      if (!g) return
      g.clear()
      if (
        !s.world ||
        s.selection?.kind !== 'tile' ||
        !isWithinTileBounds(s.selection.tile, s.world)
      )
        return
      const bounds = tileBounds(s.selection.tile, s.world.tileSizePx)
      g.lineStyle(2.5, 0xffe47a, 1).strokeRect(
        bounds.x + 1.25,
        bounds.y + 1.25,
        bounds.width - 2.5,
        bounds.height - 2.5,
      )
    }

    const drawBuildingOverlays = (
      s: ReturnType<typeof useGameView.getState>,
    ) => {
      if (!s.village) {
        renderer.clearPreview()
        return
      }
      const tileSizePx = s.village.world.tileSizePx
      const selectedBuilding =
        s.selection?.kind === 'building'
          ? (s.village.buildings[s.selection.instanceId] ?? null)
          : null
      const hoveredBuilding = s.hoveredTile
        ? (getBuildingAtTile(s.village, s.hoveredTile.x, s.hoveredTile.y) ??
          null)
        : null
      const demolishTarget = s.demolishConfirmId
        ? (s.village.buildings[s.demolishConfirmId] ?? null)
        : null

      renderer.drawHighlights(
        tileSizePx,
        selectedBuilding,
        s.inputMode === 'build' ? null : hoveredBuilding,
        s.inputMode === 'demolish',
        demolishTarget,
      )

      if (s.inputMode === 'build' && s.activeBuildId && s.hoveredTile) {
        const errors = validateBuildingPlacement(
          s.village,
          {
            definitionId: s.activeBuildId,
            x: s.hoveredTile.x,
            y: s.hoveredTile.y,
            rotation: s.previewRotation,
          },
          catalogs,
        )
        renderer.drawPreview(
          tileSizePx,
          s.hoveredTile,
          s.activeBuildId,
          s.previewRotation,
          errors.length === 0,
        )
      } else {
        renderer.clearPreview()
      }
    }

    const drawVillagerOverlays = (
      s: ReturnType<typeof useGameView.getState>,
    ) => {
      if (!s.village) return
      const selected =
        s.selection?.kind === 'villager'
          ? (s.village.villagers[s.selection.villagerId] ?? null)
          : null
      const hovered =
        s.hoveredVillagerId &&
        s.inputMode !== 'build' &&
        s.inputMode !== 'demolish'
          ? (s.village.villagers[s.hoveredVillagerId] ?? null)
          : null
      villagerRenderer.drawHighlights(
        s.village.world.tileSizePx,
        selected,
        hovered,
      )
    }

    const drawDebugOverlays = (s: ReturnType<typeof useGameView.getState>) => {
      debugOverlay.render(s.village, {
        showNavGrid: s.debugNavGrid,
        showPaths: s.debugPaths,
        showAccessPoints: s.debugAccessPoints,
        selection: s.selection,
      })
    }

    if (initialState.world && initialState.village) {
      this.lastWorldRef = initialState.world
      drawTerrain(initialState)
      renderer.syncBuildings(
        initialState.village.buildings,
        initialState.village.constructionSites,
        initialState.world.tileSizePx,
        initialState.village.farms,
      )
      villagerRenderer.syncVillagers(
        initialState.village.villagers,
        initialState.world.tileSizePx,
        initialState.village,
      )
      controller.setWorld(initialState.world, true)
      this.syncCameraSnapshot(true)
    }
    drawTileHover(initialState)
    drawTileSelection(initialState)
    drawBuildingOverlays(initialState)
    drawVillagerOverlays(initialState)
    drawDebugOverlays(initialState)

    useGameView.getState().registerCameraActions({
      zoomIn: () => controller.zoomIn(),
      zoomOut: () => controller.zoomOut(),
      resetZoom: () => controller.resetZoom(),
      resetCamera: () => controller.resetCamera(),
      focusStartingArea: () => controller.focusStartingArea(),
      focusWorldPoint: (point) => controller.focusWorldPoint(point),
    })

    const onVisibilityChange = () => {
      if (document.hidden) {
        this.simAccumulatorMs = 0
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    const onScaleResize = (gameSize: Phaser.Structs.Size) => {
      controller.handleResize(gameSize.width, gameSize.height)
      this.dayNightOverlay?.setSize(gameSize.width, gameSize.height)
      this.syncCameraSnapshot(true)
    }
    this.scale.on(Phaser.Scale.Events.RESIZE, onScaleResize)

    const unsubscribe = useGameView.subscribe((s, prev) => {
      if (s.activeModal !== prev.activeModal) input.setEnabled(!s.activeModal)
      const worldSeedOrSizeChanged =
        s.world &&
        (!this.lastWorldRef ||
          s.world.seed !== this.lastWorldRef.seed ||
          s.world.width !== this.lastWorldRef.width ||
          s.world.height !== this.lastWorldRef.height ||
          s.world.attempt !== this.lastWorldRef.attempt ||
          s.world.spawn !== this.lastWorldRef.spawn)

      if (worldSeedOrSizeChanged && s.world) {
        this.lastWorldRef = s.world
        this.simAccumulatorMs = 0
        drawTerrain(s)
        controller.setWorld(s.world, true)
        this.syncCameraSnapshot(true)
      } else if (
        s.world !== prev.world ||
        s.gridVisible !== prev.gridVisible ||
        s.spawnVisible !== prev.spawnVisible ||
        s.objectsVisible !== prev.objectsVisible ||
        s.devMode !== prev.devMode ||
        (s.inputMode === 'build') !== (prev.inputMode === 'build')
      ) {
        drawTerrain(s)
      }

      if (
        s.village &&
        (s.village.buildings !== prev.village?.buildings ||
          s.village.farms !== prev.village?.farms ||
          s.village.constructionSites !== prev.village?.constructionSites ||
          worldSeedOrSizeChanged)
      ) {
        renderer.syncBuildings(
          s.village.buildings,
          s.village.constructionSites,
          s.village.world.tileSizePx,
          s.village.farms,
        )
      }

      if (
        s.hoveredTile !== prev.hoveredTile ||
        s.inputMode !== prev.inputMode ||
        s.world !== prev.world
      ) {
        drawTileHover(s)
      }

      if (s.selection !== prev.selection || s.world !== prev.world) {
        drawTileSelection(s)
      }

      if (
        s.hoveredTile !== prev.hoveredTile ||
        s.selection !== prev.selection ||
        s.inputMode !== prev.inputMode ||
        s.activeBuildId !== prev.activeBuildId ||
        s.previewRotation !== prev.previewRotation ||
        s.demolishConfirmId !== prev.demolishConfirmId ||
        s.village !== prev.village
      ) {
        drawBuildingOverlays(s)
      }

      if (
        s.village &&
        (s.village.villagers !== prev.village?.villagers ||
          worldSeedOrSizeChanged)
      ) {
        villagerRenderer.syncVillagers(
          s.village.villagers,
          s.village.world.tileSizePx,
          s.village,
        )
      }

      if (
        s.hoveredVillagerId !== prev.hoveredVillagerId ||
        s.selection !== prev.selection ||
        s.inputMode !== prev.inputMode ||
        s.village !== prev.village
      ) {
        drawVillagerOverlays(s)
      }

      if (
        s.debugNavGrid !== prev.debugNavGrid ||
        s.debugPaths !== prev.debugPaths ||
        s.debugAccessPoints !== prev.debugAccessPoints ||
        s.selection !== prev.selection ||
        s.village !== prev.village
      ) {
        drawDebugOverlays(s)
      }

      if (s.cameraSpeed !== prev.cameraSpeed) {
        controller.setMoveSpeed(s.cameraSpeed)
      }
      if (s.edgeScrollEnabled !== prev.edgeScrollEnabled) {
        controller.setEdgeScrollEnabled(s.edgeScrollEnabled)
      }
      if (s.inputMode !== prev.inputMode) {
        input.setMode(s.inputMode)
      }
      const phase = s.village?.calendar?.dayPhase ?? 'day'
      if (phase !== this.lastDayPhase && this.dayNightOverlay) {
        this.lastDayPhase = phase
        if (phase === 'dawn') this.dayNightOverlay.setFillStyle(0xf2b56b, 0.06)
        else if (phase === 'dusk')
          this.dayNightOverlay.setFillStyle(0xd97a3a, 0.1)
        else if (phase === 'night')
          this.dayNightOverlay.setFillStyle(0x131d3b, 0.18)
        else this.dayNightOverlay.setFillStyle(0x000000, 0)
      }
    })

    const cleanup = () => {
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup)
      this.events.off(Phaser.Scenes.Events.DESTROY, cleanup)
      this.scale.off(Phaser.Scale.Events.RESIZE, onScaleResize)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      this.simAccumulatorMs = 0
      unsubscribe()
      input.destroy()
      controller.destroy()
      renderer.destroy()
      villagerRenderer.destroy()
      debugOverlay.destroy()
      this.inputManager = null
      this.cameraController = null
      this.villagerRenderer = null
      this.hoverGraphics = null
      this.selectionGraphics = null
      this.destinationMarkerGraphics?.destroy()
      this.destinationMarkerGraphics = null
      this.dayNightOverlay?.destroy()
      this.dayNightOverlay = null
      this.weatherGraphics?.destroy()
      this.weatherGraphics = null
      this.lastDayPhase = null
      this.chunkManager?.destroy()
      this.chunkManager = null
      const view = useGameView.getState()
      view.registerCameraActions(null)
      view.setHoveredTile(null)
      view.setHoveredVillager(null)
      view.clearSelection()
      view.setReady(false)
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup)
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup)
    useGameView.getState().setReady(true)
  }

  override update(_time: number, delta: number) {
    const viewState = useGameView.getState()
    if (!document.hidden) {
      this.simAccumulatorMs = viewState.stepSimulation(
        delta,
        this.simAccumulatorMs,
      )
    }
    const postStep = useGameView.getState()
    const paused = postStep.village?.paused ?? false
    this.villagerRenderer?.updateAnimation(delta, paused, 1)
    if (this.destinationMarkerGraphics) {
      this.destinationMarkerGraphics.clear()
      const marker = postStep.destinationMarker
      if (marker && postStep.world) {
        const remaining = marker.expiresAt - performance.now()
        if (remaining > 0) {
          const t = 1 - remaining / 1800
          const ts = postStep.world.tileSizePx
          const cx = (marker.tile.x + 0.5) * ts
          const cy = (marker.tile.y + 0.5) * ts
          this.destinationMarkerGraphics.lineStyle(
            2,
            0xfff0a6,
            Math.max(0.1, 1 - t),
          )
          this.destinationMarkerGraphics.strokeCircle(
            cx,
            cy,
            ts * (0.25 + t * 0.45),
          )
        }
      }
    }
    if (this.weatherGraphics) {
      this.weatherGraphics.clear()
      const w = postStep.village?.weather
      if (w && !w.reducedEffects && w.rainfall >= 20) {
        if (!paused) this.weatherAnimTick += delta * 0.05
        const drops = w.rainfall >= 60 ? 45 : 22
        const sw = this.scale.width
        const sh = this.scale.height
        this.weatherGraphics.lineStyle(1, 0xa8c8f0, 0.35)
        for (let i = 0; i < drops; i++) {
          const x = (((i * 73 + this.weatherAnimTick * 3) % sw) + sw) % sw
          const y = (((i * 47 + this.weatherAnimTick * 12) % sh) + sh) % sh
          this.weatherGraphics.lineBetween(x, y, x - 3, y + 10)
        }
      }
    }
    // Keep selection/hover ring glued to moving villagers smoothly.
    if (
      postStep.village &&
      (postStep.selection?.kind === 'villager' || postStep.hoveredVillagerId)
    ) {
      const selected =
        postStep.selection?.kind === 'villager'
          ? (postStep.village.villagers[postStep.selection.villagerId] ?? null)
          : null
      const hovered =
        postStep.hoveredVillagerId &&
        postStep.inputMode !== 'build' &&
        postStep.inputMode !== 'demolish'
          ? (postStep.village.villagers[postStep.hoveredVillagerId] ?? null)
          : null
      this.villagerRenderer?.drawHighlights(
        postStep.village.world.tileSizePx,
        selected,
        hovered,
      )
    }
    const controller = this.cameraController
    const input = this.inputManager
    if (!controller || !input) return
    if (this.chunkManager && this.chunkManager.getStats().activeChunks === 0) {
      this.chunkManager.update(this.cameras.main)
    }
    const moved = controller.update(
      delta,
      input.getMovementVector(),
      input.getPointerScreen(),
    )
    if (moved) {
      this.syncCameraSnapshot()
      this.chunkManager?.update(this.cameras.main)
      const pointer = input.getPointerScreen()
      if (pointer) {
        const world = useGameView.getState().world
        if (world) {
          const tile = worldToTile(
            controller.screenToWorldPoint(pointer),
            world.tileSizePx,
          )
          const next = isWithinTileBounds(tile, world) ? tile : null
          if (!sameTile(useGameView.getState().hoveredTile, next)) {
            useGameView.getState().setHoveredTile(next)
          }
        }
      }
    }
  }

  private syncCameraSnapshot(force = false) {
    const controller = this.cameraController
    if (!controller) return
    const snapshot = controller.getSnapshot()
    if (
      force ||
      Math.abs(snapshot.zoom - this.lastReportedZoom) > 0.002 ||
      viewportChanged(this.lastReportedViewport, snapshot.viewport)
    ) {
      this.lastReportedZoom = snapshot.zoom
      this.lastReportedViewport = snapshot.viewport
      useGameView.getState().setCameraState(snapshot.zoom, snapshot.viewport)
      this.chunkManager?.update(this.cameras.main)
    }
  }
}
