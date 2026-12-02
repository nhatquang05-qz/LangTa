import crypto from 'node:crypto'
import type { Express, NextFunction, Request, Response } from 'express'
import type {
  CooperativeRecord,
  FriendGiftRecord,
  FriendRequestRecord,
  GameNotification,
  LeaderboardEntry,
  MarketplaceListing,
  OnlineDailyContract,
  OnlineEventRecord,
  OnlineInventory,
  OnlineTransactionRecord,
  OnlineWallet,
  ProfileVisibility,
  PublicPlayerProfile,
  PublicVillageSnapshot,
} from '@langta/shared'
import type { ServerRepository, StoredUser } from '../repositories/store.ts'

export interface AuthedReq extends Request {
  authUser?: StoredUser
}

const ALLOWED_MARKET_RESOURCES = new Set([
  'rice',
  'vegetables',
  'fish',
  'egg',
  'wood',
  'bamboo',
  'stone',
  'brick',
  'roof_tile',
  'pottery',
  'basketry',
  'fish_sauce',
  'rice_wine',
])

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return ''
  return raw.replace(/[<>]/g, '').trim().slice(0, maxLen)
}

function utcDayKey(): string {
  return new Date().toISOString().slice(0, 10)
}

export class OnlineStateStore {
  profiles = new Map<
    string,
    {
      bio: string
      selectedTitle: string
      visibility: ProfileVisibility
      allowFriendRequests: boolean
      allowVillageVisits: boolean
    }
  >()
  friendRequests = new Map<string, FriendRequestRecord>()
  friendships = new Map<
    string,
    { userA: string; userB: string; since: string }
  >()
  blocks = new Set<string>() // `${blocker}:${blocked}`
  publicVillages = new Map<string, PublicVillageSnapshot>() // ownerUserId -> snapshot
  villageLikes = new Set<string>() // `${userId}:${villageId}`

  wallets = new Map<string, OnlineWallet>()
  inventories = new Map<string, OnlineInventory>()
  claimedContracts = new Set<string>() // `${userId}:${contractId}:${utcDay}`
  listings = new Map<string, MarketplaceListing>()
  transactions: OnlineTransactionRecord[] = []
  usedIdempotencyKeys = new Set<string>()
  gifts: FriendGiftRecord[] = []
  dailyGiftCounts = new Map<string, number>() // `${userId}:${utcDay}`

  cooperatives = new Map<string, CooperativeRecord>()
  userCoopMap = new Map<string, string>()

  eventClaims = new Set<string>() // `${userId}:${eventId}`
  tradeScores = new Map<string, number>()
  eventScores = new Map<string, number>()
  notifications = new Map<string, GameNotification[]>()
  feedbacks: Array<{
    id: string
    userId: string | null
    category: string
    description: string
    gameVersion: string
    createdAt: string
  }> = []

  ensureWallet(userId: string): OnlineWallet {
    let w = this.wallets.get(userId)
    if (!w) {
      w = { userId, onlineCoins: 100, updatedAt: new Date().toISOString() }
      this.wallets.set(userId, w)
    }
    return w
  }

  ensureInventory(userId: string): OnlineInventory {
    let inv = this.inventories.get(userId)
    if (!inv) {
      inv = { userId, items: {}, escrow: {} }
      this.inventories.set(userId, inv)
    }
    return inv
  }

  ensureProfile(userId: string) {
    let p = this.profiles.get(userId)
    if (!p) {
      p = {
        bio: '',
        selectedTitle: 'Trưởng xóm',
        visibility: 'public',
        allowFriendRequests: true,
        allowVillageVisits: true,
      }
      this.profiles.set(userId, p)
    }
    return p
  }

  isBlocked(a: string, b: string): boolean {
    return this.blocks.has(`${a}:${b}`) || this.blocks.has(`${b}:${a}`)
  }

  areFriends(a: string, b: string): boolean {
    const [u1, u2] = a < b ? [a, b] : [b, a]
    return this.friendships.has(`${u1}:${u2}`)
  }

  pushNotification(
    userId: string,
    category: string,
    title: string,
    message: string,
  ) {
    const list = this.notifications.get(userId) ?? []
    list.unshift({
      id: crypto.randomUUID(),
      scope: 'online',
      category,
      title,
      message,
      read: false,
      createdAt: new Date().toISOString(),
    })
    // Retention cap: keep latest 50 notifications per user
    this.notifications.set(userId, list.slice(0, 50))
  }
}

export function registerOnlineRoutes(
  app: Express,
  repo: ServerRepository,
  requireAuth: (req: AuthedReq, res: Response, next: NextFunction) => void,
  store = new OnlineStateStore(),
) {
  const DAILY_CONTRACTS: ReadonlyArray<
    Omit<OnlineDailyContract, 'claimedToday'>
  > = [
    {
      id: 'daily_harvest_supply',
      title: 'Hợp đồng cung ứng gạo hằng ngày',
      description:
        'Nhận phần thưởng tài nguyên online do máy chủ cấp phát mỗi ngày (UTC).',
      rewardCoins: 60,
      rewardItems: { rice: 10, bamboo: 8 },
    },
    {
      id: 'daily_craft_guild',
      title: 'Hợp đồng làng nghề truyền thống',
      description:
        'Nhận gói vật phẩm làng nghề online để giao thương hoặc đóng góp hợp tác xã.',
      rewardCoins: 40,
      rewardItems: { brick: 6, pottery: 4 },
    },
  ]

  const ACTIVE_EVENTS: OnlineEventRecord[] = [
    {
      id: 'evt_craft_week_beta',
      name: 'Tuần lễ Làng Nghề Beta',
      description:
        'Sự kiện cộng đồng máy chủ (UTC): giao thương và đóng góp hợp tác xã để nhận thưởng online.',
      startsAtUtc: '2026-01-01T00:00:00.000Z',
      endsAtUtc: '2027-12-31T23:59:59.000Z',
      objectiveTarget: 1,
      rewardCoins: 150,
      status: 'ACTIVE',
    },
  ]

  // === 10.1 SOCIAL & FRIENDS ===
  app.get(
    '/api/v1/social/profile/:username',
    requireAuth,
    async (req: AuthedReq, res) => {
      const target = await repo.findUserByIdentifier(
        String(req.params.username),
      )
      if (!target || store.isBlocked(req.authUser!.id, target.id)) {
        res.status(404).json({
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Không tìm thấy người chơi.' },
        })
        return
      }
      const meta = store.ensureProfile(target.id)
      const isSelf = target.id === req.authUser!.id
      if (
        !isSelf &&
        (meta.visibility === 'private' ||
          (meta.visibility === 'friends' &&
            !store.areFriends(req.authUser!.id, target.id)))
      ) {
        res.status(403).json({
          ok: false,
          error: {
            code: 'PROFILE_PRIVATE',
            message: 'Hồ sơ này đang ở chế độ riêng tư.',
          },
        })
        return
      }
      const pub: PublicPlayerProfile = {
        userId: target.id,
        username: target.username,
        displayName: target.displayName,
        avatarKey: 'default',
        bio: meta.bio,
        selectedTitle: meta.selectedTitle,
        visibility: meta.visibility,
        allowFriendRequests: meta.allowFriendRequests,
        allowVillageVisits: meta.allowVillageVisits,
        createdAt: target.createdAt,
      }
      res.json({ ok: true, data: pub })
    },
  )

  app.patch('/api/v1/social/profile', requireAuth, (req: AuthedReq, res) => {
    const p = store.ensureProfile(req.authUser!.id)
    if (typeof req.body?.bio === 'string')
      p.bio = sanitizeText(req.body.bio, 280)
    if (typeof req.body?.selectedTitle === 'string') {
      p.selectedTitle =
        sanitizeText(req.body.selectedTitle, 64) || p.selectedTitle
    }
    if (
      req.body?.visibility === 'public' ||
      req.body?.visibility === 'friends' ||
      req.body?.visibility === 'private'
    ) {
      p.visibility = req.body.visibility
    }
    if (typeof req.body?.allowFriendRequests === 'boolean') {
      p.allowFriendRequests = req.body.allowFriendRequests
    }
    if (typeof req.body?.allowVillageVisits === 'boolean') {
      p.allowVillageVisits = req.body.allowVillageVisits
    }
    res.json({ ok: true, data: p })
  })

  app.post(
    '/api/v1/social/friends/request',
    requireAuth,
    async (req: AuthedReq, res) => {
      const targetUsername = sanitizeText(req.body?.username, 32)
      const target = await repo.findUserByIdentifier(targetUsername)
      if (!target) {
        res.status(404).json({
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Không tìm thấy người chơi.' },
        })
        return
      }
      if (target.id === req.authUser!.id) {
        res.status(400).json({
          ok: false,
          error: {
            code: 'SELF_FRIEND',
            message: 'Không thể tự kết bạn với chính mình.',
          },
        })
        return
      }
      if (store.isBlocked(req.authUser!.id, target.id)) {
        res.status(403).json({
          ok: false,
          error: { code: 'BLOCKED', message: 'Không thể gửi lời mời kết bạn.' },
        })
        return
      }
      if (store.areFriends(req.authUser!.id, target.id)) {
        res.status(409).json({
          ok: false,
          error: { code: 'ALREADY_FRIENDS', message: 'Hai bạn đã là bạn bè.' },
        })
        return
      }
      const dup = Array.from(store.friendRequests.values()).find(
        (r) =>
          r.status === 'PENDING' &&
          ((r.fromUserId === req.authUser!.id && r.toUserId === target.id) ||
            (r.fromUserId === target.id && r.toUserId === req.authUser!.id)),
      )
      if (dup) {
        res.status(409).json({
          ok: false,
          error: {
            code: 'DUPLICATE_REQUEST',
            message: 'Đã có lời mời kết bạn đang chờ.',
          },
        })
        return
      }
      const record: FriendRequestRecord = {
        id: crypto.randomUUID(),
        fromUserId: req.authUser!.id,
        fromUsername: req.authUser!.username,
        toUserId: target.id,
        toUsername: target.username,
        status: 'PENDING',
        createdAt: new Date().toISOString(),
      }
      store.friendRequests.set(record.id, record)
      store.pushNotification(
        target.id,
        'social',
        'Lời mời kết bạn',
        `${req.authUser!.displayName} muốn kết bạn với bạn.`,
      )
      res.status(201).json({ ok: true, data: record })
    },
  )

  app.post(
    '/api/v1/social/friends/requests/:reqId/:action',
    requireAuth,
    (req: AuthedReq, res) => {
      const fr = store.friendRequests.get(String(req.params.reqId))
      const action = String(req.params.action)
      if (!fr || fr.status !== 'PENDING') {
        res.status(404).json({
          ok: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Không tìm thấy lời mời hợp lệ.',
          },
        })
        return
      }
      const me = req.authUser!.id
      if (action === 'accept' || action === 'reject') {
        if (fr.toUserId !== me) {
          res.status(403).json({
            ok: false,
            error: {
              code: 'FORBIDDEN',
              message: 'Bạn không có quyền xử lý lời mời này.',
            },
          })
          return
        }
        fr.status = action === 'accept' ? 'ACCEPTED' : 'REJECTED'
        if (action === 'accept') {
          const [u1, u2] =
            fr.fromUserId < fr.toUserId
              ? [fr.fromUserId, fr.toUserId]
              : [fr.toUserId, fr.fromUserId]
          store.friendships.set(`${u1}:${u2}`, {
            userA: u1,
            userB: u2,
            since: new Date().toISOString(),
          })
          store.pushNotification(
            fr.fromUserId,
            'social',
            'Kết bạn thành công',
            `${req.authUser!.displayName} đã chấp nhận lời mời kết bạn.`,
          )
        }
        res.json({ ok: true, data: fr })
        return
      }
      if (action === 'cancel') {
        if (fr.fromUserId !== me) {
          res.status(403).json({
            ok: false,
            error: {
              code: 'FORBIDDEN',
              message: 'Chỉ người gửi mới có thể hủy.',
            },
          })
          return
        }
        fr.status = 'CANCELLED'
        res.json({ ok: true, data: fr })
        return
      }
      res.status(400).json({
        ok: false,
        error: { code: 'INVALID_ACTION', message: 'Hành động không hợp lệ.' },
      })
    },
  )

  app.get(
    '/api/v1/social/friends',
    requireAuth,
    async (req: AuthedReq, res) => {
      const me = req.authUser!.id
      const friends = []
      for (const f of store.friendships.values()) {
        const otherId =
          f.userA === me ? f.userB : f.userB === me ? f.userA : null
        if (!otherId) continue
        const u = await repo.findUserById(otherId)
        if (u) {
          friends.push({
            userId: u.id,
            username: u.username,
            displayName: u.displayName,
            avatarKey: 'default',
            since: f.since,
          })
        }
      }
      const incoming = Array.from(store.friendRequests.values()).filter(
        (r) => r.toUserId === me && r.status === 'PENDING',
      )
      const outgoing = Array.from(store.friendRequests.values()).filter(
        (r) => r.fromUserId === me && r.status === 'PENDING',
      )
      res.json({ ok: true, data: { friends, incoming, outgoing } })
    },
  )

  app.post(
    '/api/v1/social/block/:targetUserId',
    requireAuth,
    (req: AuthedReq, res) => {
      const me = req.authUser!.id
      const targetId = String(req.params.targetUserId)
      if (me === targetId) {
        res.status(400).json({
          ok: false,
          error: { code: 'INVALID_TARGET', message: 'Không thể tự chặn.' },
        })
        return
      }
      store.blocks.add(`${me}:${targetId}`)
      const [u1, u2] = me < targetId ? [me, targetId] : [targetId, me]
      store.friendships.delete(`${u1}:${u2}`)
      res.json({ ok: true, data: { blocked: true } })
    },
  )

  // Sanitized Read-Only Public Village Snapshot
  app.post(
    '/api/v1/social/villages/publish',
    requireAuth,
    (req: AuthedReq, res) => {
      const me = req.authUser!
      const {
        villageName,
        regionId,
        worldWidth,
        worldHeight,
        seed,
        reportedVillageLevel,
        reportedPopulation,
        buildings,
      } = req.body ?? {}
      if (!Array.isArray(buildings) || buildings.length > 500) {
        res.status(400).json({
          ok: false,
          error: {
            code: 'INVALID_PUBLIC_SNAPSHOT',
            message: 'Danh sách công trình không hợp lệ.',
          },
        })
        return
      }
      const prev = store.publicVillages.get(me.id)
      const pub: PublicVillageSnapshot = {
        id: prev?.id ?? crypto.randomUUID(),
        ownerUserId: me.id,
        ownerUsername: me.username,
        ownerDisplayName: me.displayName,
        villageName: sanitizeText(villageName, 80) || 'Làng Quê Việt',
        regionId:
          regionId === 'trung_bo' || regionId === 'nam_bo'
            ? regionId
            : 'bac_bo',
        schemaVersion: 1,
        worldWidth: Math.min(128, Math.max(16, Number(worldWidth) || 32)),
        worldHeight: Math.min(128, Math.max(16, Number(worldHeight) || 32)),
        seed: sanitizeText(seed, 64) || 'song-hong',
        reportedVillageLevel: Math.max(
          1,
          Math.min(50, Number(reportedVillageLevel) || 1),
        ),
        reportedPopulation: Math.max(
          0,
          Math.min(500, Number(reportedPopulation) || 5),
        ),
        buildings: buildings
          .slice(0, 500)
          .map((b: Record<string, unknown>) => ({
            definitionId: sanitizeText(b.definitionId, 48),
            x: Math.floor(Number(b.x) || 0),
            y: Math.floor(Number(b.y) || 0),
            rotation: Math.floor(Number(b.rotation) || 0),
            level: Math.max(1, Math.floor(Number(b.level) || 1)),
          })),
        likesCount: prev?.likesCount ?? 0,
        publishedAt: new Date().toISOString(),
      }
      store.publicVillages.set(me.id, pub)
      res.status(201).json({ ok: true, data: pub })
    },
  )

  app.get('/api/v1/social/villages', requireAuth, (req: AuthedReq, res) => {
    const me = req.authUser!.id
    const list = Array.from(store.publicVillages.values()).filter(
      (v) => !store.isBlocked(me, v.ownerUserId),
    )
    res.json({ ok: true, data: list })
  })

  app.post(
    '/api/v1/social/villages/:id/like',
    requireAuth,
    (req: AuthedReq, res) => {
      const id = String(req.params.id)
      const target = Array.from(store.publicVillages.values()).find(
        (v) => v.id === id,
      )
      if (!target) {
        res.status(404).json({
          ok: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Không tìm thấy làng công khai.',
          },
        })
        return
      }
      const key = `${req.authUser!.id}:${id}`
      if (!store.villageLikes.has(key)) {
        store.villageLikes.add(key)
        target.likesCount += 1
      }
      res.json({ ok: true, data: { likesCount: target.likesCount } })
    },
  )

  // === 10.2 SERVER-AUTHORITATIVE ONLINE ECONOMY & MARKETPLACE ===
  app.get('/api/v1/online/wallet', requireAuth, (req: AuthedReq, res) => {
    const me = req.authUser!.id
    const day = utcDayKey()
    const wallet = store.ensureWallet(me)
    const inventory = store.ensureInventory(me)
    const contracts: OnlineDailyContract[] = DAILY_CONTRACTS.map((c) => ({
      ...c,
      claimedToday: store.claimedContracts.has(`${me}:${c.id}:${day}`),
    }))
    res.json({ ok: true, data: { wallet, inventory, contracts } })
  })

  app.post(
    '/api/v1/online/contracts/:contractId/claim',
    requireAuth,
    (req: AuthedReq, res) => {
      const me = req.authUser!.id
      const cId = String(req.params.contractId)
      const contract = DAILY_CONTRACTS.find((c) => c.id === cId)
      if (!contract) {
        res.status(404).json({
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Không tìm thấy hợp đồng.' },
        })
        return
      }
      const key = `${me}:${cId}:${utcDayKey()}`
      if (store.claimedContracts.has(key)) {
        res.status(409).json({
          ok: false,
          error: {
            code: 'ALREADY_CLAIMED',
            message: 'Bạn đã nhận hợp đồng này hôm nay.',
          },
        })
        return
      }
      store.claimedContracts.add(key)
      const w = store.ensureWallet(me)
      const inv = store.ensureInventory(me)
      w.onlineCoins += contract.rewardCoins
      w.updatedAt = new Date().toISOString()
      for (const [resId, qty] of Object.entries(contract.rewardItems)) {
        inv.items[resId] = (inv.items[resId] ?? 0) + qty
      }
      store.transactions.push({
        id: crypto.randomUUID(),
        kind: 'contract_reward',
        userId: me,
        coinDelta: contract.rewardCoins,
        createdAt: new Date().toISOString(),
      })
      res.json({ ok: true, data: { wallet: w, inventory: inv } })
    },
  )

  app.get('/api/v1/market/listings', requireAuth, (req: AuthedReq, res) => {
    const resourceId =
      typeof req.query.resourceId === 'string' ? req.query.resourceId : ''
    const page = Math.max(1, Number(req.query.page ?? 1) || 1)
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20) || 20))
    let list = Array.from(store.listings.values()).filter(
      (l) => l.status === 'ACTIVE' || l.status === 'PARTIALLY_SOLD',
    )
    if (resourceId) list = list.filter((l) => l.resourceId === resourceId)
    list.sort((a, b) => a.unitPrice - b.unitPrice)
    const total = list.length
    const items = list.slice((page - 1) * limit, page * limit)
    res.json({ ok: true, data: { items, total, page, limit } })
  })

  app.post('/api/v1/market/listings', requireAuth, (req: AuthedReq, res) => {
    const me = req.authUser!
    const resourceId = String(req.body?.resourceId ?? '')
    const quantity = Number(req.body?.quantity)
    const unitPrice = Number(req.body?.unitPrice)
    if (
      !ALLOWED_MARKET_RESOURCES.has(resourceId) ||
      !Number.isSafeInteger(quantity) ||
      quantity <= 0 ||
      quantity > 1000 ||
      !Number.isSafeInteger(unitPrice) ||
      unitPrice <= 0 ||
      unitPrice > 100_000
    ) {
      res.status(400).json({
        ok: false,
        error: {
          code: 'INVALID_LISTING',
          message: 'Thông tin đăng bán không hợp lệ.',
        },
      })
      return
    }
    const inv = store.ensureInventory(me.id)
    const avail = inv.items[resourceId] ?? 0
    if (avail < quantity) {
      res.status(400).json({
        ok: false,
        error: {
          code: 'INSUFFICIENT_INVENTORY',
          message: 'Kho online không đủ hàng để đăng bán.',
        },
      })
      return
    }
    // Atomic escrow move
    inv.items[resourceId] = avail - quantity
    inv.escrow[resourceId] = (inv.escrow[resourceId] ?? 0) + quantity
    const now = new Date()
    const listing: MarketplaceListing = {
      id: crypto.randomUUID(),
      sellerUserId: me.id,
      sellerUsername: me.username,
      resourceId,
      quantity,
      remainingQuantity: quantity,
      unitPrice,
      status: 'ACTIVE',
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 72 * 3600_000).toISOString(),
    }
    store.listings.set(listing.id, listing)
    res.status(201).json({ ok: true, data: listing })
  })

  app.post(
    '/api/v1/market/listings/:id/buy',
    requireAuth,
    (req: AuthedReq, res) => {
      const buyer = req.authUser!
      const listing = store.listings.get(String(req.params.id))
      const quantity = Number(req.body?.quantity)
      const idemKey =
        typeof req.headers['idempotency-key'] === 'string'
          ? `buy:${buyer.id}:${req.headers['idempotency-key']}`
          : null
      if (idemKey && store.usedIdempotencyKeys.has(idemKey)) {
        res
          .status(200)
          .json({ ok: true, data: { deduplicated: true, listing } })
        return
      }
      if (!listing) {
        res.status(404).json({
          ok: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Không tìm thấy tin đăng.',
          },
        })
        return
      }
      if (listing.status !== 'ACTIVE' && listing.status !== 'PARTIALLY_SOLD') {
        res.status(409).json({
          ok: false,
          error: {
            code: 'LISTING_UNAVAILABLE',
            message: 'Tin đăng đã bán hết hoặc đã đóng.',
          },
        })
        return
      }
      if (listing.sellerUserId === buyer.id) {
        res.status(400).json({
          ok: false,
          error: {
            code: 'SELF_PURCHASE',
            message: 'Không thể tự mua hàng của chính mình.',
          },
        })
        return
      }
      if (
        !Number.isSafeInteger(quantity) ||
        quantity <= 0 ||
        quantity > listing.remainingQuantity
      ) {
        res.status(409).json({
          ok: false,
          error: {
            code: 'INSUFFICIENT_LISTING_STOCK',
            message: 'Số lượng hàng còn lại không đủ.',
          },
        })
        return
      }
      // Server computes authoritative total price (never trusts client price!)
      const totalCost = listing.unitPrice * quantity
      const buyerWallet = store.ensureWallet(buyer.id)
      if (buyerWallet.onlineCoins < totalCost) {
        res.status(400).json({
          ok: false,
          error: {
            code: 'INSUFFICIENT_FUNDS',
            message: 'Ví online không đủ xu.',
          },
        })
        return
      }
      const sellerWallet = store.ensureWallet(listing.sellerUserId)
      const sellerInv = store.ensureInventory(listing.sellerUserId)
      const buyerInv = store.ensureInventory(buyer.id)

      // Atomic settlement
      buyerWallet.onlineCoins -= totalCost
      sellerWallet.onlineCoins += totalCost
      sellerInv.escrow[listing.resourceId] = Math.max(
        0,
        (sellerInv.escrow[listing.resourceId] ?? 0) - quantity,
      )
      buyerInv.items[listing.resourceId] =
        (buyerInv.items[listing.resourceId] ?? 0) + quantity
      listing.remainingQuantity -= quantity
      listing.status =
        listing.remainingQuantity === 0 ? 'SOLD_OUT' : 'PARTIALLY_SOLD'

      if (idemKey) store.usedIdempotencyKeys.add(idemKey)
      store.tradeScores.set(
        buyer.id,
        (store.tradeScores.get(buyer.id) ?? 0) + totalCost,
      )
      store.tradeScores.set(
        listing.sellerUserId,
        (store.tradeScores.get(listing.sellerUserId) ?? 0) + totalCost,
      )
      store.pushNotification(
        listing.sellerUserId,
        'market',
        'Đã bán hàng trên chợ',
        `${buyer.username} đã mua ${quantity} ${listing.resourceId} (+${totalCost} xu online).`,
      )
      res.json({
        ok: true,
        data: { listing, totalCost, buyerWallet, buyerInventory: buyerInv },
      })
    },
  )

  app.post(
    '/api/v1/market/listings/:id/cancel',
    requireAuth,
    (req: AuthedReq, res) => {
      const me = req.authUser!
      const listing = store.listings.get(String(req.params.id))
      if (!listing || listing.sellerUserId !== me.id) {
        res.status(404).json({
          ok: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Không tìm thấy tin đăng của bạn.',
          },
        })
        return
      }
      if (listing.status !== 'ACTIVE' && listing.status !== 'PARTIALLY_SOLD') {
        res.status(409).json({
          ok: false,
          error: {
            code: 'ALREADY_CLOSED',
            message: 'Tin đăng đã kết thúc hoặc đã hủy.',
          },
        })
        return
      }
      const refundQty = listing.remainingQuantity
      const inv = store.ensureInventory(me.id)
      inv.escrow[listing.resourceId] = Math.max(
        0,
        (inv.escrow[listing.resourceId] ?? 0) - refundQty,
      )
      inv.items[listing.resourceId] =
        (inv.items[listing.resourceId] ?? 0) + refundQty
      listing.remainingQuantity = 0
      listing.status = 'CANCELLED'
      res.json({ ok: true, data: { listing, refundedQuantity: refundQty } })
    },
  )

  app.post('/api/v1/online/gifts', requireAuth, async (req: AuthedReq, res) => {
    const me = req.authUser!
    const targetUsername = sanitizeText(req.body?.username, 32)
    const resourceId = String(req.body?.resourceId ?? '')
    const quantity = Number(req.body?.quantity)
    const target = await repo.findUserByIdentifier(targetUsername)
    if (
      !target ||
      !store.areFriends(me.id, target.id) ||
      store.isBlocked(me.id, target.id)
    ) {
      res.status(403).json({
        ok: false,
        error: {
          code: 'NOT_FRIENDS',
          message: 'Chỉ có thể gửi quà cho bạn bè.',
        },
      })
      return
    }
    if (
      !ALLOWED_MARKET_RESOURCES.has(resourceId) ||
      !Number.isSafeInteger(quantity) ||
      quantity <= 0 ||
      quantity > 10
    ) {
      res.status(400).json({
        ok: false,
        error: { code: 'INVALID_GIFT', message: 'Số lượng quà tối đa là 10.' },
      })
      return
    }
    const dayKey = `${me.id}:${utcDayKey()}`
    const sentToday = store.dailyGiftCounts.get(dayKey) ?? 0
    if (sentToday >= 5) {
      res.status(429).json({
        ok: false,
        error: {
          code: 'GIFT_LIMIT_REACHED',
          message: 'Đã đạt giới hạn 5 lần tặng quà mỗi ngày.',
        },
      })
      return
    }
    const senderInv = store.ensureInventory(me.id)
    if ((senderInv.items[resourceId] ?? 0) < quantity) {
      res.status(400).json({
        ok: false,
        error: {
          code: 'INSUFFICIENT_INVENTORY',
          message: 'Kho online không đủ vật phẩm.',
        },
      })
      return
    }
    const receiverInv = store.ensureInventory(target.id)
    senderInv.items[resourceId] -= quantity
    receiverInv.items[resourceId] =
      (receiverInv.items[resourceId] ?? 0) + quantity
    store.dailyGiftCounts.set(dayKey, sentToday + 1)
    const gift: FriendGiftRecord = {
      id: crypto.randomUUID(),
      fromUserId: me.id,
      toUserId: target.id,
      resourceId,
      quantity,
      message: sanitizeText(req.body?.message, 120),
      createdAt: new Date().toISOString(),
    }
    store.gifts.push(gift)
    store.pushNotification(
      target.id,
      'gift',
      'Nhận quà từ bạn bè',
      `${me.displayName} đã tặng bạn ${quantity} ${resourceId}.`,
    )
    res.status(201).json({ ok: true, data: gift })
  })

  // === 10.3 COOPERATIVE SYSTEM ===
  app.get('/api/v1/coops', requireAuth, (_req, res) => {
    res.json({ ok: true, data: Array.from(store.cooperatives.values()) })
  })

  app.post('/api/v1/coops', requireAuth, (req: AuthedReq, res) => {
    const me = req.authUser!
    if (store.userCoopMap.has(me.id)) {
      res.status(409).json({
        ok: false,
        error: {
          code: 'ALREADY_IN_COOP',
          message: 'Bạn đã tham gia một hợp tác xã.',
        },
      })
      return
    }
    const name = sanitizeText(req.body?.name, 80)
    if (name.length < 3) {
      res.status(400).json({
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Tên hợp tác xã phải từ 3 ký tự.',
        },
      })
      return
    }
    const coopId = crypto.randomUUID()
    const now = new Date().toISOString()
    const coop: CooperativeRecord = {
      id: coopId,
      name,
      description: sanitizeText(req.body?.description, 240),
      emblem: 'bamboo',
      leaderUserId: me.id,
      level: 1,
      memberCapacity: 20,
      publicVisibility: true,
      members: [
        {
          userId: me.id,
          username: me.username,
          role: 'LEADER',
          contributionPoints: 0,
          joinedAt: now,
        },
      ],
      projects: [
        {
          id: crypto.randomUUID(),
          cooperativeId: coopId,
          title: 'Đóng góp 20 Gạo cho Quỹ Làng',
          resourceId: 'rice',
          targetQuantity: 20,
          currentQuantity: 0,
          rewardCoins: 120,
          completed: false,
          claimedByUserIds: [],
        },
      ],
      createdAt: now,
    }
    store.cooperatives.set(coopId, coop)
    store.userCoopMap.set(me.id, coopId)
    res.status(201).json({ ok: true, data: coop })
  })

  app.post('/api/v1/coops/:id/join', requireAuth, (req: AuthedReq, res) => {
    const me = req.authUser!
    const coop = store.cooperatives.get(String(req.params.id))
    if (!coop) {
      res.status(404).json({
        ok: false,
        error: { code: 'NOT_FOUND', message: 'Không tìm thấy hợp tác xã.' },
      })
      return
    }
    if (store.userCoopMap.has(me.id)) {
      res.status(409).json({
        ok: false,
        error: {
          code: 'ALREADY_IN_COOP',
          message: 'Bạn đã ở trong một hợp tác xã.',
        },
      })
      return
    }
    if (coop.members.length >= coop.memberCapacity) {
      res.status(409).json({
        ok: false,
        error: { code: 'COOP_FULL', message: 'Hợp tác xã đã đầy.' },
      })
      return
    }
    coop.members.push({
      userId: me.id,
      username: me.username,
      role: 'MEMBER',
      contributionPoints: 0,
      joinedAt: new Date().toISOString(),
    })
    store.userCoopMap.set(me.id, coop.id)
    res.json({ ok: true, data: coop })
  })

  app.post(
    '/api/v1/coops/:id/projects/:projId/contribute',
    requireAuth,
    (req: AuthedReq, res) => {
      const me = req.authUser!
      const coop = store.cooperatives.get(String(req.params.id))
      const member = coop?.members.find((m) => m.userId === me.id)
      const proj = coop?.projects.find(
        (p) => p.id === String(req.params.projId),
      )
      if (!coop || !member || !proj) {
        res.status(404).json({
          ok: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Không tìm thấy dự án hợp tác xã.',
          },
        })
        return
      }
      const quantity = Number(req.body?.quantity)
      if (!Number.isSafeInteger(quantity) || quantity <= 0) {
        res.status(400).json({
          ok: false,
          error: {
            code: 'INVALID_QUANTITY',
            message: 'Số lượng đóng góp không hợp lệ.',
          },
        })
        return
      }
      const inv = store.ensureInventory(me.id)
      if ((inv.items[proj.resourceId] ?? 0) < quantity) {
        res.status(400).json({
          ok: false,
          error: {
            code: 'INSUFFICIENT_INVENTORY',
            message: 'Kho online không đủ hàng.',
          },
        })
        return
      }
      inv.items[proj.resourceId] -= quantity
      proj.currentQuantity += quantity
      member.contributionPoints += quantity * 5
      if (proj.currentQuantity >= proj.targetQuantity) proj.completed = true
      res.json({
        ok: true,
        data: { project: proj, contributionPoints: member.contributionPoints },
      })
    },
  )

  app.post(
    '/api/v1/coops/:id/projects/:projId/claim',
    requireAuth,
    (req: AuthedReq, res) => {
      const me = req.authUser!
      const coop = store.cooperatives.get(String(req.params.id))
      const member = coop?.members.find((m) => m.userId === me.id)
      const proj = coop?.projects.find(
        (p) => p.id === String(req.params.projId),
      )
      if (!coop || !member || !proj || !proj.completed) {
        res.status(400).json({
          ok: false,
          error: {
            code: 'PROJECT_NOT_READY',
            message: 'Dự án chưa hoàn thành.',
          },
        })
        return
      }
      if (member.contributionPoints <= 0) {
        res.status(403).json({
          ok: false,
          error: {
            code: 'NO_CONTRIBUTION',
            message: 'Cần có đóng góp trước khi nhận thưởng.',
          },
        })
        return
      }
      if (proj.claimedByUserIds.includes(me.id)) {
        res.status(409).json({
          ok: false,
          error: {
            code: 'ALREADY_CLAIMED',
            message: 'Bạn đã nhận thưởng dự án này.',
          },
        })
        return
      }
      proj.claimedByUserIds.push(me.id)
      const w = store.ensureWallet(me.id)
      w.onlineCoins += proj.rewardCoins
      res.json({ ok: true, data: { wallet: w } })
    },
  )

  // === 10.4 EVENTS, VERIFIED LEADERBOARDS & NOTIFICATIONS ===
  app.get('/api/v1/events', requireAuth, (req: AuthedReq, res) => {
    const me = req.authUser!.id
    res.json({
      ok: true,
      data: ACTIVE_EVENTS.map((e) => ({
        ...e,
        claimed: store.eventClaims.has(`${me}:${e.id}`),
      })),
    })
  })

  app.post('/api/v1/events/:id/claim', requireAuth, (req: AuthedReq, res) => {
    const me = req.authUser!.id
    const evt = ACTIVE_EVENTS.find((e) => e.id === String(req.params.id))
    if (!evt || evt.status !== 'ACTIVE') {
      res.status(404).json({
        ok: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Sự kiện không tồn tại hoặc đã kết thúc.',
        },
      })
      return
    }
    const key = `${me}:${evt.id}`
    if (store.eventClaims.has(key)) {
      res.status(409).json({
        ok: false,
        error: { code: 'ALREADY_CLAIMED', message: 'Đã nhận thưởng sự kiện.' },
      })
      return
    }
    store.eventClaims.add(key)
    const w = store.ensureWallet(me)
    w.onlineCoins += evt.rewardCoins
    store.eventScores.set(me, (store.eventScores.get(me) ?? 0) + 100)
    res.json({ ok: true, data: { wallet: w } })
  })

  app.get('/api/v1/leaderboards', requireAuth, async (req: AuthedReq, res) => {
    const category =
      req.query.category === 'coop_contribution' ||
      req.query.category === 'event_participation'
        ? req.query.category
        : 'online_trade'

    const scoreMap = new Map<string, number>()
    if (category === 'online_trade') {
      for (const [uid, s] of store.tradeScores) scoreMap.set(uid, s)
    } else if (category === 'event_participation') {
      for (const [uid, s] of store.eventScores) scoreMap.set(uid, s)
    } else {
      for (const coop of store.cooperatives.values()) {
        for (const m of coop.members) {
          scoreMap.set(
            m.userId,
            (scoreMap.get(m.userId) ?? 0) + m.contributionPoints,
          )
        }
      }
    }

    const sorted = Array.from(scoreMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 25)
    const entries: LeaderboardEntry[] = []
    for (let i = 0; i < sorted.length; i++) {
      const [uid, score] = sorted[i]
      const u = await repo.findUserById(uid)
      if (!u) continue
      entries.push({
        rank: i + 1,
        userId: uid,
        username: u.username,
        displayName: u.displayName,
        score,
        category,
      })
    }
    res.json({ ok: true, data: entries })
  })

  app.get('/api/v1/notifications', requireAuth, (req: AuthedReq, res) => {
    res.json({
      ok: true,
      data: store.notifications.get(req.authUser!.id) ?? [],
    })
  })

  app.post(
    '/api/v1/notifications/read-all',
    requireAuth,
    (req: AuthedReq, res) => {
      const list = store.notifications.get(req.authUser!.id) ?? []
      for (const n of list) n.read = true
      res.json({ ok: true, data: { readCount: list.length } })
    },
  )

  // === 11.8.8 BETA FEEDBACK ===
  app.post('/api/v1/feedback', (req: AuthedReq, res) => {
    const desc = sanitizeText(req.body?.description, 1000)
    if (desc.length < 5) {
      res.status(400).json({
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Nội dung góp ý phải từ 5 ký tự.',
        },
      })
      return
    }
    const entry = {
      id: crypto.randomUUID(),
      userId: req.authUser?.id ?? null,
      category: sanitizeText(req.body?.category, 24) || 'bug',
      description: desc,
      gameVersion: sanitizeText(req.body?.gameVersion, 32) || 'v0.1.0-beta.1',
      createdAt: new Date().toISOString(),
    }
    store.feedbacks.push(entry)
    res.status(201).json({ ok: true, data: { id: entry.id } })
  })
}
