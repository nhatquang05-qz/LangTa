import type {
  NavigationConfig,
  NavigationGrid,
  PathfindingRequest,
  PathfindingResult,
  PathWaypoint,
} from '@langta/shared'
import { FALLBACK_NAVIGATION_CONFIG, getNavigationCell } from './grid.ts'
import { BinaryMinHeap } from './heap.ts'

interface HeapEntry {
  index: number
  x: number
  y: number
  g: number
  h: number
  f: number
}

const ORTHOGONAL_DIRS: readonly [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]

const DIAGONAL_DIRS: readonly [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
]

export class PathCache {
  private readonly maxEntries: number
  private readonly entries = new Map<string, PathfindingResult>()
  private revision = -1

  constructor(maxEntries = 256) {
    this.maxEntries = Math.max(1, maxEntries)
  }

  private buildKey(
    revision: number,
    sx: number,
    sy: number,
    tx: number,
    ty: number,
    diagonal: boolean,
  ): string {
    return `${revision}:${sx},${sy}:${tx},${ty}:${diagonal ? 1 : 0}`
  }

  get(
    revision: number,
    sx: number,
    sy: number,
    tx: number,
    ty: number,
    diagonal: boolean,
  ): PathfindingResult | undefined {
    if (this.revision !== revision) {
      this.entries.clear()
      this.revision = revision
      return undefined
    }
    const key = this.buildKey(revision, sx, sy, tx, ty, diagonal)
    const found = this.entries.get(key)
    if (!found) return undefined
    // Return a shallow copy of waypoints so callers cannot mutate cached results.
    return {
      ...found,
      waypoints: found.waypoints.map((w) => ({ ...w })),
    }
  }

  set(
    revision: number,
    sx: number,
    sy: number,
    tx: number,
    ty: number,
    diagonal: boolean,
    result: PathfindingResult,
  ): void {
    if (this.revision !== revision) {
      this.entries.clear()
      this.revision = revision
    }
    const key = this.buildKey(revision, sx, sy, tx, ty, diagonal)
    if (this.entries.size >= this.maxEntries && !this.entries.has(key)) {
      const oldest = this.entries.keys().next().value
      if (oldest !== undefined) this.entries.delete(oldest)
    }
    this.entries.set(key, {
      ...result,
      waypoints: result.waypoints.map((w) => ({ ...w })),
    })
  }

  clear(): void {
    this.entries.clear()
    this.revision = -1
  }

  get size(): number {
    return this.entries.size
  }
}

function heuristic(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  minCost: number,
  allowDiagonal: boolean,
): number {
  const dx = Math.abs(ax - bx)
  const dy = Math.abs(ay - by)
  if (!allowDiagonal) {
    return (dx + dy) * minCost
  }
  const minD = dx < dy ? dx : dy
  const maxD = dx > dy ? dx : dy
  return (maxD + (Math.SQRT2 - 1) * minD) * minCost
}

function compareHeapEntries(a: HeapEntry, b: HeapEntry): number {
  if (a.f !== b.f) return a.f - b.f
  if (a.h !== b.h) return a.h - b.h
  if (a.y !== b.y) return a.y - b.y
  return a.x - b.x
}

export function findPathAStar(
  grid: NavigationGrid,
  request: PathfindingRequest,
  config: NavigationConfig = FALLBACK_NAVIGATION_CONFIG,
  cache?: PathCache,
): PathfindingResult {
  const { start, target } = request
  const allowDiagonal = request.allowDiagonal ?? config.allowDiagonal
  const maxNodes = Math.max(1, request.maxSearchNodes ?? config.maxSearchNodes)

  const startCell = getNavigationCell(grid, start.x, start.y)
  if (!startCell) {
    return {
      status: 'INVALID_START',
      requestedStart: { ...start },
      requestedTarget: { ...target },
      actualTarget: null,
      waypoints: [],
      totalCost: 0,
      pathLength: 0,
      visitedNodes: 0,
      navigationRevision: grid.revision,
      failureReason: 'Start tile is outside map bounds.',
    }
  }

  const targetCell = getNavigationCell(grid, target.x, target.y)
  if (!targetCell) {
    return {
      status: 'INVALID_TARGET',
      requestedStart: { ...start },
      requestedTarget: { ...target },
      actualTarget: null,
      waypoints: [],
      totalCost: 0,
      pathLength: 0,
      visitedNodes: 0,
      navigationRevision: grid.revision,
      failureReason: 'Target tile is outside map bounds.',
    }
  }

  if (!targetCell.walkable) {
    return {
      status: 'TARGET_BLOCKED',
      requestedStart: { ...start },
      requestedTarget: { ...target },
      actualTarget: null,
      waypoints: [],
      totalCost: 0,
      pathLength: 0,
      visitedNodes: 0,
      navigationRevision: grid.revision,
      failureReason: 'Target tile is blocked by terrain or obstacle.',
    }
  }

  if (start.x === target.x && start.y === target.y) {
    return {
      status: 'ALREADY_AT_TARGET',
      requestedStart: { ...start },
      requestedTarget: { ...target },
      actualTarget: { x: target.x, y: target.y },
      waypoints: [],
      totalCost: 0,
      pathLength: 0,
      visitedNodes: 0,
      navigationRevision: grid.revision,
      failureReason: null,
    }
  }

  if (cache && config.enablePathCache) {
    const cached = cache.get(
      grid.revision,
      start.x,
      start.y,
      target.x,
      target.y,
      allowDiagonal,
    )
    if (cached) return cached
  }

  const totalCells = grid.width * grid.height
  const gScore = new Float64Array(totalCells)
  gScore.fill(Number.POSITIVE_INFINITY)
  const parent = new Int32Array(totalCells)
  parent.fill(-1)
  const closed = new Uint8Array(totalCells)

  const startIdx = start.y * grid.width + start.x
  const targetIdx = target.y * grid.width + target.x
  const minCost = Math.max(0.01, grid.minMovementCost)

  gScore[startIdx] = 0
  const open = new BinaryMinHeap<HeapEntry>(compareHeapEntries)
  const startH = heuristic(
    start.x,
    start.y,
    target.x,
    target.y,
    minCost,
    allowDiagonal,
  )
  open.push({
    index: startIdx,
    x: start.x,
    y: start.y,
    g: 0,
    h: startH,
    f: startH,
  })

  const dirs = allowDiagonal ? DIAGONAL_DIRS : ORTHOGONAL_DIRS
  let visitedNodes = 0
  let found = false
  let hitLimit = false

  while (open.size > 0) {
    const current = open.pop()!
    if (closed[current.index] === 1) continue
    closed[current.index] = 1
    visitedNodes++

    if (current.index === targetIdx) {
      found = true
      break
    }

    if (visitedNodes >= maxNodes) {
      hitLimit = true
      break
    }

    for (let d = 0; d < dirs.length; d++) {
      const dx = dirs[d][0]
      const dy = dirs[d][1]
      const nx = current.x + dx
      const ny = current.y + dy
      if (nx < 0 || ny < 0 || nx >= grid.width || ny >= grid.height) continue

      const nIdx = ny * grid.width + nx
      if (closed[nIdx] === 1) continue
      const nCell = grid.cells[nIdx]
      if (!nCell.walkable) continue

      const isDiag = dx !== 0 && dy !== 0
      if (isDiag && config.preventCornerCutting) {
        const adj1 = grid.cells[current.y * grid.width + nx]
        const adj2 = grid.cells[ny * grid.width + current.x]
        if (!adj1.walkable || !adj2.walkable) continue
      }

      const stepCost = nCell.movementCost * (isDiag ? Math.SQRT2 : 1)
      const tentativeG = current.g + stepCost
      if (tentativeG < gScore[nIdx]) {
        gScore[nIdx] = tentativeG
        parent[nIdx] = current.index
        const h = heuristic(nx, ny, target.x, target.y, minCost, allowDiagonal)
        open.push({
          index: nIdx,
          x: nx,
          y: ny,
          g: tentativeG,
          h,
          f: tentativeG + h,
        })
      }
    }
  }

  let result: PathfindingResult
  if (found) {
    const reversed: PathWaypoint[] = []
    let cursor = targetIdx
    while (cursor !== -1 && cursor !== startIdx) {
      const cell = grid.cells[cursor]
      reversed.push({ x: cell.x, y: cell.y, cost: cell.movementCost })
      cursor = parent[cursor]
    }
    reversed.reverse()
    result = {
      status: 'SUCCESS',
      requestedStart: { ...start },
      requestedTarget: { ...target },
      actualTarget: { x: target.x, y: target.y },
      waypoints: reversed,
      totalCost: gScore[targetIdx],
      pathLength: reversed.length,
      visitedNodes,
      navigationRevision: grid.revision,
      failureReason: null,
    }
  } else if (hitLimit) {
    result = {
      status: 'SEARCH_LIMIT_REACHED',
      requestedStart: { ...start },
      requestedTarget: { ...target },
      actualTarget: null,
      waypoints: [],
      totalCost: 0,
      pathLength: 0,
      visitedNodes,
      navigationRevision: grid.revision,
      failureReason: `Pathfinding exceeded search limit of ${maxNodes} nodes.`,
    }
  } else {
    result = {
      status: 'UNREACHABLE',
      requestedStart: { ...start },
      requestedTarget: { ...target },
      actualTarget: null,
      waypoints: [],
      totalCost: 0,
      pathLength: 0,
      visitedNodes,
      navigationRevision: grid.revision,
      failureReason: 'No walkable path exists to target tile.',
    }
  }

  if (
    cache &&
    config.enablePathCache &&
    result.status !== 'SEARCH_LIMIT_REACHED'
  ) {
    cache.set(
      grid.revision,
      start.x,
      start.y,
      target.x,
      target.y,
      allowDiagonal,
      result,
    )
  }

  return result
}
