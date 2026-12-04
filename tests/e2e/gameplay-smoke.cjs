const assert = require('node:assert/strict')
const path = require('node:path')
const { chromium } = require(process.argv[2] || 'playwright')

;(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  })
  await context.addInitScript(() => {
    window.qaModule = (path) =>
      performance
        .getEntriesByType('resource')
        .find((r) => new URL(r.name).pathname === path)?.name ?? path
  })
  const page = await context.newPage()
  const errors = []
  page.on('request', (request) => {
    if (request.url().includes('/api/v1/worlds'))
      console.log('Request', request.method(), request.url())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', async (response) => {
    if (
      response.url().includes('/saves') &&
      response.request().method() === 'POST'
    ) {
      const body = await response.json().catch(() => ({}))
      console.log(
        'Cloud write',
        response.status(),
        body.ok,
        body.data?.save?.worldId,
        body.data?.save?.saveRevision,
        body.error?.code,
      )
    }
  })
  const base = 'http://localhost:5173'
  const root = process.cwd().replaceAll('\\', '/')
  let fixtureUserId
  const fixtureName = `smoke_${Date.now()}`
  try {
    await page.goto(base)
    await page.waitForFunction(async () => {
      const { useGameView } = await import(
        window.qaModule('/src/game/bridge.ts')
      )
      return (
        useGameView.getState().ready && useGameView.getState().persistenceReady
      )
    })
    assert.equal(await page.locator('.game-host canvas').count(), 1)
    await page.getByRole('button', { name: 'Xây', exact: true }).click()
    await page.getByRole('button', { name: 'Dân', exact: true }).click()
    assert.equal(
      await page.evaluate(
        async () =>
          (
            await import(window.qaModule('/src/game/bridge.ts'))
          ).useGameView.getState().activePanel,
      ),
      'villagerPanel',
    )
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    await page.keyboard.press('Escape')
    assert.deepEqual(
      await page.evaluate(async () => {
        const s = (
          await import(window.qaModule('/src/game/bridge.ts'))
        ).useGameView.getState()
        return [s.activeModal, s.activePanel]
      }),
      [null, 'villagerPanel'],
    )
    await page.keyboard.press('Escape')
    const result = await page.evaluate(async (root) => {
      const { useGameView } = await import(
        window.qaModule('/src/game/bridge.ts')
      )
      const sim = await import(`/@fs/${root}/packages/simulation/src/index.ts`)
      const data = await import(`/@fs/${root}/packages/game-data/src/index.ts`)
      let s = useGameView.getState()
      const initial = s.village
      if (initial.world.unlockedBounds.width !== 32)
        throw Error('Starting land is not 32 tiles')
      const tile = initial.world.tiles.find(
        (t) =>
          sim.isLandUnlocked(initial.world, t.x, t.y) &&
          t.terrainId === 'grass' &&
          !t.buildingId &&
          !t.naturalObjectId &&
          !t.depositId &&
          !Object.values(initial.villagers).some(
            (v) => v.position.x === t.x && v.position.y === t.y,
          ),
      )
      s.terraformTileAction('build_dirt_road', tile)
      if (
        useGameView.getState().world.tiles[
          tile.y * initial.world.width + tile.x
        ].terrainId !== 'dirt'
      )
        throw Error('Road conversion failed')
      s.terraformTileAction('level_ground', tile)
      s = useGameView.getState()
      const candidates = s.world.tiles
        .filter((t) => sim.isLandUnlocked(s.world, t.x, t.y))
        .sort(
          (a, b) =>
            Math.hypot(a.x - s.world.spawn.x, a.y - s.world.spawn.y) -
            Math.hypot(b.x - s.world.spawn.x, b.y - s.world.spawn.y),
        )
      const spot = candidates.find(
        (t) =>
          sim.validateBuildingPlacement(
            s.village,
            { definitionId: 'vegetable_garden', x: t.x, y: t.y },
            data.catalogs,
          ).length === 0,
      )
      if (!spot) throw Error('No garden placement available')
      s.startBuild('vegetable_garden')
      s.placeActiveBuilding(spot.x, spot.y)
      s.cancelAction()
      const garden = Object.values(
        useGameView.getState().village.buildings,
      ).find((b) => b.definitionId === 'vegetable_garden')
      let insideWorker = false
      for (let i = 0; i < 300; i++) {
        useGameView.getState().stepSimulation(1000, 0)
        const v = useGameView.getState().village
        insideWorker ||= Object.values(v.villagers).some(
          (n) =>
            n.currentJobId &&
            v.jobs[n.currentJobId]?.target.buildingId === garden.id &&
            garden.occupiedTiles.some(
              (t) => t.x === n.position.x && t.y === n.position.y,
            ),
        )
      }
      s = useGameView.getState()
      const farm = Object.values(s.village.farms).find(
        (f) => f.buildingId === garden.id,
      )
      if (!farm?.totalHarvests)
        throw Error(
          'No vegetable harvest after 300 ticks: ' +
            JSON.stringify({ farm, jobs: s.village.jobs }),
        )
      if (!insideWorker) throw Error('No farmer entered the garden')
      s.selectBuilding(garden.id)
      await (
        await import(window.qaModule('/src/services/autosave.ts'))
      ).checkpoint()
      return {
        worldId: s.currentWorldId,
        tick: s.village.clock.tick,
        harvests: farm.totalHarvests,
        food: s.village.resources.vegetables ?? 0,
      }
    }, root)
    await page.getByTestId('farm-workforce-box').waitFor()
    await page.reload()
    await page.waitForFunction(
      async () =>
        (
          await import(window.qaModule('/src/game/bridge.ts'))
        ).useGameView.getState().persistenceReady,
    )
    const restored = await page.evaluate(async () => {
      const s = (
        await import(window.qaModule('/src/game/bridge.ts'))
      ).useGameView.getState()
      return {
        worldId: s.currentWorldId,
        tick: s.village.clock.tick,
        buildings: Object.keys(s.village.buildings).length,
      }
    })
    assert.equal(restored.worldId, result.worldId)
    assert.ok(restored.tick >= result.tick)
    if (process.argv.includes('--mysql')) {
      fixtureUserId = await page.evaluate(async (username) => {
        const api = (
          await import(window.qaModule('/src/services/apiClient.ts'))
        ).apiClient
        const r = await api.register({
          username,
          email: `${username}@example.invalid`,
          password: 'Smoke-only-password-123!',
        })
        if (!r.ok) throw Error(r.error.message)
        const store = (await import(window.qaModule('/src/game/bridge.ts')))
          .useGameView
        store.getState().setAuthUser(r.data.user)
        await (
          await import(window.qaModule('/src/services/autosave.ts'))
        ).checkpoint()
        return r.data.user.id
      }, fixtureName)
      await page.waitForFunction(async () =>
        (await import(window.qaModule('/src/game/bridge.ts'))).useGameView
          .getState()
          .saveStatus.includes('Đã đồng bộ'),
      )
      await page.evaluate(async () => {
        const api = (
          await import(window.qaModule('/src/services/apiClient.ts'))
        ).apiClient
        const worlds = await api.listWorlds()
        if (!worlds.ok || worlds.data.length !== 1)
          throw Error('Cloud world not persisted')
        const w = worlds.data[0]
        const loaded = await api.loadLatestSave(w.id)
        if (!loaded.ok || loaded.data.snapshot.state.clock.tick < 300)
          throw Error(
            'Cloud load failed: ' +
              JSON.stringify(
                loaded.ok
                  ? {
                      tick: loaded.data.snapshot.state.clock.tick,
                      revision: loaded.data.saveRevision,
                    }
                  : loaded.error,
              ),
          )
        const external = await api.saveSnapshot(
          w.id,
          loaded.data.snapshot,
          loaded.data.saveRevision,
          'manual',
          crypto.randomUUID(),
        )
        if (!external.ok) throw Error('Conflict fixture failed')
        const store = (await import(window.qaModule('/src/game/bridge.ts')))
          .useGameView
        store.getState().stepSimulation(1000, 0)
        await (
          await import(window.qaModule('/src/services/autosave.ts'))
        ).checkpoint()
      })
      await page.waitForFunction(async () =>
        (await import(window.qaModule('/src/game/bridge.ts'))).useGameView
          .getState()
          .saveStatus.includes('Cloud có bản mới hơn'),
      )
    }
    await page.route('http://localhost:4000/**', (route) => route.abort())
    await page.evaluate(async () => {
      const { useGameView } = await import(
        window.qaModule('/src/game/bridge.ts')
      )
      useGameView.getState().stepSimulation(1000, 0)
      await (
        await import(window.qaModule('/src/services/autosave.ts'))
      ).checkpoint()
      if (!useGameView.getState().saveStatus.startsWith('Đã lưu'))
        throw Error('Offline local save failed')
    })
    await page.screenshot({
      path: path.join(root, 'tests/e2e/gameplay-smoke.png'),
    })
    await page.goto(`${base}/@fs/${root}/tests/e2e/remount.html`)
    await page.waitForFunction(
      () => document.querySelector('output')?.textContent === 'PASS',
      { timeout: 30000 },
    )
    assert.deepEqual(errors, [])
    console.log(
      JSON.stringify(
        {
          result,
          restored,
          strictMode: 'PASS',
          cloud: fixtureUserId ? 'PASS including conflict' : 'not requested',
          pageErrors: errors,
        },
        null,
        2,
      ),
    )
  } finally {
    await browser.close()
    if (fixtureUserId) {
      const { loadServerConfig } =
        await import('../../apps/server/src/config/env.ts')
      const { createMysqlPool } =
        await import('../../apps/server/src/database/pool.ts')
      const pool = createMysqlPool(loadServerConfig().db)
      try {
        await pool.execute('DELETE FROM users WHERE id=? AND username=?', [
          fixtureUserId,
          fixtureName,
        ])
      } finally {
        await pool.end()
      }
    }
  }
})().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
