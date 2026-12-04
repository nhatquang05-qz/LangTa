import { useState } from 'react'
import {
  jobDefinitions,
  jobSchedulerConfig,
  registry,
  skillProgressionConfig,
  villagerTraits,
} from '@langta/game-data'
import type { JobPriority, JobStatus } from '@langta/shared'
import {
  computeWorkerEfficiency,
  getAllJobs,
  getJobAssignments,
  getJobSummary,
  getJobWorkerCounts,
  rotateFootprint,
} from '@langta/simulation'
import {
  JOB_PRIORITY_LABELS,
  JOB_STATUS_LABELS,
  TASK_STATUS_LABELS,
  VILLAGER_STATE_LABELS,
} from '../game/placementMessages'
import { useGameView } from '../game/bridge'

type PanelTab = 'jobs' | 'workforce'
type StatusFilter =
  'ALL' | 'OPEN' | 'ACTIVE' | 'PAUSED' | 'BLOCKED' | 'COMPLETED'

const PRIORITIES: readonly JobPriority[] = [
  'DISABLED',
  'LOW',
  'NORMAL',
  'HIGH',
  'URGENT',
]

export function JobManagementPanel() {
  const open = useGameView((s) => s.activePanel === 'jobPanel')
  const village = useGameView((s) => s.village)
  const cameraActions = useGameView((s) => s.cameraActions)
  const toggleJobPanel = useGameView((s) => s.toggleJobPanel)
  const selectVillager = useGameView((s) => s.selectVillager)
  const selectBuilding = useGameView((s) => s.selectBuilding)
  const changeJobPriority = useGameView((s) => s.changeJobPriority)
  const changeJobWorkerLimit = useGameView((s) => s.changeJobWorkerLimit)
  const pauseSite = useGameView((s) => s.pauseSite)
  const resumeSite = useGameView((s) => s.resumeSite)
  const assignVillagerManual = useGameView((s) => s.assignVillagerManual)
  const unassignVillagerManual = useGameView((s) => s.unassignVillagerManual)
  const setVillagerAutoAssign = useGameView((s) => s.setVillagerAutoAssign)
  const setVillagerCategoryPriority = useGameView(
    (s) => s.setVillagerCategoryPriority,
  )

  const [tab, setTab] = useState<PanelTab>('jobs')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('OPEN')

  if (!open || !village) return null

  const summary = getJobSummary(village)
  const allJobs = getAllJobs(village)
  const assignableJobs = allJobs.filter(
    (j) =>
      (j.status === 'PENDING' || j.status === 'ACTIVE') &&
      j.priority !== 'DISABLED',
  )

  const filteredJobs = allJobs.filter((job) => {
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      if (!job.title.toLowerCase().includes(q)) return false
    }
    if (statusFilter === 'ALL') return true
    if (statusFilter === 'OPEN') {
      return (
        job.status === 'PENDING' ||
        job.status === 'ACTIVE' ||
        job.status === 'PAUSED' ||
        job.status === 'BLOCKED'
      )
    }
    return job.status === (statusFilter as JobStatus)
  })

  const villagers = Object.values(village.villagers).sort((a, b) =>
    a.fullName.localeCompare(b.fullName, 'vi'),
  )

  const focusBuilding = (buildingId: string) => {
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
    <section
      className="villager-panel job-panel"
      aria-label="Quản lý công việc và nhân lực"
    >
      <div className="section-head">
        <h2>Quản lý công việc</h2>
        <button type="button" className="ghost-btn" onClick={toggleJobPanel}>
          Đóng
        </button>
      </div>

      <div className="villager-summary-bar">
        <span>Lao động: {summary.totalWorkingAge}</span>
        <span>Rảnh: {summary.idleWorkers}</span>
        <span>Đang đi: {summary.travellingWorkers}</span>
        <span>Đang làm: {summary.workingWorkers}</span>
        <span>
          Việc: {summary.pendingJobs} chờ · {summary.activeJobs} chạy ·{' '}
          {summary.blockedJobs} chặn · {summary.pausedJobs} dừng
        </span>
      </div>

      <div className="category-tabs">
        <button
          type="button"
          className={tab === 'jobs' ? 'tab active' : 'tab'}
          onClick={() => setTab('jobs')}
        >
          Danh sách công việc (
          {summary.pendingJobs +
            summary.activeJobs +
            summary.pausedJobs +
            summary.blockedJobs}
          )
        </button>
        <button
          type="button"
          className={tab === 'workforce' ? 'tab active' : 'tab'}
          onClick={() => setTab('workforce')}
        >
          Nhân lực &amp; Ưu tiên ({villagers.length})
        </button>
      </div>

      {tab === 'jobs' ? (
        <>
          <div className="villager-filters">
            <input
              type="search"
              placeholder="Tìm công việc..."
              aria-label="Tìm công việc"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              aria-label="Lọc trạng thái công việc"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            >
              <option value="OPEN">Đang mở</option>
              <option value="ALL">Tất cả</option>
              <option value="ACTIVE">Đang hoạt động</option>
              <option value="PAUSED">Tạm dừng</option>
              <option value="BLOCKED">Bị chặn</option>
              <option value="COMPLETED">Hoàn thành</option>
            </select>
          </div>

          <div className="site-list">
            {filteredJobs.map((job) => {
              const counts = getJobWorkerCounts(village, job.id)
              const assignments = getJobAssignments(village, job.id)
              const pct =
                job.requiredWork > 0
                  ? Math.min(
                      100,
                      Math.round((job.completedWork / job.requiredWork) * 100),
                    )
                  : 0
              const siteId =
                job.target.kind === 'construction_site'
                  ? job.target.siteId
                  : null
              const buildingId =
                job.target.kind === 'construction_site' ||
                job.target.kind === 'building'
                  ? job.target.buildingId
                  : null
              const editable =
                job.status !== 'COMPLETED' && job.status !== 'CANCELLED'

              return (
                <div key={job.id} className="site-card" data-job-id={job.id}>
                  <div className="site-card-head">
                    <button
                      type="button"
                      className="site-title-btn"
                      onClick={() => buildingId && selectBuilding(buildingId)}
                    >
                      <strong>{job.title}</strong>
                    </button>
                    <span className="site-badge">
                      {JOB_STATUS_LABELS[job.status]}
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="site-meta">
                    <span>
                      {pct}% ({Math.floor(job.completedWork)}/{job.requiredWork}
                      )
                    </span>
                    <span>
                      Thợ: {counts.working} làm / {counts.assigned} gán /{' '}
                      {counts.desired} cần (tối đa {counts.max})
                    </span>
                  </div>
                  {job.blockedReason && (
                    <p className="mode-error">{job.blockedReason}</p>
                  )}
                  {editable && (
                    <div className="site-controls">
                      <select
                        aria-label={`Ưu tiên ${job.title}`}
                        value={job.priority}
                        onChange={(e) =>
                          changeJobPriority(
                            job.id,
                            e.target.value as JobPriority,
                          )
                        }
                      >
                        {PRIORITIES.map((p) => (
                          <option key={p} value={p}>
                            {JOB_PRIORITY_LABELS[p]}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={job.desiredWorkers <= 0}
                        onClick={() =>
                          changeJobWorkerLimit(job.id, job.desiredWorkers - 1)
                        }
                      >
                        − Thợ
                      </button>
                      <button
                        type="button"
                        disabled={job.desiredWorkers >= job.maxWorkers}
                        onClick={() =>
                          changeJobWorkerLimit(job.id, job.desiredWorkers + 1)
                        }
                      >
                        + Thợ
                      </button>
                      {siteId &&
                        (job.status === 'PAUSED' ? (
                          <button
                            type="button"
                            onClick={() => resumeSite(siteId)}
                          >
                            Tiếp tục
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => pauseSite(siteId)}
                          >
                            Tạm dừng
                          </button>
                        ))}
                      {buildingId && (
                        <button
                          type="button"
                          onClick={() => focusBuilding(buildingId)}
                        >
                          Tới vị trí
                        </button>
                      )}
                    </div>
                  )}
                  {assignments.length > 0 && (
                    <div className="villager-row-meta">
                      {assignments.map((a) => {
                        const v = village.villagers[a.villagerId]
                        const t = village.tasks[a.taskId]
                        if (!v) return null
                        return (
                          <button
                            key={a.id}
                            type="button"
                            className="ghost-btn"
                            onClick={() => selectVillager(v.id)}
                          >
                            {v.fullName} (
                            {t ? TASK_STATUS_LABELS[t.status] : ''})
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
            {filteredJobs.length === 0 && (
              <p>Chưa có công việc nào phù hợp bộ lọc.</p>
            )}
          </div>
        </>
      ) : (
        <div className="villager-list">
          <p className="temp-note">
            Bảng ưu tiên nhân lực: chỉ nhóm <strong>Xây dựng</strong> đang hoạt
            động ở Phase 3.3 (Khai thác, Nông nghiệp, Nấu bếp thuộc phase sau).
          </p>
          {villagers.map((v) => {
            const occ = registry.occupations.get(v.occupationId)
            const curJob = v.currentJobId ? village.jobs[v.currentJobId] : null
            const curTask = v.currentTaskId
              ? village.tasks[v.currentTaskId]
              : null
            const eff = curJob
              ? computeWorkerEfficiency(
                  v,
                  curJob,
                  jobDefinitions,
                  villagerTraits,
                  skillProgressionConfig,
                  jobSchedulerConfig,
                )
              : null

            return (
              <div key={v.id} className="villager-row" data-workforce-id={v.id}>
                <div className="villager-row-main">
                  <button
                    type="button"
                    className="site-title-btn"
                    onClick={() => selectVillager(v.id)}
                  >
                    <strong>{v.fullName}</strong> ({occ?.name ?? v.occupationId}{' '}
                    · XD Lv.{v.skills.construction.level})
                  </button>
                  <div className="villager-row-meta">
                    <span>{VILLAGER_STATE_LABELS[v.state]}</span>
                    <span>
                      {curJob
                        ? `${curJob.title} (${curTask ? TASK_STATUS_LABELS[curTask.status] : ''}${eff ? ` · ${eff.effectiveWorkRate.toFixed(2)}/t` : ''})`
                        : 'Đang chờ việc'}
                    </span>
                  </div>
                </div>
                <div className="villager-row-actions">
                  <label className="auto-toggle">
                    <input
                      type="checkbox"
                      checked={v.workPreference.automaticAssignment}
                      onChange={(e) =>
                        setVillagerAutoAssign(v.id, e.target.checked)
                      }
                    />{' '}
                    Tự động
                  </label>
                  <select
                    aria-label={`Ưu tiên xây dựng cho ${v.fullName}`}
                    value={v.workPreference.categoryPriorities.construction}
                    onChange={(e) =>
                      setVillagerCategoryPriority(
                        v.id,
                        'construction',
                        e.target.value as JobPriority,
                      )
                    }
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        XD: {JOB_PRIORITY_LABELS[p]}
                      </option>
                    ))}
                  </select>
                  {curJob ? (
                    <button
                      type="button"
                      onClick={() => unassignVillagerManual(v.id)}
                    >
                      Gỡ việc
                    </button>
                  ) : (
                    <select
                      aria-label={`Phân công thủ công cho ${v.fullName}`}
                      value=""
                      disabled={assignableJobs.length === 0}
                      onChange={(e) => {
                        if (e.target.value) {
                          assignVillagerManual(v.id, e.target.value)
                        }
                      }}
                    >
                      <option value="">Phân công...</option>
                      {assignableJobs.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.title}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
