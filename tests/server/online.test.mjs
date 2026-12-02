import test from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../../apps/server/src/app.ts'
import { loadServerConfig } from '../../apps/server/src/config/env.ts'
import { InMemoryServerRepository } from '../../apps/server/src/repositories/store.ts'

async function startServer() {
  const repo = new InMemoryServerRepository()
  const config = loadServerConfig({
    NODE_ENV: 'test',
    PORT: '4002',
    CLIENT_ORIGIN: 'http://localhost:5173',
    SESSION_SECRET: 'test-online-secret-key-at-least-32-characters-long',
  })
  const app = createApp(repo, config)
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  const addr = server.address()
  return { server, baseUrl: `http://127.0.0.1:${addr.port}` }
}

async function registerUser(baseUrl, username) {
  const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username,
      email: `${username}@langta.vn`,
      password: 'password123',
      displayName: `Làng ${username}`,
    }),
  })
  assert.equal(res.status, 201)
  const cookie = res.headers.get('set-cookie')?.split(';')[0] ?? ''
  const body = await res.json()
  return { cookie, user: body.data.user }
}

test('Phase 10 Scenarios L, M, N, O, P: Friends, Public Village Visit, Atomic Concurrent Marketplace, Cooperative, Events, Leaderboards & Feedback', async () => {
  const { server, baseUrl } = await startServer()
  try {
    const a = await registerUser(baseUrl, 'alice')
    const b = await registerUser(baseUrl, 'bob')
    const c = await registerUser(baseUrl, 'charlie')

    // === L: Friends & Public Village Visit ===
    const fr = await fetch(`${baseUrl}/api/v1/social/friends/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: a.cookie },
      body: JSON.stringify({ username: 'bob' }),
    })
    assert.equal(fr.status, 201)
    const frId = (await fr.json()).data.id

    // Self-friend rejected
    const selfFr = await fetch(`${baseUrl}/api/v1/social/friends/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: a.cookie },
      body: JSON.stringify({ username: 'alice' }),
    })
    assert.equal(selfFr.status, 400)

    // Bob accepts
    const acc = await fetch(
      `${baseUrl}/api/v1/social/friends/requests/${frId}/accept`,
      { method: 'POST', headers: { Cookie: b.cookie } },
    )
    assert.equal(acc.status, 200)

    // Alice publishes sanitized read-only village snapshot
    const pubRes = await fetch(`${baseUrl}/api/v1/social/villages/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: a.cookie },
      body: JSON.stringify({
        villageName: 'Làng Bắc Bộ Alice',
        regionId: 'bac_bo',
        worldWidth: 32,
        worldHeight: 32,
        seed: 'alice-seed',
        reportedVillageLevel: 4,
        reportedPopulation: 8,
        buildings: [
          { definitionId: 'straw_house', x: 5, y: 5, rotation: 0, level: 1 },
        ],
      }),
    })
    assert.equal(pubRes.status, 201)
    const pubId = (await pubRes.json()).data.id

    // Bob likes twice -> deduped to 1 like
    await fetch(`${baseUrl}/api/v1/social/villages/${pubId}/like`, {
      method: 'POST',
      headers: { Cookie: b.cookie },
    })
    const like2 = await fetch(
      `${baseUrl}/api/v1/social/villages/${pubId}/like`,
      {
        method: 'POST',
        headers: { Cookie: b.cookie },
      },
    ).then((r) => r.json())
    assert.equal(like2.data.likesCount, 1)

    // === M & N: Daily Contract + Concurrent Marketplace Buy + Cancel Refund ===
    const claimA = await fetch(
      `${baseUrl}/api/v1/online/contracts/daily_harvest_supply/claim`,
      { method: 'POST', headers: { Cookie: a.cookie } },
    )
    assert.equal(claimA.status, 200)
    // Duplicate claim rejected 409
    const claimADup = await fetch(
      `${baseUrl}/api/v1/online/contracts/daily_harvest_supply/claim`,
      { method: 'POST', headers: { Cookie: a.cookie } },
    )
    assert.equal(claimADup.status, 409)

    // Alice lists 5 rice at 10 online coins each
    const list1 = await fetch(`${baseUrl}/api/v1/market/listings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: a.cookie },
      body: JSON.stringify({ resourceId: 'rice', quantity: 5, unitPrice: 10 }),
    })
    assert.equal(list1.status, 201)
    const listingId = (await list1.json()).data.id

    // Bob and Charlie simultaneously attempt to buy all 5 rice!
    const [buyB, buyC] = await Promise.all([
      fetch(`${baseUrl}/api/v1/market/listings/${listingId}/buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: b.cookie },
        body: JSON.stringify({ quantity: 5 }),
      }),
      fetch(`${baseUrl}/api/v1/market/listings/${listingId}/buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: c.cookie },
        body: JSON.stringify({ quantity: 5 }),
      }),
    ])
    const statuses = [buyB.status, buyC.status].sort((x, y) => x - y)
    assert.deepEqual(
      statuses,
      [200, 409],
      'Exactly one concurrent buyer must succeed and one must fail',
    )

    // Alice lists 4 bamboo and cancels -> refunded 4 bamboo to online inventory
    const list2 = await fetch(`${baseUrl}/api/v1/market/listings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: a.cookie },
      body: JSON.stringify({ resourceId: 'bamboo', quantity: 4, unitPrice: 5 }),
    })
    const list2Id = (await list2.json()).data.id
    const cancelRes = await fetch(
      `${baseUrl}/api/v1/market/listings/${list2Id}/cancel`,
      { method: 'POST', headers: { Cookie: a.cookie } },
    )
    assert.equal(cancelRes.status, 200)
    assert.equal((await cancelRes.json()).data.refundedQuantity, 4)

    // === O & P: Cooperative Project, Event Reward, Verified Leaderboard & Beta Feedback ===
    const coopRes = await fetch(`${baseUrl}/api/v1/coops`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: a.cookie },
      body: JSON.stringify({
        name: 'HTX Làng Tre Việt',
        description: 'Đoàn kết phát triển',
      }),
    })
    assert.equal(coopRes.status, 201)
    const coop = (await coopRes.json()).data
    const projId = coop.projects[0].id

    // Alice contributes 5 remaining rice
    const contrib = await fetch(
      `${baseUrl}/api/v1/coops/${coop.id}/projects/${projId}/contribute`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: a.cookie },
        body: JSON.stringify({ quantity: 5 }),
      },
    )
    assert.equal(contrib.status, 200)

    // Event claim once-only
    const evt1 = await fetch(
      `${baseUrl}/api/v1/events/evt_craft_week_beta/claim`,
      { method: 'POST', headers: { Cookie: a.cookie } },
    )
    assert.equal(evt1.status, 200)
    const evt2 = await fetch(
      `${baseUrl}/api/v1/events/evt_craft_week_beta/claim`,
      { method: 'POST', headers: { Cookie: a.cookie } },
    )
    assert.equal(evt2.status, 409)

    // Verified Leaderboard
    const lb = await fetch(
      `${baseUrl}/api/v1/leaderboards?category=online_trade`,
      { headers: { Cookie: a.cookie } },
    ).then((r) => r.json())
    assert.equal(lb.ok, true)
    assert.ok(lb.data.length >= 2)

    // Beta feedback
    const fb = await fetch(`${baseUrl}/api/v1/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: 'suggestion',
        description: 'Trò chơi chạy mượt, rất thích phong cách làng quê!',
        gameVersion: 'v0.1.0-beta.1',
      }),
    })
    assert.equal(fb.status, 201)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
