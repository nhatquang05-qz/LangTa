import { useState } from 'react'
import { constructionConfig, registry } from '@langta/game-data'
import type { ConstructionPriority } from '@langta/shared'
import {
  calculateCancellationRefund,
  estimateRemainingTicks,
  getAvailableWorkforce,
  getConstructionProgress,
  getConstructionSiteByBuildingId,
  rotateFootprint,
} from '@langta/simulation'
import {
  CONSTRUCTION_PRIORITY_LABELS,
  CONSTRUCTION_STATUS_LABELS,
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
  const requestDemolish = useGameView((s) => s.requestDemolish)
  const confirmDemolish = useGameView((s) => s.confirmDemolish)
  const assignSiteWorkers = useGameView((s) => s.assignSiteWorkers)
  const setSitePriority = useGameView((s) => s.setSitePriority)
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
    const availablePool = getAvailableWorkforce(village)
    const etaTicks = estimateRemainingTicks(site, constructionConfig)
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
              ? 'Cần phân bổ nhân công'
              : `~${etaTicks} phút game (${Math.ceil(etaTicks / Math.max(1, village.gameSpeed))}s thực)`

    return (
      <section aria-label="Chi tiết công trường">
        <div className="section-head">
          <h2>Công trường: {def.name}</h2>
          <button type="button" className="ghost-btn" onClick={clearSelection}>
            Bỏ chọn
          </button>
        </div>
        <p className="temp-note">
          Nhân công mô phỏng tạm thời · chưa có NPC di chuyển thực tế.
        </p>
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
            {progress.percent}% ({site.completedWork} / {site.requiredWork}{' '}
            công)
          </dd>
          <dt>Ước tính còn lại</dt>
          <dd>{etaText}</dd>
          <dt>Nhân công mô phỏng</dt>
          <dd>
            {site.assignedWorkers} / {site.workerCapacity} (trống:{' '}
            {availablePool})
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
          <button
            type="button"
            disabled={
              site.paused ||
              site.assignedWorkers >= site.workerCapacity ||
              availablePool <= 0
            }
            onClick={() => assignSiteWorkers(site.id, site.assignedWorkers + 1)}
          >
            + Nhân công
          </button>
          <button
            type="button"
            disabled={site.paused || site.assignedWorkers <= 0}
            onClick={() => assignSiteWorkers(site.id, site.assignedWorkers - 1)}
          >
            − Nhân công
          </button>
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

  return (
    <section aria-label="Thông tin công trình">
      <div className="section-head">
        <h2>{def.name}</h2>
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
