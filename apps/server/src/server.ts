import { loadServerConfig } from './config/env.ts'
import { InMemoryServerRepository } from './repositories/store.ts'
import { createApp } from './app.ts'

const config = loadServerConfig()
const repo = new InMemoryServerRepository()
const app = createApp(repo, config)

const server = app.listen(config.port, () => {
  console.log(
    `[langta-server] Listening on http://localhost:${config.port} (env=${config.nodeEnv}, storage=${config.db ? 'mysql-configured' : 'in-memory-dev'})`,
  )
})

const shutdown = () => {
  server.close(() => {
    process.exit(0)
  })
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
