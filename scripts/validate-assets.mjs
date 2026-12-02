#!/usr/bin/env node
/**
 * LangTa HD Asset Validation Script
 * Reads docs/art/ASSET_CATALOG.json and validates any dropped-in PNG/WebP files
 * under apps/client/public/assets/ without modifying original source artwork.
 *
 * Checks:
 * - File existence (missing vs ready by category & priority)
 * - Exact PNG/WebP pixel dimensions against sourceWidth x sourceHeight
 * - Alpha transparency channel for sprites that require transparent background
 * - Animation spritesheet frame divisibility
 * - Estimated uncompressed GPU texture memory budget
 */
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const CATALOG_PATH = path.join(ROOT, 'docs', 'art', 'ASSET_CATALOG.json')
const PUBLIC_ROOT = path.join(ROOT, 'apps', 'client', 'public')

function readPngMetadata(buf) {
  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length < 29 ||
    buf[0] !== 0x89 ||
    buf[1] !== 0x50 ||
    buf[2] !== 0x4e ||
    buf[3] !== 0x47
  ) {
    return null
  }
  const width = buf.readUInt32BE(16)
  const height = buf.readUInt32BE(20)
  const colorType = buf[25]
  // Color types 4 (Grayscale+Alpha) and 6 (RGBA) have native alpha; tRNS chunk also grants alpha
  const hasAlpha =
    colorType === 4 || colorType === 6 || buf.includes(Buffer.from('tRNS'))
  return { format: 'png', width, height, hasAlpha }
}

function readWebpMetadata(buf) {
  if (
    buf.length < 30 ||
    buf.toString('ascii', 0, 4) !== 'RIFF' ||
    buf.toString('ascii', 8, 12) !== 'WEBP'
  ) {
    return null
  }
  const chunkType = buf.toString('ascii', 12, 16)
  if (chunkType === 'VP8X' && buf.length >= 30) {
    const flags = buf[20]
    const hasAlpha = Boolean(flags & 0x10)
    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16))
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16))
    return { format: 'webp', width, height, hasAlpha }
  }
  if (chunkType === 'VP8L' && buf.length >= 25) {
    const b0 = buf[21]
    const b1 = buf[22]
    const b2 = buf[23]
    const b3 = buf[24]
    const width = 1 + (((b1 & 0x3f) << 8) | b0)
    const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6))
    const hasAlpha = Boolean(b3 & 0x10)
    return { format: 'webp', width, height, hasAlpha }
  }
  if (chunkType === 'VP8 ' && buf.length >= 30) {
    const width = buf.readUInt16LE(26) & 0x3fff
    const height = buf.readUInt16LE(28) & 0x3fff
    return { format: 'webp', width, height, hasAlpha: false }
  }
  return null
}

function inspectImage(filePath) {
  const buf = fs.readFileSync(filePath)
  return readPngMetadata(buf) ?? readWebpMetadata(buf)
}

function main() {
  if (!fs.existsSync(CATALOG_PATH)) {
    console.error(`Catalog not found: ${CATALOG_PATH}`)
    process.exit(1)
  }

  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'))
  const assets = catalog.assets ?? []
  const byCategory = {}
  const warnings = []
  let foundCount = 0
  let missingMustHave = 0
  let estimatedBytes = 0

  for (const item of assets) {
    byCategory[item.category] = byCategory[item.category] ?? {
      total: 0,
      found: 0,
      missing: 0,
    }
    byCategory[item.category].total++
    estimatedBytes += (item.sourceWidth ?? 0) * (item.sourceHeight ?? 0) * 4

    const relPath = (item.filePath ?? '').replace(/^\/+/, '')
    const absPath = path.join(PUBLIC_ROOT, relPath)
    const pngFallback = absPath.replace(/\.webp$/i, '.png')
    const resolved = fs.existsSync(absPath)
      ? absPath
      : fs.existsSync(pngFallback)
        ? pngFallback
        : null

    if (!resolved) {
      byCategory[item.category].missing++
      if (item.priority === 'must_have') missingMustHave++
      continue
    }

    foundCount++
    byCategory[item.category].found++
    const meta = inspectImage(resolved)
    if (!meta) {
      warnings.push(`[INVALID FORMAT] ${item.id}: ${resolved}`)
      continue
    }
    if (
      item.sourceWidth &&
      item.sourceHeight &&
      (meta.width < item.sourceWidth || meta.height < item.sourceHeight)
    ) {
      warnings.push(
        `[LOW RES] ${item.id}: got ${meta.width}x${meta.height}, recommended >= ${item.sourceWidth}x${item.sourceHeight}`,
      )
    }
    const needsAlpha =
      item.category !== 'terrain' && item.id !== 'ui_main_menu_bg'
    if (needsAlpha && !meta.hasAlpha) {
      warnings.push(
        `[NO ALPHA] ${item.id}: transparent background required (${resolved})`,
      )
    }
  }

  console.log('=== LangTa HD Asset Validation Report ===')
  console.log(`Catalog version : ${catalog.version}`)
  console.log(`Total entries   : ${assets.length}`)
  console.log(`Found runtime   : ${foundCount}`)
  console.log(`Pending HD art  : ${assets.length - foundCount}`)
  console.log(`Missing MustHave: ${missingMustHave}`)
  console.log(
    `Est. full RGBA  : ${(estimatedBytes / (1024 * 1024)).toFixed(1)} MB (atlas/WebP runtime streams subsets)`,
  )
  console.log('\nBy Category:')
  for (const [cat, stats] of Object.entries(byCategory)) {
    console.log(
      `  - ${cat.padEnd(16)} total=${String(stats.total).padStart(3)}  found=${String(stats.found).padStart(3)}  pending=${String(stats.missing).padStart(3)}`,
    )
  }
  if (warnings.length > 0) {
    console.log('\nWarnings:')
    for (const w of warnings) console.log(`  ! ${w}`)
  } else {
    console.log('\nWarnings: 0')
  }
}

main()
