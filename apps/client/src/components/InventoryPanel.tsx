import { useState } from 'react'
import { catalogs, registry } from '@langta/game-data'
import {
  findStoragesHoldingResource,
  getGlobalResourceSummary,
  getInventoryUsedCapacity,
  getStorageInventories,
  getTotalStorageUsage,
} from '@langta/simulation'
import { useGameView } from '../game/bridge'

const CATEGORY_LABELS: Record<string, string> = {
  ALL: 'Tất cả',
  material: 'Vật liệu',
  food: 'Lương thực',
  crop: 'Nông sản',
  fuel: 'Nhiên liệu',
  feed: 'Thức ăn CN',
  goods: 'Thành phẩm',
  ledger: 'Sổ cái',
}

export function InventoryPanel() {
  const open = useGameView((s) => s.activePanel === 'inventoryPanel')
  const village = useGameView((s) => s.village)
  const toggleInventoryPanel = useGameView((s) => s.toggleInventoryPanel)
  const selectBuilding = useGameView((s) => s.selectBuilding)
  const updateStoragePriority = useGameView((s) => s.updateStoragePriority)

  const [category, setCategory] = useState('ALL')
  const [selectedResourceId, setSelectedResourceId] = useState<string | null>(
    null,
  )

  if (!open || !village) return null

  const usage = getTotalStorageUsage(village)
  const summary = getGlobalResourceSummary(village, catalogs.resources).filter(
    (item) => {
      if (item.total <= 0 && item.available <= 0) return false
      if (category === 'ALL') return true
      const def = registry.resources.get(item.resourceId)
      return def?.category === category
    },
  )
  const storages = getStorageInventories(village)
  const holders = selectedResourceId
    ? findStoragesHoldingResource(village, selectedResourceId)
    : []

  return (
    <section
      className="villager-panel"
      aria-label="Quản lý kho chứa và tài nguyên"
    >
      <div className="section-head">
        <h2>Kho chứa &amp; Tài nguyên</h2>
        <button
          type="button"
          className="ghost-btn"
          onClick={toggleInventoryPanel}
        >
          Đóng
        </button>
      </div>

      <div className="villager-summary-bar">
        <span>
          Sức chứa kho: {usage.used} / {usage.capacity} (còn {usage.remaining})
        </span>
        {usage.remaining <= 0 && (
          <span className="mode-error">Kho đã đầy!</span>
        )}
      </div>

      <div className="category-tabs">
        {Object.entries(CATEGORY_LABELS).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={category === id ? 'tab active' : 'tab'}
            onClick={() => setCategory(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="villager-list">
        {summary.map((item) => {
          const def = registry.resources.get(item.resourceId)
          return (
            <div
              key={item.resourceId}
              className="villager-row"
              data-resource-id={item.resourceId}
            >
              <div className="villager-row-main">
                <button
                  type="button"
                  className="site-title-btn"
                  onClick={() =>
                    setSelectedResourceId(
                      selectedResourceId === item.resourceId
                        ? null
                        : item.resourceId,
                    )
                  }
                >
                  <strong>{def?.name ?? item.resourceId}</strong>
                </button>
                <div className="villager-row-meta">
                  <span>Tổng: {item.total}</span>
                  <span>Khả dụng: {item.available}</span>
                  {item.reserved > 0 && <span>Giữ chỗ: {item.reserved}</span>}
                  {item.inTransit > 0 && (
                    <span>Đang chở: {item.inTransit}</span>
                  )}
                </div>
              </div>
            </div>
          )
        })}
        {summary.length === 0 && <p>Không có tài nguyên trong nhóm này.</p>}
      </div>

      {selectedResourceId && (
        <div className="inspector-block">
          <strong>
            Kho chứa{' '}
            {registry.resources.get(selectedResourceId)?.name ??
              selectedResourceId}
          </strong>
          {holders.length === 0 ? (
            <p>Không nằm trong kho vật lý (tài khoản sổ cái hoặc bằng 0).</p>
          ) : (
            holders.map((h) => {
              const b = village.buildings[h.buildingId]
              const bDef = b ? registry.buildings.get(b.definitionId) : null
              return (
                <div key={h.buildingId} className="material-row">
                  <button
                    type="button"
                    className="site-title-btn"
                    onClick={() => selectBuilding(h.buildingId)}
                  >
                    {bDef?.name ?? h.buildingId} ({b?.x},{b?.y})
                  </button>
                  <span>
                    {h.quantity} (giữ: {h.reserved})
                  </span>
                </div>
              )
            })
          )}
        </div>
      )}

      <div className="inspector-block">
        <strong>Danh sách kho ({storages.length})</strong>
        {storages.map((inv) => {
          const b = village.buildings[inv.ownerId]
          const bDef = b ? registry.buildings.get(b.definitionId) : null
          const used = getInventoryUsedCapacity(inv)
          return (
            <div key={inv.id} className="material-row">
              <button
                type="button"
                className="site-title-btn"
                onClick={() => selectBuilding(inv.ownerId)}
              >
                {bDef?.name ?? inv.ownerId} ({used}/{inv.capacity})
              </button>
              <label>
                Ưu tiên:{' '}
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={inv.priority}
                  style={{ width: '48px' }}
                  onChange={(e) =>
                    updateStoragePriority(inv.ownerId, Number(e.target.value))
                  }
                />
              </label>
            </div>
          )
        })}
      </div>
    </section>
  )
}
