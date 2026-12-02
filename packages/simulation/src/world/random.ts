import type { WorldSeed } from '@langta/shared'
export function normalizeSeed(seed: WorldSeed) {
  if (typeof seed === 'number' && !Number.isFinite(seed))
    throw new Error('seed: expected a finite number')
  if (typeof seed !== 'number' && typeof seed !== 'string')
    throw new Error('seed: expected text or number')
  const normalized = String(seed).trim().normalize('NFC')
  if (!normalized) throw new Error('seed: empty')
  return normalized
}
export function seededRandom(key: string) {
  let state = 2166136261
  for (let i = 0; i < key.length; i++)
    state = Math.imul(state ^ key.charCodeAt(i), 16777619)
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let n = Math.imul(state ^ (state >>> 15), 1 | state)
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n)
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296
  }
}
export type Random = () => number
// Smooth value noise sampled from a seeded lattice.
export function field(
  width: number,
  height: number,
  scale: number,
  random: Random,
) {
  const stride = Math.ceil(width / scale) + 1
  const lattice = Array.from(
    { length: stride * (Math.ceil(height / scale) + 1) },
    random,
  )
  const smooth = (t: number) => t * t * (3 - 2 * t)
  const mix = (a: number, b: number, t: number) => a + (b - a) * t
  return (x: number, y: number) => {
    const u = x / scale,
      v = y / scale,
      i = Math.floor(v) * stride + Math.floor(u),
      dx = smooth(u % 1),
      dy = smooth(v % 1)
    return mix(
      mix(lattice[i], lattice[i + 1], dx),
      mix(lattice[i + stride], lattice[i + stride + 1], dx),
      dy,
    )
  }
}
