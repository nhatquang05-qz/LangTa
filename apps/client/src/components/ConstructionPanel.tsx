import { useState } from 'react'
import { constructionConfig, registry } from '@langta/game-data'
import type { ConstructionPriority, ConstructionStatus } from '@langta/shared'
import {
  estimateRemainingTicks,
  getActiveConstructionSites,
  getConstructionProgress,
  getConstructionSummary,
  rotateFootprint,
} from '@langta/simulation'
import {
  CONSTRUCTION_PRIORITY_LABELS,
  CONSTRUCTION_STATUS_LABELS,
} from '../game/placementMessages'
import { useGameView } from '../game/bridge'

type StatusFilter = 'ALL' | 'UNDER_CONSTRUCTION' | 'WAITING' | 'PAUSED'

function formatEta(
  ticks: number | null,
  status: ConstructionStatus,
  gameSpeed: number,
  gamePaused: boolean,
): string {
  if (gamePaused || gameSpeed === 0) return 'Game tạm dừng'
  if (status === 'PAUSED') return 'Công trường tạm dừng'
  if (status === 'WAITING_MATERIALS') return 'Chờ nguyên liệu'
  if (status === 'WAITING_WORKERS' || ticks === null) return 'Chờ nhân công'
  const realSec = Math.ceil(ticks / Math.max(1, gameSpeed))
  return `~${ticks}p game (${realSec}s thực)`
}

export function ConstructionPanel() {
  const village = useGameView((s) => s.village)
  const selection = useGameView((s) => s.selection)
  const cameraActions = useGameView((s) => s.cameraActions)
  const selectBuilding = useGameView((s) => s.selectBuilding)
  const autoAssignSiteWorkers = useGameView((s) => s.autoAssignSiteWorkers)
  const setSitePriority = useGameView((s) => s.setSitePriority)
  const pauseSite = useGameView((s) => s.pauseSite)
  const resumeSite = useGameView((s) => s.resumeSite)

  const [filter, setFilter] = useState<StatusFilter>('ALL')

  if (!village) return null

  const summary = getConstructionSummary(village)
  const sites = getActiveConstructionSites(village).filter((site) => {
    if (filter === 'ALL') return true
    if (filter === 'UNDER_CONSTRUCTION')
      return site.status === 'UNDER_CONSTRUCTION'
    if (filter === 'PAUSED') return site.status === 'PAUSED'
    return (
      site.status === 'WAITING_WORKERS' ||
      site.status === 'WAITING_MATERIALS' ||
      site.status === 'PLANNED'
    )
  })

  const focusSite = (buildingId: string) => {
    const b = village.buildings[buildingId]
    if (!b) return
    const def = registry.buildings.get(b.definitionId)
    if (!def) return
    const fp = rotateFootprint(def.footprint, b.rotation)
    const tileSizePx = village.world.tileSizePx
    cameraActions?.focusWorldPoint({
      x: (b.x + fp.width / 2) * tileSizePx,
      y: (b.y + fp.height / 2) * tileSizePx,
    })
  }

  return (
    <section className="construction-panel" aria-label="Quản lý công trường">
      <div className="section-head">
        <h2>Công trường ({summary.activeSites})</h2>
        <button
          type="button"
          className="ghost-btn"
          disabled={
            summary.activeSites === 0 || summary.availableWorkforce === 0
          }
          onClick={autoAssignSiteWorkers}
        >
          Tự phân bổ
        </button>
      </div>
      <p className="temp-note">
        Nhân công mô phỏng tạm thời: {summary.assignedWorkforce}/
        {summary.totalWorkforcePool} đang dùng (còn {summary.availableWorkforce}
        )
      </p>
      <div className="site-summary-grid">
        <span>Thi công: {summary.underConstruction}</span>
        <span>Đang chờ: {summary.waiting}</span>
        <span>Tạm dừng: {summary.paused}</span>
      </div>

      {summary.activeSites > 0 && (
        <div className="category-tabs">
          {(
            [
              ['ALL', 'Tất cả'],
              ['UNDER_CONSTRUCTION', 'Thi công'],
              ['WAITING', 'Chờ'],
              ['PAUSED', 'Tạm dừng'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={filter === id ? 'tab active' : 'tab'}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="site-list">
        {sites.map((site) => {
          const def = registry.buildings.get(site.definitionId)
          const progress = getConstructionProgress(site)
          const etaTicks = estimateRemainingTicks(site, constructionConfig)
          const selected =
            selection?.kind === 'building' &&
            selection.instanceId === site.buildingId

          return (
            <div
              key={site.id}
              className={`site-card${selected ? ' selected' : ''}`}
              data-site-id={site.id}
            >
              <div className="site-card-head">
                <button
                  type="button"
                  className="site-title-btn"
                  onClick={() => selectBuilding(site.buildingId)}
                >
                  <strong>{def?.name ?? site.definitionId}</strong>
                </button>
                <span
                  className={`site-badge status-${site.status.toLowerCase()}`}
                >
                  {CONSTRUCTION_STATUS_LABELS[site.status]}
                </span>
              </div>
              <div className="progress-track" aria-label="Tiến độ xây dựng">
                <div
                  className="progress-fill"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
              <div className="site-meta">
                <span>{progress.percent}%</span>
                <span>
                  Nhân công: {site.assignedWorkers}/{site.workerCapacity}
                </span>
                <span>
                  {formatEta(
                    etaTicks,
                    site.status,
                    village.gameSpeed,
                    village.paused,
                  )}
                </span>
              </div>
              <div className="site-controls">
                <select
                  aria-label="Ưu tiên công trường"
                  value={site.priority}
                  onChange={(e) =>
                    setSitePriority(
                      site.id,
                      e.target.value as ConstructionPriority,
                    )
                  }
                >
                  {(
                    [
                      'LOW',
                      'NORMAL',
                      'HIGH',
                      'URGENT',
                    ] as ConstructionPriority[]
                  ).map((p) => (
                    <option key={p} value={p}>
                      {CONSTRUCTION_PRIORITY_LABELS[p]}
                    </option>
                  ))}
                </select>
                {site.status === 'PAUSED' ? (
                  <button type="button" onClick={() => resumeSite(site.id)}>
                    Tiếp tục
                  </button>
                ) : (
                  <button type="button" onClick={() => pauseSite(site.id)}>
                    Tạm dừng
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => focusSite(site.buildingId)}
                >
                  Tới vị trí
                </button>
              </div>
            </div>
          )
        })}
        {summary.activeSites === 0 && (
          <p>Chưa có công trường nào đang hoạt động.</p>
        )}
        {summary.activeSites > 0 && sites.length === 0 && (
          <p>Không có công trường phù hợp bộ lọc.</p>
        )}
      </div>
    </section>
  )
}
