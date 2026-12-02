import { useState } from 'react'
import {
  constructionConfig,
  jobDefinitions,
  jobSchedulerConfig,
  registry,
  skillProgressionConfig,
  villagerTraits,
} from '@langta/game-data'
import type { ConstructionPriority } from '@langta/shared'
import {
  calculateCancellationRefund,
  computeWorkerEfficiency,
  getConstructionProgress,
  getConstructionSiteByBuildingId,
  getJobAssignments,
  getJobByConstructionSiteId,
  getJobWorkerCounts,
  rotateFootprint,
} from '@langta/simulation'
import {
  CONSTRUCTION_PRIORITY_LABELS,
  CONSTRUCTION_STATUS_LABELS,
  TASK_STATUS_LABELS,
} from '../game/placementMessages'
import { useGameView } from '../game/bridge'

const CATEGORY_LABELS: Record<string, string> = {
  housing: 'Nhà ở',
  services: 'Sinh hoạt',
  agriculture: 'Nông nghiệp',
  extraction: 'Khai thác',
  production: 'Sản xuất',
  logistics: 'Lưu trữ & giao thương',
  culture: 'Văn hóa',
  technology: 'Công nghệ',
}

const STATUS_LABELS: Record<string, string> = {
  planned: 'Đã lên kế hoạch',
  under_construction: 'Đang thi công',
  completed: 'Hoàn thành',
  disabled: 'Tạm ngưng',
  demolished: 'Đã phá dỡ',
}

export function BuildingInspector() {
  const village = useGameView((s) => s.village)
  const selection = useGameView((s) => s.selection)
  const demolishConfirmId = useGameView((s) => s.demolishConfirmId)
  const cameraActions = useGameView((s) => s.cameraActions)
  const clearSelection = useGameView((s) => s.clearSelection)
  const selectVillager = useGameView((s) => s.selectVillager)
  const requestDemolish = useGameView((s) => s.requestDemolish)
  const confirmDemolish = useGameView((s) => s.confirmDemolish)
  const setSitePriority = useGameView((s) => s.setSitePriority)
  const changeJobWorkerLimit = useGameView((s) => s.changeJobWorkerLimit)
  const assignVillagerManual = useGameView((s) => s.assignVillagerManual)
  const unassignVillagerManual = useGameView((s) => s.unassignVillagerManual)
  const pauseSite = useGameView((s) => s.pauseSite)
  const resumeSite = useGameView((s) => s.resumeSite)
  const cancelSite = useGameView((s) => s.cancelSite)

  const [confirmCancelSiteId, setConfirmCancelSiteId] = useState<string | null>(
    null,
  )

  if (!village || selection?.kind !== 'building') return null
  const building = village.buildings[selection.instanceId]
  if (!building) return null
  const def = registry.buildings.get(building.definitionId)
  if (!def) return null

  const fp = rotateFootprint(def.footprint, building.rotation)
  const site =
    building.status !== 'completed'
      ? getConstructionSiteByBuildingId(village, building.id)
      : undefined

  const focusBuilding = () => {
    const tileSizePx = village.world.tileSizePx
    cameraActions?.focusWorldPoint({
      x: (building.x + fp.width / 2) * tileSizePx,
      y: (building.y + fp.height / 2) * tileSizePx,
    })
  }

  if (site && building.status !== 'completed') {
    const progress = getConstructionProgress(site)
    const job = getJobByConstructionSiteId(village, site.id)
    const counts = job
      ? getJobWorkerCounts(village, job.id)
      : {
          desired: site.workerCapacity,
          max: site.workerCapacity,
          assigned: 0,
          travelling: 0,
          working: 0,
        }
    const assignments = job ? getJobAssignments(village, job.id) : []

    let actualWorkRate = 0
    for (const a of assignments) {
      const t = village.tasks[a.taskId]
      const v = village.villagers[a.villagerId]
      if (t?.status === 'IN_PROGRESS' && v && job) {
        actualWorkRate += computeWorkerEfficiency(
          v,
          job,
          jobDefinitions,
          villagerTraits,
          skillProgressionConfig,
          jobSchedulerConfig,
        ).effectiveWorkRate
      }
    }

    const remainingWork = Math.max(0, site.requiredWork - site.completedWork)
    const etaTicks =
      actualWorkRate > 0 ? Math.ceil(remainingWork / actualWorkRate) : null
    const refundInfo = calculateCancellationRefund(site, constructionConfig)
    const confirmingCancel = confirmCancelSiteId === site.id

    const etaText =
      village.paused || village.gameSpeed === 0
        ? 'Game đang tạm dừng'
        : site.status === 'PAUSED'
          ? 'Công trường đang tạm dừng'
          : site.status === 'WAITING_MATERIALS'
            ? 'Đang chờ nguyên liệu'
            : etaTicks === null
              ? counts.travelling > 0
                ? 'Đang chờ thợ tới công trường'
                : 'Chưa có thợ thi công'
              : `~${etaTicks} phút game (${Math.ceil(etaTicks / Math.max(1, village.gameSpeed))}s thực)`

    const candidateVillagers = Object.values(village.villagers).filter(
      (v) => v.lifeStage === 'adult' && v.currentJobId !== job?.id,
    )

    return (
      <section aria-label="Chi tiết công trường">
        <div className="section-head">
          <h2>Công trường: {def.name}</h2>
          <button type="button" className="ghost-btn" onClick={clearSelection}>
            Bỏ chọn
          </button>
        </div>
        <div className="progress-track">
          <div
            className="progress-fill"
            style={{ width: `${progress.percent}%` }}
          />
        </div>
        <dl>
          <dt>Vị trí / Kích thước</dt>
          <dd>
            ({building.x}, {building.y}) · {fp.width} × {fp.height} ô
          </dd>
          <dt>Trạng thái</dt>
          <dd>{CONSTRUCTION_STATUS_LABELS[site.status]}</dd>
          <dt>Tiến độ</dt>
          <dd>
            {progress.percent}% ({Math.floor(site.completedWork)} /{' '}
            {site.requiredWork} công)
          </dd>
          <dt>Năng suất thực tế</dt>
          <dd>{actualWorkRate.toFixed(2)} công/tick</dd>
          <dt>Ước tính còn lại</dt>
          <dd>{etaText}</dd>
          <dt>Nhân công thực tế</dt>
          <dd>
            {counts.working} thi công · {counts.travelling} đang đi ·{' '}
            {counts.assigned}/{counts.desired} cần (tối đa {counts.max})
          </dd>
          <dt>Ưu tiên</dt>
          <dd>
            <select
              aria-label="Mức ưu tiên công trường"
              value={site.priority}
              onChange={(e) =>
                setSitePriority(site.id, e.target.value as ConstructionPriority)
              }
            >
              {(
                ['LOW', 'NORMAL', 'HIGH', 'URGENT'] as ConstructionPriority[]
              ).map((p) => (
                <option key={p} value={p}>
                  {CONSTRUCTION_PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
          </dd>
        </dl>

        {job && (
          <div className="materials-table">
            <strong>Thợ được phân công ({assignments.length})</strong>
            {assignments.length === 0 && (
              <div className="material-row">
                <span>Chưa có dân làng nhận công trường này.</span>
              </div>
            )}
            {assignments.map((a) => {
              const v = village.villagers[a.villagerId]
              const t = village.tasks[a.taskId]
              if (!v) return null
              const occ = registry.occupations.get(v.occupationId)
              const eff = computeWorkerEfficiency(
                v,
                job,
                jobDefinitions,
                villagerTraits,
                skillProgressionConfig,
                jobSchedulerConfig,
              )
              return (
                <div key={a.id} className="material-row">
                  <button
                    type="button"
                    className="site-title-btn"
                    onClick={() => selectVillager(v.id)}
                  >
                    {v.fullName} ({occ?.name ?? v.occupationId} · XD Lv.
                    {v.skills.construction.level})
                  </button>
                  <span>
                    {t ? TASK_STATUS_LABELS[t.status] : ''} ·{' '}
                    {eff.effectiveWorkRate.toFixed(2)}/t{' '}
                    <button
                      type="button"
                      className="ghost-btn"
                      onClick={() => unassignVillagerManual(v.id)}
                    >
                      Gỡ
                    </button>
                  </span>
                </div>
              )
            })}
          </div>
        )}

        <div className="materials-table">
          <strong>Nguyên liệu (cần / giữ / giao / dùng)</strong>
          {site.materials.map((m) => (
            <div key={m.resourceId} className="material-row">
              <span>
                {registry.resources.get(m.resourceId)?.name ?? m.resourceId}
              </span>
              <span>
                {m.required} / {m.reserved} / {m.delivered} / {m.consumed}
              </span>
            </div>
          ))}
        </div>

        <div className="inspector-actions">
          {job && (
            <>
              <button
                type="button"
                disabled={site.paused || counts.desired >= counts.max}
                onClick={() => changeJobWorkerLimit(job.id, counts.desired + 1)}
              >
                + Giới hạn thợ
              </button>
              <button
                type="button"
                disabled={site.paused || counts.desired <= 0}
                onClick={() => changeJobWorkerLimit(job.id, counts.desired - 1)}
              >
                − Giới hạn thợ
              </button>
              <select
                aria-label="Phân công thủ công vào công trường"
                value=""
                disabled={
                  site.paused ||
                  counts.assigned >= counts.desired ||
                  candidateVillagers.length === 0
                }
                onChange={(e) => {
                  if (e.target.value) {
                    assignVillagerManual(e.target.value, job.id)
                  }
                }}
              >
                <option value="">Phân công thợ...</option>
                {candidateVillagers.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.fullName} (XD Lv.{v.skills.construction.level})
                  </option>
                ))}
              </select>
            </>
          )}
          {site.status === 'PAUSED' ? (
            <button type="button" onClick={() => resumeSite(site.id)}>
              Tiếp tục xây
            </button>
          ) : (
            <button type="button" onClick={() => pauseSite(site.id)}>
              Tạm dừng xây
            </button>
          )}
          <button type="button" onClick={focusBuilding}>
            Tập trung camera
          </button>
          {!confirmingCancel ? (
            <button
              type="button"
              className="danger-btn"
              onClick={() => setConfirmCancelSiteId(site.id)}
            >
              Hủy xây dựng
            </button>
          ) : (
            <div className="confirm-box">
              <span>
                Hoàn trả dự kiến:{' '}
                {Object.entries(refundInfo.refunded).length > 0
                  ? Object.entries(refundInfo.refunded)
                      .map(
                        ([id, amt]) =>
                          `${registry.resources.get(id)?.name ?? id} +${amt}`,
                      )
                      .join(', ')
                  : '0 (đã tiêu hao toàn bộ)'}
              </span>
              <div className="switches">
                <button
                  type="button"
                  className="danger-btn"
                  onClick={() => {
                    cancelSite(site.id)
                    setConfirmCancelSiteId(null)
                  }}
                >
                  Xác nhận hủy
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmCancelSiteId(null)}
                >
                  Giữ lại
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    )
  }

  const confirming = demolishConfirmId === building.id
  const hdThumbSrc =
    building.definitionId === 'straw_house' ||
    building.definitionId === 'storehouse'
      ? `/assets/buildings/building_${building.definitionId}.webp`
      : null

  return (
    <section aria-label="Thông tin công trình">
      <div className="section-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {hdThumbSrc && (
            <img
              src={hdThumbSrc}
              alt={def.name}
              width={48}
              height={48}
              style={{
                objectFit: 'contain',
                borderRadius: '8px',
                background: 'rgba(126, 168, 68, 0.14)',
                padding: '2px',
              }}
            />
          )}
          <h2>{def.name}</h2>
        </div>
        <button type="button" className="ghost-btn" onClick={clearSelection}>
          Bỏ chọn
        </button>
      </div>
      <p className="inspector-desc">{def.description}</p>
      <dl>
        <dt>Nhóm</dt>
        <dd>{CATEGORY_LABELS[def.category] ?? def.category}</dd>
        <dt>Cấp công trình</dt>
        <dd>{building.level}</dd>
        <dt>Vị trí</dt>
        <dd>
          ({building.x}, {building.y})
        </dd>
        <dt>Góc xoay</dt>
        <dd>{building.rotation}°</dd>
        <dt>Kích thước</dt>
        <dd>
          {fp.width} × {fp.height} ô
        </dd>
        <dt>Trạng thái</dt>
        <dd>{STATUS_LABELS[building.status] ?? building.status}</dd>
        {def.housingCapacity > 0 && (
          <>
            <dt>Sức chứa nhà ở</dt>
            <dd>{def.housingCapacity} người</dd>
          </>
        )}
        {def.storageCapacity > 0 && (
          <>
            <dt>Sức chứa kho</dt>
            <dd>{def.storageCapacity} đơn vị</dd>
          </>
        )}
        {def.workerCapacity > 0 && (
          <>
            <dt>Vị trí lao động</dt>
            <dd>{def.workerCapacity} (chưa hoạt động)</dd>
          </>
        )}
        <dt>Chi phí xây</dt>
        <dd>
          {def.constructionCost
            .map(
              (c) =>
                `${registry.resources.get(c.resourceId)?.name ?? c.resourceId} ${c.amount}`,
            )
            .join(', ')}
        </dd>
        <dt>Ô nhiễm</dt>
        <dd>{def.pollution}</dd>
        <dt>Giá trị văn hóa</dt>
        <dd>{def.culturalValue}</dd>
      </dl>

      <div className="inspector-actions">
        <button type="button" onClick={focusBuilding}>
          Tập trung camera
        </button>
        {!confirming ? (
          <button
            type="button"
            className="danger-btn"
            onClick={() => requestDemolish(building.id)}
          >
            Phá dỡ
          </button>
        ) : (
          <div className="confirm-box">
            <span>Xác nhận phá dỡ (không hoàn tài nguyên)?</span>
            <div className="switches">
              <button
                type="button"
                className="danger-btn"
                onClick={confirmDemolish}
              >
                Xác nhận phá
              </button>
              <button type="button" onClick={() => requestDemolish(null)}>
                Giữ lại
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
