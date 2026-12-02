import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express'
import type { AuthUser, RegionId, SaveType } from '@langta/shared'
import { validateSaveSnapshot } from '@langta/simulation'
import type { ServerConfig } from './config/env.ts'
import { registerOnlineRoutes } from './modules/online.ts'
import type { ServerRepository, StoredUser } from './repositories/store.ts'
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  parseCookieHeader,
  validateEmail,
  validatePassword,
  validateUsername,
  verifyPassword,
} from './utils/security.ts'

const SESSION_COOKIE = 'langta_session'

function toPublicUser(u: StoredUser): AuthUser {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    displayName: u.displayName,
    preferredLanguage: u.preferredLanguage,
    createdAt: u.createdAt,
  }
}

interface AuthedRequest extends Request {
  authUser?: StoredUser
  sessionTokenHash?: string
}

export function createApp(repo: ServerRepository, config: ServerConfig) {
  const app = express()

  // Security headers & strict configured CORS (never wildcard with credentials)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')

    const origin = req.headers.origin
    if (origin && origin === config.clientOrigin) {
      res.setHeader('Access-Control-Allow-Origin', config.clientOrigin)
      res.setHeader('Access-Control-Allow-Credentials', 'true')
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Idempotency-Key',
      )
      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET, POST, PATCH, DELETE, OPTIONS',
      )
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end()
      return
    }
    next()
  })

  app.use(express.json({ limit: config.maxSnapshotBytes }))

  // Simple sliding-window rate limiter for auth endpoints
  const authHits = new Map<string, number[]>()
  const authRateLimit = (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip ?? 'local'
    const now = Date.now()
    const windowMs = 60_000
    const maxReq = config.nodeEnv === 'test' ? 200 : 20
    const recent = (authHits.get(ip) ?? []).filter((t) => now - t < windowMs)
    if (recent.length >= maxReq) {
      res.status(429).json({
        ok: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Quá nhiều yêu cầu xác thực. Vui lòng thử lại sau.',
        },
      })
      return
    }
    recent.push(now)
    authHits.set(ip, recent)
    next()
  }

  const requireAuth = async (
    req: AuthedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const cookies = parseCookieHeader(req.headers.cookie)
      const token = cookies[SESSION_COOKIE]
      if (!token) {
        res.status(401).json({
          ok: false,
          error: { code: 'UNAUTHORIZED', message: 'Chưa đăng nhập.' },
        })
        return
      }
      const tokenHash = hashSessionToken(token, config.sessionSecret)
      const session = await repo.findActiveSession(
        tokenHash,
        new Date().toISOString(),
      )
      if (!session) {
        res.status(401).json({
          ok: false,
          error: {
            code: 'SESSION_EXPIRED',
            message: 'Phiên đăng nhập đã hết hạn hoặc bị thu hồi.',
          },
        })
        return
      }
      const user = await repo.findUserById(session.userId)
      if (!user) {
        res.status(401).json({
          ok: false,
          error: { code: 'UNAUTHORIZED', message: 'Tài khoản không tồn tại.' },
        })
        return
      }
      req.authUser = user
      req.sessionTokenHash = tokenHash
      next()
    } catch (err) {
      next(err)
    }
  }

  const setSessionCookie = (res: Response, token: string) => {
    const maxAgeSec = config.sessionExpirationHours * 3600
    const parts = [
      `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
      'HttpOnly',
      'Path=/',
      'SameSite=Lax',
      `Max-Age=${maxAgeSec}`,
    ]
    if (config.nodeEnv === 'production') parts.push('Secure')
    res.setHeader('Set-Cookie', parts.join('; '))
  }

  const clearSessionCookie = (res: Response) => {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`,
    )
  }

  // === HEALTH ===
  app.get('/health', (_req, res) => {
    res.json({
      ok: true,
      data: {
        status: 'ok',
        service: 'langta-server',
        env: config.nodeEnv,
      },
    })
  })

  // === AUTH ===
  app.post('/api/v1/auth/register', authRateLimit, async (req, res, next) => {
    try {
      const { username, email, password, displayName } = req.body ?? {}
      const uErr = validateUsername(username)
      const eErr = validateEmail(email)
      const pErr = validatePassword(password)
      if (uErr || eErr || pErr) {
        res.status(400).json({
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: uErr ?? eErr ?? pErr ?? 'Dữ liệu không hợp lệ.',
          },
        })
        return
      }
      const passwordHash = hashPassword(password)
      const created = await repo.createUser({
        username,
        email,
        passwordHash,
        displayName: typeof displayName === 'string' ? displayName : username,
      })
      if (!created.ok) {
        res.status(409).json({
          ok: false,
          error: {
            code: 'DUPLICATE_ACCOUNT',
            message: 'Tên đăng nhập hoặc email đã tồn tại.',
          },
        })
        return
      }
      const token = generateSessionToken()
      const tokenHash = hashSessionToken(token, config.sessionSecret)
      const expiresAt = new Date(
        Date.now() + config.sessionExpirationHours * 3600_000,
      ).toISOString()
      await repo.createSession({
        userId: created.user.id,
        tokenHash,
        expiresAt,
      })
      setSessionCookie(res, token)
      res
        .status(201)
        .json({ ok: true, data: { user: toPublicUser(created.user) } })
    } catch (err) {
      next(err)
    }
  })

  app.post('/api/v1/auth/login', authRateLimit, async (req, res, next) => {
    try {
      const { identifier, password } = req.body ?? {}
      if (typeof identifier !== 'string' || typeof password !== 'string') {
        res.status(400).json({
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Vui lòng nhập tài khoản và mật khẩu.',
          },
        })
        return
      }
      const user = await repo.findUserByIdentifier(identifier)
      // Generic error to prevent account enumeration
      if (!user || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({
          ok: false,
          error: {
            code: 'INVALID_CREDENTIALS',
            message: 'Tài khoản hoặc mật khẩu không đúng.',
          },
        })
        return
      }
      const token = generateSessionToken()
      const tokenHash = hashSessionToken(token, config.sessionSecret)
      const expiresAt = new Date(
        Date.now() + config.sessionExpirationHours * 3600_000,
      ).toISOString()
      await repo.createSession({ userId: user.id, tokenHash, expiresAt })
      setSessionCookie(res, token)
      res.json({ ok: true, data: { user: toPublicUser(user) } })
    } catch (err) {
      next(err)
    }
  })

  app.post(
    '/api/v1/auth/logout',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        if (req.sessionTokenHash) {
          await repo.revokeSession(
            req.sessionTokenHash,
            new Date().toISOString(),
          )
        }
        clearSessionCookie(res)
        res.json({ ok: true, data: { loggedOut: true } })
      } catch (err) {
        next(err)
      }
    },
  )

  app.get('/api/v1/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ ok: true, data: { user: toPublicUser(req.authUser!) } })
  })

  app.post(
    '/api/v1/auth/change-password',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        const { currentPassword, newPassword } = req.body ?? {}
        if (
          typeof currentPassword !== 'string' ||
          !verifyPassword(currentPassword, req.authUser!.passwordHash)
        ) {
          res.status(401).json({
            ok: false,
            error: {
              code: 'INVALID_CREDENTIALS',
              message: 'Mật khẩu hiện tại không đúng.',
            },
          })
          return
        }
        const pErr = validatePassword(newPassword)
        if (pErr) {
          res.status(400).json({
            ok: false,
            error: { code: 'VALIDATION_ERROR', message: pErr },
          })
          return
        }
        await repo.updateUserPassword(
          req.authUser!.id,
          hashPassword(newPassword),
        )
        res.json({ ok: true, data: { updated: true } })
      } catch (err) {
        next(err)
      }
    },
  )

  // === PROFILE & SETTINGS ===
  app.get('/api/v1/profile', requireAuth, (req: AuthedRequest, res) => {
    res.json({ ok: true, data: toPublicUser(req.authUser!) })
  })

  app.patch(
    '/api/v1/profile',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        const updated = await repo.updateUserProfile(req.authUser!.id, {
          displayName:
            typeof req.body?.displayName === 'string'
              ? req.body.displayName
              : undefined,
          preferredLanguage:
            typeof req.body?.preferredLanguage === 'string'
              ? req.body.preferredLanguage
              : undefined,
        })
        res.json({ ok: true, data: updated })
      } catch (err) {
        next(err)
      }
    },
  )

  app.get(
    '/api/v1/settings',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        res.json({
          ok: true,
          data: await repo.getUserSettings(req.authUser!.id),
        })
      } catch (err) {
        next(err)
      }
    },
  )

  app.patch(
    '/api/v1/settings',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        const updated = await repo.updateUserSettings(
          req.authUser!.id,
          req.body ?? {},
        )
        res.json({ ok: true, data: updated })
      } catch (err) {
        next(err)
      }
    },
  )

  // === WORLDS (Ownership enforced via req.authUser.id) ===
  app.get(
    '/api/v1/worlds',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        res.json({ ok: true, data: await repo.listWorlds(req.authUser!.id) })
      } catch (err) {
        next(err)
      }
    },
  )

  app.post(
    '/api/v1/worlds',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        const { worldName, worldSeed, worldRegion, worldWidth, worldHeight } =
          req.body ?? {}
        if (
          typeof worldName !== 'string' ||
          worldName.trim().length < 1 ||
          typeof worldSeed !== 'string' ||
          worldSeed.trim().length < 1
        ) {
          res.status(400).json({
            ok: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Tên làng và seed không được để trống.',
            },
          })
          return
        }
        const region: RegionId =
          worldRegion === 'trung_bo' || worldRegion === 'nam_bo'
            ? worldRegion
            : 'bac_bo'
        const width = Number(worldWidth ?? 48)
        const height = Number(worldHeight ?? 48)
        const world = await repo.createWorld({
          userId: req.authUser!.id,
          worldName,
          worldSeed,
          worldRegion: region,
          worldWidth: Number.isInteger(width) ? width : 48,
          worldHeight: Number.isInteger(height) ? height : 48,
          generationVersion: 1,
        })
        res.status(201).json({ ok: true, data: world })
      } catch (err) {
        next(err)
      }
    },
  )

  app.get(
    '/api/v1/worlds/:worldId',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        const world = await repo.getWorld(String(req.params.worldId))
        if (!world || world.userId !== req.authUser!.id) {
          res.status(404).json({
            ok: false,
            error: { code: 'NOT_FOUND', message: 'Không tìm thấy thế giới.' },
          })
          return
        }
        res.json({ ok: true, data: world })
      } catch (err) {
        next(err)
      }
    },
  )

  app.patch(
    '/api/v1/worlds/:worldId',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        const world = await repo.getWorld(String(req.params.worldId))
        if (!world || world.userId !== req.authUser!.id) {
          res.status(404).json({
            ok: false,
            error: { code: 'NOT_FOUND', message: 'Không tìm thấy thế giới.' },
          })
          return
        }
        const updated = await repo.updateWorld(world.id, {
          worldName:
            typeof req.body?.worldName === 'string'
              ? req.body.worldName
              : undefined,
        })
        res.json({ ok: true, data: updated })
      } catch (err) {
        next(err)
      }
    },
  )

  app.delete(
    '/api/v1/worlds/:worldId',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        const world = await repo.getWorld(String(req.params.worldId))
        if (!world || world.userId !== req.authUser!.id) {
          res.status(404).json({
            ok: false,
            error: { code: 'NOT_FOUND', message: 'Không tìm thấy thế giới.' },
          })
          return
        }
        await repo.deleteWorld(world.id)
        res.json({ ok: true, data: { deleted: true } })
      } catch (err) {
        next(err)
      }
    },
  )

  // === SAVES (Ownership + Validation + Optimistic Concurrency + Idempotency) ===
  app.get(
    '/api/v1/worlds/:worldId/saves',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        const world = await repo.getWorld(String(req.params.worldId))
        if (!world || world.userId !== req.authUser!.id) {
          res.status(404).json({
            ok: false,
            error: { code: 'NOT_FOUND', message: 'Không tìm thấy thế giới.' },
          })
          return
        }
        res.json({ ok: true, data: await repo.listSaves(world.id) })
      } catch (err) {
        next(err)
      }
    },
  )

  app.post(
    '/api/v1/worlds/:worldId/saves',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        const world = await repo.getWorld(String(req.params.worldId))
        if (!world || world.userId !== req.authUser!.id) {
          res.status(404).json({
            ok: false,
            error: { code: 'NOT_FOUND', message: 'Không tìm thấy thế giới.' },
          })
          return
        }
        const { snapshot, expectedRevision, saveType } = req.body ?? {}
        if (!Number.isInteger(expectedRevision) || expectedRevision < 0) {
          res.status(400).json({
            ok: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Thiếu expectedRevision hợp lệ.',
            },
          })
          return
        }
        const val = validateSaveSnapshot(snapshot, true)
        if (!val.ok) {
          res.status(400).json({
            ok: false,
            error: {
              code: 'INVALID_SNAPSHOT',
              message: 'Snapshot không hợp lệ.',
              details: val.errors,
            },
          })
          return
        }
        const idemKey =
          typeof req.headers['idempotency-key'] === 'string'
            ? req.headers['idempotency-key'].slice(0, 128)
            : null
        const sType: SaveType =
          saveType === 'autosave' ||
          saveType === 'recovery' ||
          saveType === 'import'
            ? saveType
            : 'manual'
        const result = await repo.createSave({
          worldId: world.id,
          expectedRevision,
          saveType: sType,
          snapshot,
          idempotencyKey: idemKey,
        })
        if (!result.ok) {
          res.status(409).json({
            ok: false,
            error: {
              code: 'SAVE_CONFLICT',
              message:
                'Phiên bản bản lưu trên máy chủ mới hơn bản hiện tại. Vui lòng chọn giữ bản local, bản cloud hoặc tạo bản sao.',
              details: { latestRevision: result.latestRevision },
            },
          })
          return
        }
        res.status(result.deduplicated ? 200 : 201).json({
          ok: true,
          data: { save: result.save, deduplicated: result.deduplicated },
        })
      } catch (err) {
        next(err)
      }
    },
  )

  app.get(
    '/api/v1/worlds/:worldId/saves/latest',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        const world = await repo.getWorld(String(req.params.worldId))
        if (!world || world.userId !== req.authUser!.id) {
          res.status(404).json({
            ok: false,
            error: { code: 'NOT_FOUND', message: 'Không tìm thấy thế giới.' },
          })
          return
        }
        const latest = await repo.getLatestSave(world.id)
        if (!latest) {
          res.status(404).json({
            ok: false,
            error: { code: 'NO_SAVES', message: 'Chưa có bản lưu nào.' },
          })
          return
        }
        res.json({ ok: true, data: latest })
      } catch (err) {
        next(err)
      }
    },
  )

  app.get(
    '/api/v1/worlds/:worldId/saves/:saveId',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        const world = await repo.getWorld(String(req.params.worldId))
        if (!world || world.userId !== req.authUser!.id) {
          res.status(404).json({
            ok: false,
            error: { code: 'NOT_FOUND', message: 'Không tìm thấy thế giới.' },
          })
          return
        }
        const found = await repo.getSaveById(
          world.id,
          String(req.params.saveId),
        )
        if (!found) {
          res.status(404).json({
            ok: false,
            error: { code: 'NOT_FOUND', message: 'Không tìm thấy bản lưu.' },
          })
          return
        }
        res.json({ ok: true, data: found })
      } catch (err) {
        next(err)
      }
    },
  )

  // Mount Phase 10 Online, Social, Marketplace, Cooperative, Events & Beta Feedback routes
  registerOnlineRoutes(app, repo, requireAuth)

  // Centralized error handler (payload too large, malformed JSON, internal error without leaking stack in prod)
  app.use(
    (
      err: unknown,
      _req: Request,
      res: Response,
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      _next: NextFunction,
    ) => {
      const e = err as { type?: string; status?: number; message?: string }
      if (e?.type === 'entity.too.large') {
        res.status(413).json({
          ok: false,
          error: {
            code: 'PAYLOAD_TOO_LARGE',
            message: 'Dung lượng bản lưu vượt quá giới hạn cho phép.',
          },
        })
        return
      }
      if (e?.type === 'entity.parse.failed') {
        res.status(400).json({
          ok: false,
          error: {
            code: 'INVALID_JSON',
            message: 'Dữ liệu JSON không hợp lệ.',
          },
        })
        return
      }
      res.status(e?.status && e.status >= 400 ? e.status : 500).json({
        ok: false,
        error: {
          code: 'INTERNAL_ERROR',
          message:
            config.nodeEnv === 'production'
              ? 'Lỗi hệ thống nội bộ.'
              : (e?.message ?? 'Internal server error'),
        },
      })
    },
  )

  return app
}
