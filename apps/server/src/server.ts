import { loadServerConfig } from './config/env.ts'
import { InMemoryServerRepository } from './repositories/store.ts'
import { createApp } from './app.ts'
import { createMysqlPool } from './database/pool.ts'
import { MysqlServerRepository } from './repositories/mysql.ts'

const config = loadServerConfig()
if (!config.db && config.nodeEnv === 'production')
  throw new Error('MySQL configuration is required in production.')
const pool = config.db ? createMysqlPool(config.db) : null
if (pool) await pool.query('SELECT 1 FROM schema_migrations LIMIT 1')
const repo = pool
  ? new MysqlServerRepository(pool)
  : new InMemoryServerRepository()
const app = createApp(repo, config)

const server = app.listen(config.port, () => {
  console.log(
    `[langta-server] Listening on http://localhost:${config.port} (env=${config.nodeEnv}, storage=${config.db ? 'mysql-configured' : 'in-memory-dev'})`,
  )
})

const shutdown = () => {
  server.close(async () => {
    await pool?.end()
    process.exit(0)
  })
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
