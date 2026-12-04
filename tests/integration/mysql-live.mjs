import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { loadServerConfig } from '../../apps/server/src/config/env.ts'
import { createMysqlPool } from '../../apps/server/src/database/pool.ts'
import { MysqlServerRepository } from '../../apps/server/src/repositories/mysql.ts'
import { createApp } from '../../apps/server/src/app.ts'
import {
  catalogs,
  startingScenario,
  worldGenerationConfig,
  villagerDataBundle,
} from '@langta/game-data'
import {
  generateWorld,
  createVillageState,
  createSaveSnapshot,
} from '@langta/simulation'

test('Live MySQL: HTTP auth, persistence across repositories, revision race, idempotency and logout', async () => {
  const config = loadServerConfig()
  assert.ok(
    config.db,
    'Configure DB_HOST, DB_USER, DB_PASSWORD and DB_NAME before running this test',
  )
  const pool = createMysqlPool(config.db),
    repo = new MysqlServerRepository(pool)
  const app = createApp(repo, config)
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  const base = `http://127.0.0.1:${server.address().port}/api/v1`
  const suffix = randomUUID().slice(0, 12),
    username = `qa_${suffix}`
  let userId
  const request = (path, body, cookie) =>
    fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(cookie ? { Cookie: cookie } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
  try {
    const registered = await request('/auth/register', {
      username,
      email: `${username}@example.invalid`,
      password: 'Test-only-password-123!',
    })
    const body = await registered.json()
    assert.equal(body.ok, true, JSON.stringify(body))
    userId = body.data.user.id
    const cookie = registered.headers.get('set-cookie').split(';')[0]
    assert.equal(
      (await (await request('/auth/me', null, cookie)).json()).data.user.id,
      userId,
    )
    const reconnected = new MysqlServerRepository(pool)
    assert.equal((await reconnected.findUserById(userId)).username, username)
    const world = await repo.createWorld({
      userId,
      worldName: 'QA',
      worldSeed: 'mysql-live',
      worldRegion: 'bac_bo',
      worldWidth: 32,
      worldHeight: 32,
      generationVersion: 1,
    })
    const gen = generateWorld('mysql-live', {
      catalogs,
      scenario: startingScenario,
      config: { ...worldGenerationConfig, width: 32, height: 32 },
    })
    assert.ok(gen.ok)
    const snapshot = createSaveSnapshot(
      createVillageState(
        gen.world,
        catalogs,
        startingScenario,
        villagerDataBundle,
      ),
      {
        worldId: world.id,
        worldName: 'QA',
        saveRevision: 1,
        saveType: 'autosave',
      },
    )
    const input = {
      worldId: world.id,
      expectedRevision: 0,
      saveType: 'autosave',
      snapshot,
      idempotencyKey: 'first',
    }
    const results = await Promise.all([
      repo.createSave(input),
      reconnected.createSave({ ...input, idempotencyKey: 'race' }),
    ])
    assert.equal(results.filter((r) => r.ok).length, 1)
    assert.equal(
      results.filter((r) => !r.ok && r.code === 'SAVE_CONFLICT').length,
      1,
    )
    const winnerKey = results[0].ok ? 'first' : 'race'
    assert.equal(
      (await repo.createSave({ ...input, idempotencyKey: winnerKey }))
        .deduplicated,
      true,
    )
    assert.deepEqual(
      (await reconnected.getLatestSave(world.id)).snapshot,
      snapshot,
    )
    assert.equal((await repo.listWorlds(userId)).length, 1)
    assert.equal(
      (await repo.getUserSettings(userId)).gameplay.autosaveEnabled,
      true,
    )
    const updated = await repo.updateUserProfile(userId, {
      displayName: 'QA Updated',
    })
    assert.equal(updated.displayName, 'QA Updated')
    await request('/auth/logout', {}, cookie)
    assert.equal((await request('/auth/me', null, cookie)).status, 401)
    const login = await request('/auth/login', {
      identifier: username,
      password: 'Test-only-password-123!',
    })
    assert.equal((await login.json()).ok, true)
  } finally {
    await new Promise((resolve) => server.close(resolve))
    // Remove only the randomly named fixture created by this test; preserve all existing data.
    if (userId)
      await pool.execute('DELETE FROM users WHERE id=? AND username=?', [
        userId,
        username,
      ])
    await pool.end()
  }
})
