import test from 'node:test'
import assert from 'node:assert/strict'
import {
  catalogs,
  startingScenario,
  villagerDataBundle,
  worldGenerationConfig,
} from '@langta/game-data'
import {
  createSaveSnapshot,
  createVillageState,
  generateWorld,
} from '@langta/simulation'
import { createApp } from '../../apps/server/src/app.ts'
import { loadServerConfig } from '../../apps/server/src/config/env.ts'
import { InMemoryServerRepository } from '../../apps/server/src/repositories/store.ts'

async function startTestServer() {
  const repo = new InMemoryServerRepository()
  const config = loadServerConfig({
    NODE_ENV: 'test',
    PORT: '4001',
    CLIENT_ORIGIN: 'http://localhost:5173',
    SESSION_SECRET: 'test-session-secret-with-at-least-32-characters',
  })
  const app = createApp(repo, config)
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  const addr = server.address()
  const baseUrl = `http://127.0.0.1:${addr.port}`
  return { server, baseUrl }
}

function makeSnapshot(worldId = 'w_1') {
  const gen = generateWorld('cloud-seed', {
    catalogs,
    scenario: startingScenario,
    config: { ...worldGenerationConfig, width: 32, height: 32 },
  })
  const village = createVillageState(
    gen.world,
    catalogs,
    startingScenario,
    villagerDataBundle,
  )
  return createSaveSnapshot(village, {
    worldId,
    worldName: 'Làng Đám Mây',
    saveRevision: 0,
    saveType: 'manual',
  })
}

test('Scenario E, F, K (Phase 8.1 & 8.2): Auth, Cookie sessions, Cloud Save, Optimistic Concurrency Conflict, Idempotency & Cross-User Security', async () => {
  const { server, baseUrl } = await startTestServer()
  try {
    // 1. Health check
    const health = await fetch(`${baseUrl}/health`).then((r) => r.json())
    assert.equal(health.ok, true)

    // 2. Register User A
    const regA = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'user_a',
        email: 'a@langta.vn',
        password: 'password123',
      }),
    })
    assert.equal(regA.status, 201)
    const cookieA = regA.headers.get('set-cookie')?.split(';')[0] ?? ''
    assert.ok(cookieA.startsWith('langta_session='))
    const regABody = await regA.json()
    assert.equal(regABody.ok, true)
    assert.equal(regABody.data.user.passwordHash, undefined)

    // Duplicate registration rejected (409)
    const dupReg = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'user_a',
        email: 'a@langta.vn',
        password: 'password123',
      }),
    })
    assert.equal(dupReg.status, 409)

    // Invalid login returns generic 401
    const badLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'user_a', password: 'wrongpassword' }),
    })
    assert.equal(badLogin.status, 401)

    // 3. Create Cloud World as User A
    const worldRes = await fetch(`${baseUrl}/api/v1/worlds`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        worldName: 'Làng Bắc Bộ',
        worldSeed: 'cloud-seed',
        worldRegion: 'bac_bo',
        worldWidth: 32,
        worldHeight: 32,
      }),
    })
    assert.equal(worldRes.status, 201)
    const worldId = (await worldRes.json()).data.id

    // 4. Save snapshot rev 0 -> 1 with Idempotency-Key
    const snap = makeSnapshot(worldId)
    const save1 = await fetch(`${baseUrl}/api/v1/worlds/${worldId}/saves`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieA,
        'Idempotency-Key': 'idem-key-1',
      },
      body: JSON.stringify({
        snapshot: snap,
        expectedRevision: 0,
        saveType: 'manual',
      }),
    })
    assert.equal(save1.status, 201)
    const save1Body = await save1.json()
    assert.equal(save1Body.data.save.saveRevision, 1)

    // Retry with same Idempotency-Key deduplicates cleanly (no duplicate revision)
    const retrySave = await fetch(`${baseUrl}/api/v1/worlds/${worldId}/saves`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieA,
        'Idempotency-Key': 'idem-key-1',
      },
      body: JSON.stringify({
        snapshot: snap,
        expectedRevision: 0,
        saveType: 'manual',
      }),
    })
    assert.equal(retrySave.status, 200)
    const retryBody = await retrySave.json()
    assert.equal(retryBody.data.deduplicated, true)
    assert.equal(retryBody.data.save.saveRevision, 1)

    // Scenario F: Stale expectedRevision=0 with new Idempotency-Key triggers 409 SAVE_CONFLICT
    const conflictRes = await fetch(
      `${baseUrl}/api/v1/worlds/${worldId}/saves`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieA,
          'Idempotency-Key': 'idem-key-conflict',
        },
        body: JSON.stringify({
          snapshot: snap,
          expectedRevision: 0,
          saveType: 'manual',
        }),
      },
    )
    assert.equal(conflictRes.status, 409)
    const conflictBody = await conflictRes.json()
    assert.equal(conflictBody.error.code, 'SAVE_CONFLICT')
    assert.equal(conflictBody.error.details.latestRevision, 1)

    // Scenario K: Tampered snapshot rejected (400 INVALID_SNAPSHOT)
    const badSnap = structuredClone(snap)
    badSnap.state.resources.wood = -50
    const badSaveRes = await fetch(
      `${baseUrl}/api/v1/worlds/${worldId}/saves`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({
          snapshot: badSnap,
          expectedRevision: 1,
          saveType: 'manual',
        }),
      },
    )
    assert.equal(badSaveRes.status, 400)

    // Scenario K: Register User B & verify cross-user isolation (404 on User A's world & saves)
    const regB = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'user_b',
        email: 'b@langta.vn',
        password: 'password123',
      }),
    })
    const cookieB = regB.headers.get('set-cookie')?.split(';')[0] ?? ''
    const crossRead = await fetch(`${baseUrl}/api/v1/worlds/${worldId}`, {
      headers: { Cookie: cookieB },
    })
    assert.equal(crossRead.status, 404)
    const crossSave = await fetch(
      `${baseUrl}/api/v1/worlds/${worldId}/saves/latest`,
      { headers: { Cookie: cookieB } },
    )
    assert.equal(crossSave.status, 404)

    // Logout revokes session -> subsequent /auth/me fails with 401
    const logoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookieA },
    })
    assert.equal(logoutRes.status, 200)
    const afterLogout = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Cookie: cookieA },
    })
    assert.equal(afterLogout.status, 401)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
