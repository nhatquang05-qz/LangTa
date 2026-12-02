import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { RowDataPacket } from 'mysql2/promise'
import { loadServerConfig } from '../config/env.ts'
import { createMysqlPool } from './pool.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const MIGRATIONS_DIR = path.join(__dirname, 'migrations')

async function run() {
  const cmd = process.argv[2] ?? 'status'
  const config = loadServerConfig()
  if (config.nodeEnv === 'production') {
    console.error(
      'Refusing to run automatic CLI migrations against production.',
    )
    process.exit(1)
  }
  if (!config.db) {
    console.error(
      'Database environment variables (DB_HOST, DB_USER, DB_NAME) are not configured. Copy .env.example to .env first.',
    )
    process.exit(1)
  }

  const pool = createMysqlPool(config.db)
  try {
    await pool.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(64) PRIMARY KEY,
        applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    )
    const [rows] = await pool.query<Array<RowDataPacket & { version: string }>>(
      'SELECT version FROM schema_migrations ORDER BY version ASC',
    )
    const applied = new Set(rows.map((r) => r.version))
    const files = (await fs.readdir(MIGRATIONS_DIR))
      .filter((f) => f.endsWith('.sql'))
      .sort()

    if (cmd === 'status') {
      for (const f of files) {
        console.log(`${applied.has(f) ? '[APPLIED]' : '[PENDING]'} ${f}`)
      }
      return
    }

    if (cmd === 'up') {
      for (const f of files) {
        if (applied.has(f)) continue
        const sql = await fs.readFile(path.join(MIGRATIONS_DIR, f), 'utf8')
        const statements = sql
          .split(/;\s*\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean)
        const conn = await pool.getConnection()
        try {
          await conn.beginTransaction()
          for (const stmt of statements) {
            await conn.query(stmt)
          }
          await conn.query(
            'INSERT INTO schema_migrations (version) VALUES (?)',
            [f],
          )
          await conn.commit()
          console.log(`Applied migration: ${f}`)
        } catch (err) {
          await conn.rollback()
          throw err
        } finally {
          conn.release()
        }
      }
      return
    }

    if (cmd === 'seed') {
      console.log(
        'Development seed ready: register an account via POST /api/v1/auth/register to create test users safely.',
      )
      return
    }

    console.error(`Unknown migration command: ${cmd}. Use up | status | seed.`)
    process.exit(1)
  } finally {
    await pool.end()
  }
}

run().catch((err) => {
  console.error('Migration failed:', err instanceof Error ? err.message : err)
  process.exit(1)
})
