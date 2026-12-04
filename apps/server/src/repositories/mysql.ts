import { randomUUID } from 'node:crypto'
import type {
  Pool,
  PoolConnection,
  RowDataPacket,
  ResultSetHeader,
} from 'mysql2/promise'
import type {
  AuthUser,
  CloudWorldRecord,
  CloudSaveRecord,
  UserSettingsDto,
} from '@langta/shared'
import {
  DEFAULT_USER_SETTINGS,
  type ServerRepository,
  type StoredUser,
  type StoredSession,
  type StoredSaveWithSnapshot,
} from './store.ts'

type Db = Pool | PoolConnection
const USER_SELECT = `SELECT u.id, u.username, u.email, u.password_hash, u.created_at,
 p.display_name, p.preferred_language FROM users u JOIN user_profiles p ON p.user_id=u.id`
function decode<T>(row: RowDataPacket): T {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase()),
      value instanceof Date ? value.toISOString() : value,
    ]),
  ) as T
}
async function rows<T>(
  db: Db,
  sql: string,
  params: (string | number | Date | null)[] = [],
): Promise<T[]> {
  const [result] = await db.execute<RowDataPacket[]>(sql, params)
  return result.map((row) => decode<T>(row))
}
async function one<T>(
  db: Db,
  sql: string,
  params: (string | number | Date | null)[],
): Promise<T | null> {
  return (await rows<T>(db, sql, params))[0] ?? null
}
function publicUser(user: StoredUser): AuthUser {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: user.displayName,
    preferredLanguage: user.preferredLanguage,
    createdAt: user.createdAt,
  }
}

export class MysqlServerRepository implements ServerRepository {
  private readonly pool: Pool
  constructor(pool: Pool) {
    this.pool = pool
  }

  private async transaction<T>(
    work: (db: PoolConnection) => Promise<T>,
  ): Promise<T> {
    const db = await this.pool.getConnection()
    try {
      await db.beginTransaction()
      const result = await work(db)
      await db.commit()
      return result
    } catch (error) {
      await db.rollback()
      throw error
    } finally {
      db.release()
    }
  }

  async createUser(
    input: Parameters<ServerRepository['createUser']>[0],
  ): ReturnType<ServerRepository['createUser']> {
    try {
      return await this.transaction(async (db) => {
        const id = randomUUID()
        await db.execute(
          'INSERT INTO users (id, username, email, password_hash) VALUES (?, ?, ?, ?)',
          [
            id,
            input.username.trim(),
            input.email.trim().toLowerCase(),
            input.passwordHash,
          ],
        )
        await db.execute(
          'INSERT INTO user_profiles (user_id, display_name) VALUES (?, ?)',
          [id, input.displayName.trim() || input.username.trim()],
        )
        const s = DEFAULT_USER_SETTINGS
        await db.execute(
          'INSERT INTO user_settings (user_id, graphics_settings, audio_settings, gameplay_settings, accessibility_settings) VALUES (?, ?, ?, ?, ?)',
          [
            id,
            JSON.stringify(s.graphics),
            JSON.stringify(s.audio),
            JSON.stringify(s.gameplay),
            JSON.stringify(s.accessibility),
          ],
        )
        const user = await one<StoredUser>(db, `${USER_SELECT} WHERE u.id=?`, [
          id,
        ])
        return { ok: true as const, user: user! }
      })
    } catch (error) {
      if ((error as { code?: string }).code === 'ER_DUP_ENTRY')
        return { ok: false, code: 'DUPLICATE_USER' }
      throw error
    }
  }
  findUserByIdentifier(identifier: string) {
    return one<StoredUser>(
      this.pool,
      `${USER_SELECT} WHERE u.status='active' AND (u.username=? OR u.email=?)`,
      [identifier.trim(), identifier.trim()],
    )
  }
  findUserById(id: string) {
    return one<StoredUser>(
      this.pool,
      `${USER_SELECT} WHERE u.status='active' AND u.id=?`,
      [id],
    )
  }
  async updateUserPassword(id: string, hash: string) {
    await this.pool.execute('UPDATE users SET password_hash=? WHERE id=?', [
      hash,
      id,
    ])
  }
  async updateUserProfile(
    id: string,
    patch: { displayName?: string; preferredLanguage?: string },
  ) {
    await this.pool.execute(
      'UPDATE user_profiles SET display_name=COALESCE(?,display_name), preferred_language=COALESCE(?,preferred_language) WHERE user_id=?',
      [patch.displayName?.trim() || null, patch.preferredLanguage || null, id],
    )
    const user = await this.findUserById(id)
    return user ? publicUser(user) : null
  }
  async getUserSettings(id: string): Promise<UserSettingsDto> {
    const result = await one<{
      graphicsSettings: UserSettingsDto['graphics']
      audioSettings: UserSettingsDto['audio']
      gameplaySettings: UserSettingsDto['gameplay']
      accessibilitySettings: UserSettingsDto['accessibility']
    }>(this.pool, 'SELECT * FROM user_settings WHERE user_id=?', [id])
    return result
      ? {
          graphics: result.graphicsSettings,
          audio: result.audioSettings,
          gameplay: result.gameplaySettings,
          accessibility: result.accessibilitySettings,
        }
      : structuredClone(DEFAULT_USER_SETTINGS)
  }
  async updateUserSettings(id: string, patch: Partial<UserSettingsDto>) {
    const old = await this.getUserSettings(id)
    const next = {
      graphics: { ...old.graphics, ...patch.graphics },
      audio: { ...old.audio, ...patch.audio },
      gameplay: { ...old.gameplay, ...patch.gameplay },
      accessibility: { ...old.accessibility, ...patch.accessibility },
    }
    await this.pool.execute(
      'UPDATE user_settings SET graphics_settings=?, audio_settings=?, gameplay_settings=?, accessibility_settings=? WHERE user_id=?',
      [
        JSON.stringify(next.graphics),
        JSON.stringify(next.audio),
        JSON.stringify(next.gameplay),
        JSON.stringify(next.accessibility),
        id,
      ],
    )
    return next
  }
  async createSession(
    input: Parameters<ServerRepository['createSession']>[0],
  ): Promise<StoredSession> {
    const id = randomUUID(),
      now = new Date().toISOString()
    await this.pool.execute(
      'INSERT INTO auth_sessions (id, user_id, session_token_hash, expires_at) VALUES (?, ?, ?, ?)',
      [id, input.userId, input.tokenHash, new Date(input.expiresAt)],
    )
    return { id, ...input, revokedAt: null, createdAt: now, lastUsedAt: now }
  }
  async findActiveSession(
    hash: string,
    now: string,
  ): Promise<StoredSession | null> {
    const session = await one<StoredSession>(
      this.pool,
      'SELECT id, user_id, session_token_hash AS token_hash, expires_at, revoked_at, created_at, last_used_at FROM auth_sessions WHERE session_token_hash=? AND revoked_at IS NULL AND expires_at>?',
      [hash, new Date(now)],
    )
    if (session)
      await this.pool.execute(
        'UPDATE auth_sessions SET last_used_at=? WHERE id=?',
        [new Date(now), session.id],
      )
    return session
  }
  async revokeSession(hash: string, now: string) {
    await this.pool.execute(
      'UPDATE auth_sessions SET revoked_at=? WHERE session_token_hash=?',
      [new Date(now), hash],
    )
  }
  listWorlds(id: string) {
    return rows<CloudWorldRecord>(
      this.pool,
      'SELECT * FROM game_worlds WHERE user_id=? ORDER BY last_played_at DESC',
      [id],
    )
  }
  async createWorld(input: Parameters<ServerRepository['createWorld']>[0]) {
    const id = randomUUID()
    await this.pool.execute(
      'INSERT INTO game_worlds (id,user_id,world_name,world_seed,world_region,world_width,world_height,generation_version) VALUES (?,?,?,?,?,?,?,?)',
      [
        id,
        input.userId,
        input.worldName,
        input.worldSeed,
        input.worldRegion,
        input.worldWidth,
        input.worldHeight,
        input.generationVersion,
      ],
    )
    return (await this.getWorld(id))!
  }
  getWorld(id: string) {
    return one<CloudWorldRecord>(
      this.pool,
      'SELECT * FROM game_worlds WHERE id=?',
      [id],
    )
  }
  async updateWorld(
    id: string,
    patch: Parameters<ServerRepository['updateWorld']>[1],
  ) {
    await this.pool.execute(
      'UPDATE game_worlds SET world_name=COALESCE(?,world_name), world_status=COALESCE(?,world_status) WHERE id=?',
      [patch.worldName ?? null, patch.worldStatus ?? null, id],
    )
    return this.getWorld(id)
  }
  async deleteWorld(id: string) {
    const [result] = await this.pool.execute<ResultSetHeader>(
      'DELETE FROM game_worlds WHERE id=?',
      [id],
    )
    return result.affectedRows > 0
  }
  listSaves(id: string) {
    return rows<CloudSaveRecord>(
      this.pool,
      'SELECT id,world_id,save_revision,save_type,schema_version,game_data_version,simulation_version,snapshot_checksum,game_tick,game_day,village_level,population,created_at FROM game_saves WHERE world_id=? ORDER BY save_revision DESC',
      [id],
    )
  }
  private async readSave(
    sql: string,
    params: (string | number | Date | null)[],
  ): Promise<StoredSaveWithSnapshot | null> {
    const row = await one<
      CloudSaveRecord & { snapshotData: string; idempotencyKey: string | null }
    >(this.pool, sql, params)
    if (!row) return null
    const { snapshotData, ...record } = row
    return { ...record, snapshot: JSON.parse(snapshotData) }
  }
  getSaveById(worldId: string, saveId: string) {
    return this.readSave('SELECT * FROM game_saves WHERE world_id=? AND id=?', [
      worldId,
      saveId,
    ])
  }
  getLatestSave(worldId: string) {
    return this.readSave(
      'SELECT * FROM game_saves WHERE world_id=? ORDER BY save_revision DESC LIMIT 1',
      [worldId],
    )
  }
  async createSave(
    input: Parameters<ServerRepository['createSave']>[0],
  ): ReturnType<ServerRepository['createSave']> {
    return this.transaction(async (db) => {
      const world = await one<CloudWorldRecord>(
        db,
        'SELECT * FROM game_worlds WHERE id=? FOR UPDATE',
        [input.worldId],
      )
      if (!world) return { ok: false, code: 'WORLD_NOT_FOUND' }
      if (input.idempotencyKey) {
        const previous = await one<CloudSaveRecord>(
          db,
          'SELECT id,world_id,save_revision,save_type,schema_version,game_data_version,simulation_version,snapshot_checksum,game_tick,game_day,village_level,population,created_at FROM game_saves WHERE world_id=? AND idempotency_key=?',
          [world.id, input.idempotencyKey],
        )
        if (previous) return { ok: true, save: previous, deduplicated: true }
      }
      if (world.latestSaveRevision !== input.expectedRevision)
        return {
          ok: false,
          code: 'SAVE_CONFLICT',
          latestRevision: world.latestSaveRevision,
        }
      const id = randomUUID(),
        revision = world.latestSaveRevision + 1,
        m = input.snapshot.metadata
      await db.execute(
        'INSERT INTO game_saves (id,world_id,save_revision,save_type,schema_version,game_data_version,simulation_version,snapshot_data,snapshot_checksum,game_tick,game_day,village_level,population,idempotency_key) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [
          id,
          world.id,
          revision,
          input.saveType,
          m.schemaVersion,
          m.gameDataVersion,
          m.simulationVersion,
          JSON.stringify(input.snapshot),
          m.checksum,
          m.gameTick,
          m.gameDay,
          m.villageLevel,
          m.population,
          input.idempotencyKey,
        ],
      )
      await db.execute(
        'UPDATE game_worlds SET latest_save_revision=?, last_played_at=CURRENT_TIMESTAMP WHERE id=?',
        [revision, world.id],
      )
      const save = await one<CloudSaveRecord>(
        db,
        'SELECT id,world_id,save_revision,save_type,schema_version,game_data_version,simulation_version,snapshot_checksum,game_tick,game_day,village_level,population,created_at FROM game_saves WHERE id=?',
        [id],
      )
      return { ok: true, save: save!, deduplicated: false }
    })
  }
}
