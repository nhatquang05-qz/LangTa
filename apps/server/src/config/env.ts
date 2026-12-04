import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CANDIDATE_ENV_PATHS = [
  path.resolve(__dirname, '../../../../.env'),
  path.resolve(__dirname, '../../.env'),
]

for (const envPath of CANDIDATE_ENV_PATHS) {
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envPath)
  }
}

export interface ServerConfig {
  port: number
  nodeEnv: 'development' | 'test' | 'production'
  logLevel: string
  clientOrigin: string
  sessionSecret: string
  sessionExpirationHours: number
  maxSnapshotBytes: number
  db: {
    host: string
    port: number
    user: string
    password: string
    database: string
  } | null
}

export function loadServerConfig(
  env: Record<string, string | undefined> = process.env,
): ServerConfig {
  const nodeEnvRaw = env.NODE_ENV ?? 'development'
  const nodeEnv =
    nodeEnvRaw === 'production' || nodeEnvRaw === 'test'
      ? nodeEnvRaw
      : 'development'

  const port = Number(env.PORT ?? 4000)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Invalid PORT environment variable.')
  }

  const clientOrigin = (env.CLIENT_ORIGIN ?? 'http://localhost:5173').trim()
  if (!clientOrigin || clientOrigin === '*') {
    throw new Error(
      'CLIENT_ORIGIN must be an explicit origin (wildcard "*" is forbidden for credentialed requests).',
    )
  }

  const sessionSecret =
    env.SESSION_SECRET ??
    (nodeEnv === 'production'
      ? ''
      : 'langta-local-dev-session-secret-do-not-use-in-prod-32')
  if (nodeEnv === 'production' && sessionSecret.length < 32) {
    throw new Error(
      'SESSION_SECRET must be at least 32 characters in production.',
    )
  }

  const sessionExpirationHours = Math.max(
    1,
    Number(env.SESSION_EXPIRATION_HOURS ?? 168) || 168,
  )

  const hasDb = Boolean(env.DB_HOST && env.DB_USER && env.DB_NAME)
  const maxSnapshotMb = Number(env.MAX_SNAPSHOT_MB ?? 128)
  if (
    !Number.isInteger(maxSnapshotMb) ||
    maxSnapshotMb < 2 ||
    maxSnapshotMb > 256
  )
    throw new Error('MAX_SNAPSHOT_MB must be an integer between 2 and 256.')
  const db = hasDb
    ? {
        host: env.DB_HOST!,
        port: Number(env.DB_PORT ?? 3306) || 3306,
        user: env.DB_USER!,
        password: env.DB_PASSWORD ?? '',
        database: env.DB_NAME!,
      }
    : null

  return {
    port,
    nodeEnv,
    logLevel: env.LOG_LEVEL ?? 'info',
    clientOrigin,
    sessionSecret,
    sessionExpirationHours,
    maxSnapshotBytes: maxSnapshotMb * 1024 * 1024,
    db,
  }
}
