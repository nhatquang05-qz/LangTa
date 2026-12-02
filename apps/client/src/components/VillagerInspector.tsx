import {
  catalogs,
  jobDefinitions,
  jobSchedulerConfig,
  lifeStages,
  needThresholds,
  registry,
  skillProgressionConfig,
  villagerSkills,
  villagerTraits,
} from '@langta/game-data'
import type { JobPriority, NeedKey, VillagerAppearance } from '@langta/shared'
import {
  computeWorkerEfficiency,
  getAvailableJobs,
  getHomeResidents,
  getLifeStageDefinition,
  getNeedWarningLevel,
  getSkillProgress,
  rotateFootprint,
} from '@langta/simulation'
import {
  FACING_LABELS,
  JOB_PRIORITY_LABELS,
  MOVEMENT_STATUS_LABELS,
  TASK_STATUS_LABELS,
  VILLAGER_STATE_LABELS,
} from '../game/placementMessages'
import { useGameView } from '../game/bridge'

const traitMap = new Map(villagerTraits.map((t) => [t.id, t]))

const NEED_LABELS: { key: NeedKey; label: string }[] = [
  { key: 'health', label: 'Sức khỏe' },
  { key: 'hunger', label: 'Độ no' },
  { key: 'thirst', label: 'Độ đủ nước' },
  { key: 'energy', label: 'Thể lực' },
  { key: 'happiness', label: 'Hạnh phúc' },
  { key: 'hygiene', label: 'Vệ sinh' },
  { key: 'social', label: 'Giao tiếp' },
]

export function VillagerPortrait({
  appearance,
  size = 44,
}: {
  appearance: VillagerAppearance
  size?: number
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className="villager-portrait"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="6" fill="#e9e6d3" />
      <rect
        x="7"
        y="20"
        width="18"
        height="12"
        rx="4"
        fill={appearance.clothingColor}
      />
      <circle cx="16" cy="14" r="6" fill={appearance.skinTone} />
      {appearance.headwear === 'non_la' ? (
        <polygon
          points="4,12 28,12 16,3"
          fill="#e5d093"
          stroke="#9b8248"
          strokeWidth="1"
        />
      ) : (
        <path d="M10 13 C10 8, 22 8, 22 13 Z" fill={appearance.hairColor} />
      )}
      <circle cx="13.8" cy="14.5" r="0.9" fill="#1f1a17" />
      <circle cx="18.2" cy="14.5" r="0.9" fill="#1f1a17" />
    </svg>
  )
}

export function VillagerInspector() {
  const village = useGameView((s) => s.village)
  const selection = useGameView((s) => s.selection)
  const inputMode = useGameView((s) => s.inputMode)
  const moveTargetVillagerId = useGameView((s) => s.moveTargetVillagerId)
  const debugPaths = useGameView((s) => s.debugPaths)
  const cameraActions = useGameView((s) => s.cameraActions)
  const clearSelection = useGameView((s) => s.clearSelection)
  const changeOccupation = useGameView((s) => s.changeOccupation)
  const assignHome = useGameView((s) => s.assignHome)
  const assignVillagerManual = useGameView((s) => s.assignVillagerManual)
  const unassignVillagerManual = useGameView((s) => s.unassignVillagerManual)
  const setVillagerAutoAssign = useGameView((s) => s.setVillagerAutoAssign)
  const setVillagerCategoryPriority = useGameView(
    (s) => s.setVillagerCategoryPriority,
  )
  const startMoveTarget = useGameView((s) => s.startMoveTarget)
  const cancelVillagerMovement = useGameView((s) => s.cancelVillagerMovement)
  const toggleDebugPaths = useGameView((s) => s.toggleDebugPaths)

  if (!village || selection?.kind !== 'villager') return null
  const villager = village.villagers[selection.villagerId]
  if (!villager) return null

  const occ = registry.occupations.get(villager.occupationId)
  const stageDef = getLifeStageDefinition(villager.lifeStage, lifeStages)
  const homeBuilding = villager.homeBuildingId
    ? village.buildings[villager.homeBuildingId]
    : null
  const homeDef = homeBuilding
    ? registry.buildings.get(homeBuilding.definitionId)
    : null
  const homeResidents = homeBuilding
    ? getHomeResidents(village, homeBuilding.id)
    : []

  const completedHomes = Object.values(village.buildings)
    .filter((b) => {
      if (b.status !== 'completed') return false
      return (registry.buildings.get(b.definitionId)?.housingCapacity ?? 0) > 0
    })
    .sort((a, b) => a.id.localeCompare(b.id))

  const focusVillager = () => {
    const tileSizePx = village.world.tileSizePx
    cameraActions?.focusWorldPoint({
      x: (villager.movement.logicalPosition.x + 0.5) * tileSizePx,
      y: (villager.movement.logicalPosition.y + 0.5) * tileSizePx,
    })
  }

  const curJob = villager.currentJobId
    ? village.jobs[villager.currentJobId]
    : null
  const curTask = villager.currentTaskId
    ? village.tasks[villager.currentTaskId]
    : null
  const workplaceBuilding = villager.workplaceBuildingId
    ? village.buildings[villager.workplaceBuildingId]
    : null
  const workplaceDef = workplaceBuilding
    ? registry.buildings.get(workplaceBuilding.definitionId)
    : null
  const workEfficiency = curJob
    ? computeWorkerEfficiency(
        villager,
        curJob,
        jobDefinitions,
        villagerTraits,
        skillProgressionConfig,
        jobSchedulerConfig,
      )
    : null
  const availableJobs = getAvailableJobs(village)

  const focusWorkplace = () => {
    if (!workplaceBuilding || !workplaceDef) return
    const fp = rotateFootprint(
      workplaceDef.footprint,
      workplaceBuilding.rotation,
    )
    const tileSizePx = village.world.tileSizePx
    cameraActions?.focusWorldPoint({
      x: (workplaceBuilding.x + fp.width / 2) * tileSizePx,
      y: (workplaceBuilding.y + fp.height / 2) * tileSizePx,
    })
  }

  const m = villager.movement
  const remainingWaypoints = Math.max(0, m.path.length - m.waypointIndex)
  const isSelectingMoveTarget =
    inputMode === 'move_target' && moveTargetVillagerId === villager.id
  const canCancelMove =
    m.status === 'MOVING' ||
    m.status === 'BLOCKED' ||
    m.status === 'PATH_PENDING'

  return (
    <section aria-label="Thông tin dân làng" className="villager-inspector">
      <div className="section-head">
        <h2>{villager.fullName}</h2>
        <button type="button" className="ghost-btn" onClick={clearSelection}>
          Đóng
        </button>
      </div>

      <div className="villager-hero">
        <VillagerPortrait appearance={villager.appearance} size={48} />
        <div className="villager-hero-meta">
          <span>
            {villager.age} tuổi · {villager.gender === 'male' ? 'Nam' : 'Nữ'} ·{' '}
            {stageDef?.name ?? villager.lifeStage}
          </span>
          <span>
            {occ?.name ?? villager.occupationId} (cấp {villager.occupationLevel}
            )
          </span>
          <div className="trait-row">
            {villager.traits.map((id) => {
              const t = traitMap.get(id)
              return (
                <span
                  key={id}
                  className={`trait-badge ${t?.category ?? 'positive'}`}
                  title={t?.description ?? id}
                >
                  {t?.name ?? id}
                </span>
              )
            })}
          </div>
        </div>
      </div>

      <div className="inspector-block">
        <strong>Nhu cầu cá nhân (cập nhật theo nhịp ngày)</strong>
        {(() => {
          const inv = village.inventories[`inv_villager_${villager.id}`]
          const carried = inv
            ? Object.entries(inv.items).filter(([, qty]) => qty > 0)
            : []
          if (carried.length === 0) return null
          return (
            <div className="hint" style={{ marginBottom: '0.25rem' }}>
              Đang khuân:{' '}
              {carried
                .map(
                  ([resId, qty]) =>
                    `${registry.resources.get(resId)?.name ?? resId} ×${qty}`,
                )
                .join(', ')}
            </div>
          )
        })()}
        <div className="needs-grid">
          {NEED_LABELS.map(({ key, label }) => {
            const val = villager.needs[key]
            const warn = getNeedWarningLevel(val, needThresholds)
            return (
              <div key={key} className="need-row">
                <span>{label}</span>
                <div className="progress-track">
                  <div
                    className={`progress-fill warn-${warn}`}
                    style={{ width: `${val}%` }}
                  />
                </div>
                <span className="need-val">{val}</span>
              </div>
            )
          })}
        </div>
      </div>

      <div className="inspector-block">
        <strong>Công việc & Nhà ở</strong>
        <dl>
          <dt>Nghề nghiệp</dt>
          <dd>
            <select
              aria-label="Đổi nghề nghiệp"
              value={villager.occupationId}
              onChange={(e) => changeOccupation(villager.id, e.target.value)}
            >
              {catalogs.occupations.map((o) => {
                const locked =
                  o.tier !== 'mvp' ||
                  o.unlock.villageLevel > village.villageLevel
                return (
                  <option key={o.id} value={o.id} disabled={locked}>
                    {o.name}
                    {o.tier !== 'mvp'
                      ? ' (Coming Soon)'
                      : o.unlock.villageLevel > village.villageLevel
                        ? ` (Cấp ${o.unlock.villageLevel})`
                        : ''}
                  </option>
                )
              })}
            </select>
          </dd>
          <dt>Nơi làm việc</dt>
          <dd>
            {workplaceBuilding && workplaceDef
              ? `${workplaceDef.name} (${workplaceBuilding.x}, ${workplaceBuilding.y})`
              : 'Chưa phân công'}
          </dd>
          <dt>Công việc hiện tại</dt>
          <dd>
            {curJob
              ? `${curJob.title} (${curTask ? TASK_STATUS_LABELS[curTask.status] : ''})`
              : 'Đang chờ việc'}
          </dd>
          <dt>Hiệu suất lao động</dt>
          <dd>
            {workEfficiency
              ? `${workEfficiency.effectiveWorkRate.toFixed(2)} công/tick`
              : '—'}
          </dd>
          <dt>Tự động nhận việc</dt>
          <dd>
            <label>
              <input
                type="checkbox"
                checked={villager.workPreference.automaticAssignment}
                onChange={(e) =>
                  setVillagerAutoAssign(villager.id, e.target.checked)
                }
              />{' '}
              {villager.workPreference.automaticAssignment
                ? 'Bật'
                : 'Tắt (thủ công)'}
            </label>
          </dd>
          <dt>Ưu tiên xây dựng</dt>
          <dd>
            <select
              aria-label="Ưu tiên xây dựng cá nhân"
              value={villager.workPreference.categoryPriorities.construction}
              onChange={(e) =>
                setVillagerCategoryPriority(
                  villager.id,
                  'construction',
                  e.target.value as JobPriority,
                )
              }
            >
              {(
                ['DISABLED', 'LOW', 'NORMAL', 'HIGH', 'URGENT'] as JobPriority[]
              ).map((p) => (
                <option key={p} value={p}>
                  {JOB_PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
          </dd>
          <dt>Phân công thủ công</dt>
          <dd>
            {curJob ? (
              <div className="switches">
                <button
                  type="button"
                  onClick={() => unassignVillagerManual(villager.id)}
                >
                  Gỡ công việc
                </button>
                {workplaceBuilding && (
                  <button type="button" onClick={focusWorkplace}>
                    Tới nơi làm
                  </button>
                )}
              </div>
            ) : (
              <select
                aria-label="Giao công việc thủ công"
                value=""
                disabled={availableJobs.length === 0}
                onChange={(e) => {
                  if (e.target.value) {
                    assignVillagerManual(villager.id, e.target.value)
                  }
                }}
              >
                <option value="">
                  {availableJobs.length > 0
                    ? 'Chọn công việc...'
                    : 'Chưa có công việc mở'}
                </option>
                {availableJobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title}
                  </option>
                ))}
              </select>
            )}
          </dd>
          <dt>Trạng thái</dt>
          <dd>
            {VILLAGER_STATE_LABELS[villager.state]} ({villager.state})
          </dd>
          <dt>Nhà ở</dt>
          <dd>
            <select
              aria-label="Đổi nhà ở"
              value={villager.homeBuildingId ?? ''}
              onChange={(e) =>
                assignHome(
                  villager.id,
                  e.target.value === '' ? null : e.target.value,
                )
              }
            >
              <option value="">Chưa có nhà</option>
              {completedHomes.map((h) => {
                const d = registry.buildings.get(h.definitionId)
                const resCount = getHomeResidents(village, h.id).length
                const cap = d?.housingCapacity ?? 0
                const full = resCount >= cap && villager.homeBuildingId !== h.id
                return (
                  <option key={h.id} value={h.id} disabled={full}>
                    {d?.name ?? h.definitionId} ({h.x},{h.y}) · {resCount}/{cap}
                    {full ? ' (Đầy)' : ''}
                  </option>
                )
              })}
            </select>
          </dd>
          <dt>Tình trạng cư trú</dt>
          <dd>
            {homeBuilding && homeDef
              ? `${homeDef.name} (${homeResidents.length}/${homeDef.housingCapacity})`
              : 'Chưa có nhà'}
          </dd>
        </dl>
      </div>

      <div className="inspector-block">
        <strong>Kỹ năng (12 kỹ năng)</strong>
        <div className="skills-list">
          {villagerSkills.map((def) => {
            const rec = villager.skills[def.id]
            const prog = getSkillProgress(rec, skillProgressionConfig)
            return (
              <div key={def.id} className="skill-row">
                <span>
                  {def.name} · Lv.{prog.level}
                </span>
                <span className="skill-exp">
                  {prog.nextLevelExp > 0
                    ? `${prog.experience}/${prog.nextLevelExp}`
                    : 'MAX'}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      <div className="inspector-block">
        <strong>Di chuyển &amp; Tìm đường (Dev)</strong>
        <dl>
          <dt>Ô hiện tại</dt>
          <dd>
            ({m.currentTile.x}, {m.currentTile.y})
          </dd>
          <dt>Tọa độ logic</dt>
          <dd>
            ({m.logicalPosition.x.toFixed(2)}, {m.logicalPosition.y.toFixed(2)})
          </dd>
          <dt>Trạng thái di chuyển</dt>
          <dd>
            {MOVEMENT_STATUS_LABELS[m.status]} ({m.status})
          </dd>
          <dt>Hướng mặt</dt>
          <dd>
            {FACING_LABELS[m.facing]} ({m.facing})
          </dd>
          <dt>Tốc độ hiệu dụng</dt>
          <dd>{m.effectiveSpeed.toFixed(2)} ô/tick</dd>
          <dt>Ô đích</dt>
          <dd>
            {m.targetTile
              ? `(${m.targetTile.x}, ${m.targetTile.y})`
              : 'Chưa có đích'}
          </dd>
          <dt>Waypoint còn lại</dt>
          <dd>{remainingWaypoints}</dd>
          <dt>Lệnh di chuyển</dt>
          <dd>{m.commandId ?? 'Không có'}</dd>
          {m.failureReason && (
            <>
              <dt>Lý do lỗi</dt>
              <dd className="mode-error">{m.failureReason}</dd>
            </>
          )}
        </dl>
      </div>

      <div className="inspector-actions">
        <button
          type="button"
          aria-pressed={isSelectingMoveTarget}
          onClick={() => startMoveTarget(villager.id)}
        >
          {isSelectingMoveTarget
            ? 'Đang chọn ô đích...'
            : 'Di chuyển tới (Dev)'}
        </button>
        <button
          type="button"
          disabled={!canCancelMove}
          onClick={() => cancelVillagerMovement(villager.id)}
        >
          Hủy di chuyển
        </button>
        <button
          type="button"
          aria-pressed={debugPaths}
          onClick={toggleDebugPaths}
        >
          {debugPaths ? 'Ẩn đường đi' : 'Hiện đường đi'}
        </button>
        <button type="button" onClick={focusVillager}>
          Tập trung camera
        </button>
      </div>
    </section>
  )
}
