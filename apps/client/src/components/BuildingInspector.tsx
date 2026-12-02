import { registry } from '@langta/game-data'
import { rotateFootprint } from '@langta/simulation'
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

  if (!village || selection?.kind !== 'building') return null
  const building = village.buildings[selection.instanceId]
  if (!building) return null
  const def = registry.buildings.get(building.definitionId)
  if (!def) return null

  const fp = rotateFootprint(def.footprint, building.rotation)
  const confirming = demolishConfirmId === building.id

  const focusBuilding = () => {
    const tileSizePx = village.world.tileSizePx
    cameraActions?.focusWorldPoint({
      x: (building.x + fp.width / 2) * tileSizePx,
      y: (building.y + fp.height / 2) * tileSizePx,
    })
  }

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
