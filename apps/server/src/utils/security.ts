import crypto from 'node:crypto'

const SCRYPT_KEYLEN = 64
const SCRYPT_COST = 16384
const SCRYPT_BLOCK_SIZE = 8
const SCRYPT_PARALLELIZATION = 1

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_COST,
    r: SCRYPT_BLOCK_SIZE,
    p: SCRYPT_PARALLELIZATION,
  })
  return `scrypt$${SCRYPT_COST}$${salt}$${derived.toString('hex')}`
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$')
  if (parts.length !== 4 || parts[0] !== 'scrypt') return false
  const cost = Number(parts[1])
  const salt = parts[2]
  const expectedHex = parts[3]
  if (!Number.isInteger(cost) || !salt || !expectedHex) return false

  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, {
    N: cost,
    r: SCRYPT_BLOCK_SIZE,
    p: SCRYPT_PARALLELIZATION,
  })
  const expectedBuf = Buffer.from(expectedHex, 'hex')
  if (derived.length !== expectedBuf.length) return false
  return crypto.timingSafeEqual(derived, expectedBuf)
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url')
}

export function hashSessionToken(token: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(token).digest('hex')
}

export function parseCookieHeader(
  header: string | undefined,
): Record<string, string> {
  const cookies: Record<string, string> = {}
  if (!header) return cookies
  for (const part of header.split(';')) {
    const idx = part.indexOf('=')
    if (idx <= 0) continue
    const key = part.slice(0, idx).trim()
    const val = part.slice(idx + 1).trim()
    if (key) cookies[key] = decodeURIComponent(val)
  }
  return cookies
}

export function validateUsername(username: string): string | null {
  if (typeof username !== 'string') return 'Tên đăng nhập không hợp lệ.'
  const trimmed = username.trim()
  if (trimmed.length < 3 || trimmed.length > 32) {
    return 'Tên đăng nhập phải dài từ 3 đến 32 ký tự.'
  }
  if (!/^[a-zA-Z0-9_.-]+$/.test(trimmed)) {
    return 'Tên đăng nhập chỉ được chứa chữ cái, chữ số và ký tự _ . -'
  }
  return null
}

export function validateEmail(email: string): string | null {
  if (typeof email !== 'string') return 'Email không hợp lệ.'
  const trimmed = email.trim().toLowerCase()
  if (trimmed.length < 5 || trimmed.length > 120) return 'Email không hợp lệ.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed))
    return 'Định dạng email không hợp lệ.'
  return null
}

export function validatePassword(password: string): string | null {
  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    password.length > 128
  ) {
    return 'Mật khẩu phải dài từ 8 đến 128 ký tự.'
  }
  return null
}
