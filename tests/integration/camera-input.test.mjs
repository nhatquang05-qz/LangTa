import assert from 'node:assert/strict'
import test from 'node:test'
import {
  isWithinTileBounds,
  isWithinWorldBounds,
  screenToWorld,
  tileBounds,
  tileCenter,
  tileToWorld,
  worldPixelSize,
  worldToScreen,
  worldToTile,
} from '../../apps/client/src/game/coordinates.ts'
import {
  clampScroll,
  clampZoom,
  computeCameraViewport,
  computeEffectiveMinZoom,
  computeScrollLimits,
  normalizeMoveVector,
  scrollForWorldCenter,
  scrollForZoomAtScreenPoint,
} from '../../apps/client/src/game/cameraMath.ts'
import {
  exceedsDragThreshold,
  isValidInputMode,
  resetSelection,
  shouldIgnoreKeyboardTarget,
  transitionInputMode,
} from '../../apps/client/src/game/inputState.ts'
import { DEFAULT_CAMERA_CONFIG } from '../../apps/client/src/game/cameraConfig.ts'

test('world-to-tile, tile-to-world, tile center and tile bounds support arbitrary tile sizes', () => {
  for (const tileSizePx of [16, 32, 48]) {
    assert.deepEqual(
      worldToTile(
        { x: tileSizePx * 3 + tileSizePx - 1, y: tileSizePx * 2 },
        tileSizePx,
      ),
      { x: 3, y: 2 },
    )
    assert.deepEqual(worldToTile({ x: -1, y: -0.1 }, tileSizePx), {
      x: -1,
      y: -1,
    })
    assert.deepEqual(tileToWorld({ x: 4, y: 5 }, tileSizePx), {
      x: 4 * tileSizePx,
      y: 5 * tileSizePx,
    })
    assert.deepEqual(tileCenter({ x: 4, y: 5 }, tileSizePx), {
      x: 4.5 * tileSizePx,
      y: 5.5 * tileSizePx,
    })
    assert.deepEqual(tileBounds({ x: 2, y: 3 }, tileSizePx), {
      x: 2 * tileSizePx,
      y: 3 * tileSizePx,
      width: tileSizePx,
      height: tileSizePx,
    })
  }
})

test('coordinate boundary checks validate world and tile bounds', () => {
  const world = { width: 32, height: 48, tileSizePx: 32 }
  assert.deepEqual(worldPixelSize(world), { width: 1024, height: 1536 })
  assert.equal(isWithinTileBounds({ x: 0, y: 0 }, world), true)
  assert.equal(isWithinTileBounds({ x: 31, y: 47 }, world), true)
  assert.equal(isWithinTileBounds({ x: -1, y: 0 }, world), false)
  assert.equal(isWithinTileBounds({ x: 32, y: 0 }, world), false)
  assert.equal(isWithinTileBounds({ x: 1.5, y: 0 }, world), false)

  assert.equal(isWithinWorldBounds({ x: 0, y: 0 }, world), true)
  assert.equal(isWithinWorldBounds({ x: 1023.9, y: 1535.9 }, world), true)
  assert.equal(isWithinWorldBounds({ x: 1024, y: 0 }, world), false)
  assert.equal(isWithinWorldBounds({ x: -0.1, y: 10 }, world), false)
  assert.equal(isWithinWorldBounds({ x: NaN, y: 10 }, world), false)
})

test('screen-to-world and world-to-screen projections invert accurately across pan, zoom and resize', () => {
  const camera = {
    scrollX: 240,
    scrollY: 160,
    zoom: 1.5,
    width: 800,
    height: 600,
  }
  const screen = { x: 520, y: 210 }
  const world = screenToWorld(screen, camera)
  const roundTrip = worldToScreen(world, camera)
  assert.ok(Math.abs(roundTrip.x - screen.x) < 1e-9)
  assert.ok(Math.abs(roundTrip.y - screen.y) < 1e-9)

  // Zooming toward cursor keeps the exact world point under the cursor.
  const nextZoom = 2.2
  const nextScroll = scrollForZoomAtScreenPoint(
    screen,
    camera.scrollX,
    camera.scrollY,
    camera.zoom,
    nextZoom,
    camera.width,
    camera.height,
    2048,
    2048,
  )
  const worldAfter = screenToWorld(screen, {
    ...camera,
    scrollX: nextScroll.scrollX,
    scrollY: nextScroll.scrollY,
    zoom: nextZoom,
  })
  assert.ok(Math.abs(worldAfter.x - world.x) < 1e-9)
  assert.ok(Math.abs(worldAfter.y - world.y) < 1e-9)
})

test('camera bounds clamp to map edges and center when viewport exceeds map', () => {
  // Map 1024x1024 inside 600x600 viewport at zoom 1 -> scroll in [0, 424]
  const normal = computeScrollLimits(1024, 1024, 600, 600, 1)
  assert.deepEqual(normal, {
    minScrollX: 0,
    maxScrollX: 424,
    minScrollY: 0,
    maxScrollY: 424,
  })
  assert.deepEqual(clampScroll(-50, 999, normal), { scrollX: 0, scrollY: 424 })

  // Map 1024x1024 at zoom 0.5 inside 600x600 viewport -> visible 1200x1200 > 1024x1024 -> centered!
  const letterboxed = computeScrollLimits(1024, 1024, 600, 600, 0.5)
  assert.equal(letterboxed.minScrollX, letterboxed.maxScrollX)
  assert.equal(letterboxed.minScrollY, letterboxed.maxScrollY)
  const vp = computeCameraViewport(
    letterboxed.minScrollX,
    letterboxed.minScrollY,
    600,
    600,
    0.5,
  )
  assert.equal(vp.x + vp.width / 2, 512)
  assert.equal(vp.y + vp.height / 2, 512)

  // Centering camera on a world point respects bounds.
  const focused = scrollForWorldCenter(
    { x: 10, y: 10 },
    600,
    600,
    1024,
    1024,
    1,
  )
  assert.deepEqual(focused, { scrollX: 0, scrollY: 0 })
})

test('zoom clamp, effective min zoom and diagonal movement normalization work as expected', () => {
  assert.equal(
    clampZoom(
      0.1,
      DEFAULT_CAMERA_CONFIG.minZoom,
      DEFAULT_CAMERA_CONFIG.maxZoom,
    ),
    0.5,
  )
  assert.equal(
    clampZoom(5, DEFAULT_CAMERA_CONFIG.minZoom, DEFAULT_CAMERA_CONFIG.maxZoom),
    3,
  )
  assert.equal(clampZoom(NaN, 0.5, 3), 1)
  assert.equal(computeEffectiveMinZoom(1024, 1024, 600, 600, 0.5, 3), 0.5)
  assert.equal(
    computeEffectiveMinZoom(2048, 2048, 600, 600, 0.5, 3),
    600 / 2048,
  )

  assert.deepEqual(normalizeMoveVector(0, 0), { x: 0, y: 0 })
  assert.deepEqual(normalizeMoveVector(1, 0), { x: 1, y: 0 })
  const diag = normalizeMoveVector(1, -1)
  assert.ok(Math.abs(Math.hypot(diag.x, diag.y) - 1) < 1e-12)
})

test('drag threshold, selection reset, keyboard target guard and input mode transitions', () => {
  assert.equal(
    exceedsDragThreshold({ x: 10, y: 10 }, { x: 13, y: 12 }, 5),
    false,
  )
  assert.equal(
    exceedsDragThreshold({ x: 10, y: 10 }, { x: 13, y: 14 }, 5),
    true,
  )

  assert.equal(resetSelection(), null)

  assert.equal(shouldIgnoreKeyboardTarget({ tagName: 'INPUT' }), true)
  assert.equal(shouldIgnoreKeyboardTarget({ tagName: 'textarea' }), true)
  assert.equal(shouldIgnoreKeyboardTarget({ tagName: 'SELECT' }), true)
  assert.equal(shouldIgnoreKeyboardTarget({ isContentEditable: true }), true)
  assert.equal(shouldIgnoreKeyboardTarget({ tagName: 'CANVAS' }), false)
  assert.equal(shouldIgnoreKeyboardTarget(null), false)

  assert.equal(isValidInputMode('default'), true)
  assert.equal(isValidInputMode('inspect'), true)
  assert.equal(isValidInputMode('build'), true)
  assert.equal(isValidInputMode('unknown'), false)

  assert.deepEqual(transitionInputMode('default', 'inspect'), {
    mode: 'inspect',
    clearSelection: false,
  })
  assert.deepEqual(transitionInputMode('inspect', 'default'), {
    mode: 'default',
    clearSelection: true,
  })
  assert.deepEqual(transitionInputMode('default', 'build'), {
    mode: 'build',
    clearSelection: true,
  })
})
