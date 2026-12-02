import crypto from 'node:crypto'
import type {
  AuthUser,
  CloudSaveRecord,
  CloudWorldRecord,
  RegionId,
  SaveSnapshot,
  SaveType,
  UserSettingsDto,
} from '@langta/shared'

export interface StoredUser extends AuthUser {
  passwordHash: string
}

export interface StoredSession {
  id: string
  userId: string
  tokenHash: string
  expiresAt: string
  revokedAt: string | null
  createdAt: string
  lastUsedAt: string
}

export interface StoredSaveWithSnapshot extends CloudSaveRecord {
  snapshot: SaveSnapshot
  idempotencyKey: string | null
}

export const DEFAULT_USER_SETTINGS: UserSettingsDto = {
  graphics: { reducedWeatherEffects: false, showGrid: false },
  audio: { muted: false, volume: 0.7 },
  gameplay: { autosaveEnabled: true, defaultSpeed: 1 },
  accessibility: { highContrast: false },
}

export interface ServerRepository {
  createUser(input: {
    username: string
    email: string
    passwordHash: string
    displayName: string
  }): Promise<
    { ok: true; user: StoredUser } | { ok: false; code: 'DUPLICATE_USER' }
  >
  findUserByIdentifier(identifier: string): Promise<StoredUser | null>
  findUserById(userId: string): Promise<StoredUser | null>
  updateUserPassword(userId: string, passwordHash: string): Promise<void>
  updateUserProfile(
    userId: string,
    patch: { displayName?: string; preferredLanguage?: string },
  ): Promise<AuthUser | null>
  getUserSettings(userId: string): Promise<UserSettingsDto>
  updateUserSettings(
    userId: string,
    patch: Partial<UserSettingsDto>,
  ): Promise<UserSettingsDto>

  createSession(input: {
    userId: string
    tokenHash: string
    expiresAt: string
  }): Promise<StoredSession>
  findActiveSession(
    tokenHash: string,
    nowIso: string,
  ): Promise<StoredSession | null>
  revokeSession(tokenHash: string, nowIso: string): Promise<void>

  listWorlds(userId: string): Promise<CloudWorldRecord[]>
  createWorld(input: {
    userId: string
    worldName: string
    worldSeed: string
    worldRegion: RegionId
    worldWidth: number
    worldHeight: number
    generationVersion: number
  }): Promise<CloudWorldRecord>
  getWorld(worldId: string): Promise<CloudWorldRecord | null>
  updateWorld(
    worldId: string,
    patch: { worldName?: string; worldStatus?: 'active' | 'archived' },
  ): Promise<CloudWorldRecord | null>
  deleteWorld(worldId: string): Promise<boolean>

  listSaves(worldId: string): Promise<CloudSaveRecord[]>
  getSaveById(
    worldId: string,
    saveId: string,
  ): Promise<StoredSaveWithSnapshot | null>
  getLatestSave(worldId: string): Promise<StoredSaveWithSnapshot | null>
  createSave(input: {
    worldId: string
    expectedRevision: number
    saveType: SaveType
    snapshot: SaveSnapshot
    idempotencyKey: string | null
  }): Promise<
    | { ok: true; save: CloudSaveRecord; deduplicated: boolean }
    | {
        ok: false
        code: 'WORLD_NOT_FOUND' | 'SAVE_CONFLICT'
        latestRevision?: number
      }
  >
}

export class InMemoryServerRepository implements ServerRepository {
  private users = new Map<string, StoredUser>()
  private settings = new Map<string, UserSettingsDto>()
  private sessions = new Map<string, StoredSession>()
  private worlds = new Map<string, CloudWorldRecord>()
  private saves = new Map<string, StoredSaveWithSnapshot[]>()

  async createUser(input: {
    username: string
    email: string
    passwordHash: string
    displayName: string
  }): Promise<
    { ok: true; user: StoredUser } | { ok: false; code: 'DUPLICATE_USER' }
  > {
    const uname = input.username.trim().toLowerCase()
    const mail = input.email.trim().toLowerCase()
    for (const u of this.users.values()) {
      if (
        u.username.toLowerCase() === uname ||
        u.email.toLowerCase() === mail
      ) {
        return { ok: false, code: 'DUPLICATE_USER' }
      }
    }
    const now = new Date().toISOString()
    const user: StoredUser = {
      id: crypto.randomUUID(),
      username: input.username.trim(),
      email: mail,
      displayName: input.displayName.trim() || input.username.trim(),
      preferredLanguage: 'vi',
      createdAt: now,
      passwordHash: input.passwordHash,
    }
    this.users.set(user.id, user)
    this.settings.set(user.id, structuredClone(DEFAULT_USER_SETTINGS))
    return { ok: true, user }
  }

  async findUserByIdentifier(identifier: string): Promise<StoredUser | null> {
    const key = identifier.trim().toLowerCase()
    for (const u of this.users.values()) {
      if (u.username.toLowerCase() === key || u.email.toLowerCase() === key) {
        return u
      }
    }
    return null
  }

  async findUserById(userId: string): Promise<StoredUser | null> {
    return this.users.get(userId) ?? null
  }

  async updateUserPassword(
    userId: string,
    passwordHash: string,
  ): Promise<void> {
    const u = this.users.get(userId)
    if (u) this.users.set(userId, { ...u, passwordHash })
  }

  async updateUserProfile(
    userId: string,
    patch: { displayName?: string; preferredLanguage?: string },
  ): Promise<AuthUser | null> {
    const u = this.users.get(userId)
    if (!u) return null
    const updated: StoredUser = {
      ...u,
      displayName: patch.displayName?.trim() || u.displayName,
      preferredLanguage: patch.preferredLanguage || u.preferredLanguage,
    }
    this.users.set(userId, updated)
    return {
      id: updated.id,
      username: updated.username,
      email: updated.email,
      displayName: updated.displayName,
      preferredLanguage: updated.preferredLanguage,
      createdAt: updated.createdAt,
    }
  }

  async getUserSettings(userId: string): Promise<UserSettingsDto> {
    return this.settings.get(userId) ?? structuredClone(DEFAULT_USER_SETTINGS)
  }

  async updateUserSettings(
    userId: string,
    patch: Partial<UserSettingsDto>,
  ): Promise<UserSettingsDto> {
    const cur = await this.getUserSettings(userId)
    const next: UserSettingsDto = {
      graphics: { ...cur.graphics, ...patch.graphics },
      audio: { ...cur.audio, ...patch.audio },
      gameplay: { ...cur.gameplay, ...patch.gameplay },
      accessibility: { ...cur.accessibility, ...patch.accessibility },
    }
    this.settings.set(userId, next)
    return next
  }

  async createSession(input: {
    userId: string
    tokenHash: string
    expiresAt: string
  }): Promise<StoredSession> {
    const now = new Date().toISOString()
    const sess: StoredSession = {
      id: crypto.randomUUID(),
      userId: input.userId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      revokedAt: null,
      createdAt: now,
      lastUsedAt: now,
    }
    this.sessions.set(input.tokenHash, sess)
    return sess
  }

  async findActiveSession(
    tokenHash: string,
    nowIso: string,
  ): Promise<StoredSession | null> {
    const s = this.sessions.get(tokenHash)
    if (!s || s.revokedAt) return null
    if (s.expiresAt <= nowIso) return null
    s.lastUsedAt = nowIso
    return s
  }

  async revokeSession(tokenHash: string, nowIso: string): Promise<void> {
    const s = this.sessions.get(tokenHash)
    if (s) s.revokedAt = nowIso
  }

  async listWorlds(userId: string): Promise<CloudWorldRecord[]> {
    return Array.from(this.worlds.values())
      .filter((w) => w.userId === userId)
      .sort((a, b) => b.lastPlayedAt.localeCompare(a.lastPlayedAt))
  }

  async createWorld(input: {
    userId: string
    worldName: string
    worldSeed: string
    worldRegion: RegionId
    worldWidth: number
    worldHeight: number
    generationVersion: number
  }): Promise<CloudWorldRecord> {
    const now = new Date().toISOString()
    const world: CloudWorldRecord = {
      id: crypto.randomUUID(),
      userId: input.userId,
      worldName: input.worldName.trim(),
      worldSeed: input.worldSeed.trim(),
      worldRegion: input.worldRegion,
      worldWidth: input.worldWidth,
      worldHeight: input.worldHeight,
      worldStatus: 'active',
      generationVersion: input.generationVersion,
      latestSaveRevision: 0,
      createdAt: now,
      updatedAt: now,
      lastPlayedAt: now,
    }
    this.worlds.set(world.id, world)
    this.saves.set(world.id, [])
    return world
  }

  async getWorld(worldId: string): Promise<CloudWorldRecord | null> {
    return this.worlds.get(worldId) ?? null
  }

  async updateWorld(
    worldId: string,
    patch: { worldName?: string; worldStatus?: 'active' | 'archived' },
  ): Promise<CloudWorldRecord | null> {
    const w = this.worlds.get(worldId)
    if (!w) return null
    const updated: CloudWorldRecord = {
      ...w,
      worldName: patch.worldName?.trim() || w.worldName,
      worldStatus: patch.worldStatus ?? w.worldStatus,
      updatedAt: new Date().toISOString(),
    }
    this.worlds.set(worldId, updated)
    return updated
  }

  async deleteWorld(worldId: string): Promise<boolean> {
    this.saves.delete(worldId)
    return this.worlds.delete(worldId)
  }

  async listSaves(worldId: string): Promise<CloudSaveRecord[]> {
    const list = this.saves.get(worldId) ?? []
    return list
      .map((s) => ({
        id: s.id,
        worldId: s.worldId,
        saveRevision: s.saveRevision,
        saveType: s.saveType,
        schemaVersion: s.schemaVersion,
        gameDataVersion: s.gameDataVersion,
        simulationVersion: s.simulationVersion,
        snapshotChecksum: s.snapshotChecksum,
        gameTick: s.gameTick,
        gameDay: s.gameDay,
        villageLevel: s.villageLevel,
        population: s.population,
        createdAt: s.createdAt,
      }))
      .sort((a, b) => b.saveRevision - a.saveRevision)
  }

  async getSaveById(
    worldId: string,
    saveId: string,
  ): Promise<StoredSaveWithSnapshot | null> {
    const list = this.saves.get(worldId) ?? []
    return list.find((s) => s.id === saveId) ?? null
  }

  async getLatestSave(worldId: string): Promise<StoredSaveWithSnapshot | null> {
    const list = this.saves.get(worldId) ?? []
    if (list.length === 0) return null
    return list.reduce((best, cur) =>
      cur.saveRevision > best.saveRevision ? cur : best,
    )
  }

  async createSave(input: {
    worldId: string
    expectedRevision: number
    saveType: SaveType
    snapshot: SaveSnapshot
    idempotencyKey: string | null
  }): Promise<
    | { ok: true; save: CloudSaveRecord; deduplicated: boolean }
    | {
        ok: false
        code: 'WORLD_NOT_FOUND' | 'SAVE_CONFLICT'
        latestRevision?: number
      }
  > {
    const world = this.worlds.get(input.worldId)
    if (!world) return { ok: false, code: 'WORLD_NOT_FOUND' }
    const list = this.saves.get(input.worldId) ?? []

    if (input.idempotencyKey) {
      const existing = list.find(
        (s) => s.idempotencyKey === input.idempotencyKey,
      )
      if (existing) {
        return {
          ok: true,
          deduplicated: true,
          save: {
            id: existing.id,
            worldId: existing.worldId,
            saveRevision: existing.saveRevision,
            saveType: existing.saveType,
            schemaVersion: existing.schemaVersion,
            gameDataVersion: existing.gameDataVersion,
            simulationVersion: existing.simulationVersion,
            snapshotChecksum: existing.snapshotChecksum,
            gameTick: existing.gameTick,
            gameDay: existing.gameDay,
            villageLevel: existing.villageLevel,
            population: existing.population,
            createdAt: existing.createdAt,
          },
        }
      }
    }

    if (input.expectedRevision !== world.latestSaveRevision) {
      return {
        ok: false,
        code: 'SAVE_CONFLICT',
        latestRevision: world.latestSaveRevision,
      }
    }

    const nextRev = world.latestSaveRevision + 1
    const now = new Date().toISOString()
    const meta = input.snapshot.metadata
    const entry: StoredSaveWithSnapshot = {
      id: crypto.randomUUID(),
      worldId: input.worldId,
      saveRevision: nextRev,
      saveType: input.saveType,
      schemaVersion: meta.schemaVersion,
      gameDataVersion: meta.gameDataVersion,
      simulationVersion: meta.simulationVersion,
      snapshotChecksum: meta.checksum,
      gameTick: meta.gameTick,
      gameDay: meta.gameDay,
      villageLevel: meta.villageLevel,
      population: meta.population,
      createdAt: now,
      snapshot: structuredClone(input.snapshot),
      idempotencyKey: input.idempotencyKey,
    }
    entry.snapshot.metadata.saveRevision = nextRev
    list.push(entry)
    this.saves.set(input.worldId, list)
    this.worlds.set(input.worldId, {
      ...world,
      latestSaveRevision: nextRev,
      updatedAt: now,
      lastPlayedAt: now,
    })

    return {
      ok: true,
      deduplicated: false,
      save: {
        id: entry.id,
        worldId: entry.worldId,
        saveRevision: entry.saveRevision,
        saveType: entry.saveType,
        schemaVersion: entry.schemaVersion,
        gameDataVersion: entry.gameDataVersion,
        simulationVersion: entry.simulationVersion,
        snapshotChecksum: entry.snapshotChecksum,
        gameTick: entry.gameTick,
        gameDay: entry.gameDay,
        villageLevel: entry.villageLevel,
        population: entry.population,
        createdAt: entry.createdAt,
      },
    }
  }
}
