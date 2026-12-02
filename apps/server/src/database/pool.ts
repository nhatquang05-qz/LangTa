import mysql from 'mysql2/promise'
import type { ServerConfig } from '../config/env.ts'

export function createMysqlPool(db: NonNullable<ServerConfig['db']>) {
  return mysql.createPool({
    host: db.host,
    port: db.port,
    user: db.user,
    password: db.password,
    database: db.database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    timezone: 'Z',
    charset: 'utf8mb4',
  })
}
