import { useState } from 'react'
import { catalogs, registry } from '@langta/game-data'
import type { ProductionMode } from '@langta/shared'
import { getLogisticsSummary } from '@langta/simulation'
import { useGameView } from '../game/bridge'

type EconomyTab = 'logistics' | 'farming' | 'production'

const FARM_STATE_LABELS: Record<string, string> = {
  EMPTY: 'Đất trống',
  PREPARING_SOIL: 'Làm đất',
  READY_TO_PLANT: 'Sẵn sàng gieo',
  WAITING_SEEDS: 'Thiếu hạt giống',
  PLANTED: 'Đã gieo',
  GROWING: 'Đang lớn',
  READY_TO_HARVEST: 'Chín · chờ gặt',
  HARVESTING: 'Đang thu hoạch',
  HARVESTED: 'Đã gặt',
}

const PROD_STATUS_LABELS: Record<string, string> = {
  WAITING_ORDER: 'Chờ lệnh',
  WAITING_MATERIALS: 'Thiếu nguyên liệu',
  IN_PRODUCTION: 'Đang sản xuất',
  OUTPUT_FULL: 'Đầy kho xuất',
  PAUSED: 'Tạm dừng',
}

export function EconomyPanel() {
  const open = useGameView((s) => s.economyPanelOpen)
  const village = useGameView((s) => s.village)
  const selection = useGameView((s) => s.selection)
  const toggleEconomyPanel = useGameView((s) => s.toggleEconomyPanel)
  const setFarmCropAction = useGameView((s) => s.setFarmCropAction)
  const setFarmAutoReplantAction = useGameView(
    (s) => s.setFarmAutoReplantAction,
  )
  const setFarmPausedAction = useGameView((s) => s.setFarmPausedAction)
  const setProductionOrderAction = useGameView(
    (s) => s.setProductionOrderAction,
  )
  const setProductionPausedAction = useGameView(
    (s) => s.setProductionPausedAction,
  )
  const terraformTileAction = useGameView((s) => s.terraformTileAction)
  const stockPondAction = useGameView((s) => s.stockPondAction)
  const acquireAnimalAction = useGameView((s) => s.acquireAnimalAction)

  const [tab, setTab] = useState<EconomyTab>('logistics')
  const [prodMode, setProdMode] = useState<ProductionMode>('REPEAT')
  const [prodTarget, setProdTarget] = useState(5)

  if (!open || !village) return null

  const logSummary = getLogisticsSummary(village)
  const activeTransports = Object.values(village.transportRequests).filter(
    (r) =>
      r.status === 'PENDING' ||
      r.status === 'RESERVED' ||
      r.status === 'ASSIGNED' ||
      r.status === 'MOVING_TO_SOURCE' ||
      r.status === 'PICKING_UP' ||
      r.status === 'MOVING_TO_DESTINATION' ||
      r.status === 'DELIVERING',
  )
  const farms = Object.values(village.farms)
  const ponds = Object.values(village.ponds)
  const enclosures = Object.values(village.enclosures)
  const productions = Object.values(village.productions)
  const selectedTile = selection?.kind === 'tile' ? selection.tile : null

  return (
    <section
      aria-label="Kinh tế và vận chuyển"
      className="economy-panel"
      data-testid="economy-panel"
    >
      <div className="section-head">
        <h2>Kinh tế & Vận chuyển</h2>
        <button
          type="button"
          className="ghost-btn"
          onClick={toggleEconomyPanel}
        >
          Đóng
        </button>
      </div>

      <div className="switches" style={{ marginBottom: '0.5rem' }}>
        <button
          type="button"
          aria-pressed={tab === 'logistics'}
          onClick={() => setTab('logistics')}
        >
          Vận chuyển ({logSummary.pending + logSummary.active})
        </button>
        <button
          type="button"
          aria-pressed={tab === 'farming'}
          onClick={() => setTab('farming')}
        >
          Nông & Chăn nuôi ({farms.length + ponds.length + enclosures.length})
        </button>
        <button
          type="button"
          aria-pressed={tab === 'production'}
          onClick={() => setTab('production')}
        >
          Sản xuất ({productions.length})
        </button>
      </div>

      {tab === 'logistics' && (
        <div>
          <dl>
            <dt>Đang chờ vận chuyển</dt>
            <dd>{logSummary.pending}</dd>
            <dt>Đang giao hàng</dt>
            <dd>{logSummary.active}</dd>
            <dt>Đã hoàn thành</dt>
            <dd>{logSummary.completed}</dd>
            <dt>Hàng trên mặt đất</dt>
            <dd>{Object.keys(village.resourceDrops).length}</dd>
          </dl>
          {activeTransports.length === 0 ? (
            <p className="hint">
              Hiện không có chuyến vận chuyển nào đang chờ.
            </p>
          ) : (
            <ul className="compact-list">
              {activeTransports.slice(0, 8).map((req) => {
                const resName =
                  registry.resources.get(req.resourceId)?.name ?? req.resourceId
                const carrier = req.assignedVillagerId
                  ? village.villagers[req.assignedVillagerId]?.fullName
                  : 'Chờ người khuân'
                return (
                  <li key={req.id}>
                    <strong>
                      {resName} ×{req.quantity}
                    </strong>{' '}
                    · {req.status} · {carrier}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}

      {tab === 'farming' && (
        <div>
          {selectedTile && (
            <div className="inspector-block">
              <strong>
                Cải tạo ô ({selectedTile.x}, {selectedTile.y})
              </strong>
              <div className="switches">
                <button
                  type="button"
                  onClick={() => terraformTileAction('dig_pond', selectedTile)}
                >
                  Đào ao
                </button>
                <button
                  type="button"
                  onClick={() => terraformTileAction('fill_pond', selectedTile)}
                >
                  Lấp ao
                </button>
                <button
                  type="button"
                  onClick={() =>
                    terraformTileAction('build_dirt_road', selectedTile)
                  }
                >
                  Đường đất
                </button>
              </div>
            </div>
          )}

          <strong>Ruộng & Vườn ({farms.length})</strong>
          {farms.length === 0 ? (
            <p className="hint">
              Xây Ruộng lúa hoặc Vườn rau để bắt đầu canh tác.
            </p>
          ) : (
            farms.map((farm) => {
              const b = village.buildings[farm.buildingId]
              const bName = b
                ? (registry.buildings.get(b.definitionId)?.name ??
                  b.definitionId)
                : farm.buildingId
              return (
                <div key={farm.id} className="inspector-block">
                  <div>
                    <strong>{bName}</strong> ·{' '}
                    {FARM_STATE_LABELS[farm.state] ?? farm.state} (
                    {Math.round(farm.growthProgress * 100)}%)
                  </div>
                  <div className="hint">
                    Ẩm: {Math.round(farm.soilMoisture)}% · Màu mỡ:{' '}
                    {Math.round(farm.soilFertility)}% · Đã gặt:{' '}
                    {farm.totalHarvests}
                  </div>
                  <div className="switches">
                    <select
                      aria-label={`Cây trồng ${farm.id}`}
                      value={farm.cropId}
                      onChange={(e) =>
                        setFarmCropAction(farm.id, e.target.value)
                      }
                    >
                      {catalogs.crops.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setFarmAutoReplantAction(farm.id, !farm.autoReplant)
                      }
                    >
                      {farm.autoReplant ? 'Tự gieo: Bật' : 'Tự gieo: Tắt'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFarmPausedAction(farm.id, !farm.paused)}
                    >
                      {farm.paused ? 'Tiếp tục' : 'Tạm dừng'}
                    </button>
                  </div>
                </div>
              )
            })
          )}

          <strong>Ao cá ({ponds.length})</strong>
          {ponds.map((pond) => (
            <div key={pond.id} className="inspector-block">
              <div>
                <strong>Ao cá</strong> · Cá: {pond.stockCount}/{pond.maxStock} ·{' '}
                {Math.round(pond.growthProgress * 100)}%
              </div>
              <button type="button" onClick={() => stockPondAction(pond.id, 4)}>
                Thả 4 cá giống (20 xu)
              </button>
            </div>
          ))}

          <strong>Chuồng trại ({enclosures.length})</strong>
          {enclosures.map((enc) => {
            const sp = catalogs.animals.find((a) => a.id === enc.speciesId)
            return (
              <div key={enc.id} className="inspector-block">
                <div>
                  <strong>{sp?.name ?? enc.speciesId}</strong> · {enc.count}/
                  {enc.maxCapacity} · {Math.round(enc.productionProgress * 100)}
                  %
                </div>
                <button
                  type="button"
                  onClick={() => acquireAnimalAction(enc.id, 2)}
                >
                  Mua 2 con giống
                </button>
              </div>
            )
          })}
        </div>
      )}

      {tab === 'production' && (
        <div>
          {productions.length === 0 ? (
            <p className="hint">
              Xây Cối xay lúa, Bếp chung hoặc Lò gạch để chế biến & làng nghề.
            </p>
          ) : (
            productions.map((prod) => {
              const b = village.buildings[prod.buildingId]
              const bName = b
                ? (registry.buildings.get(b.definitionId)?.name ??
                  b.definitionId)
                : prod.buildingId
              const recipes = catalogs.recipes.filter(
                (r) => r.buildingId === b?.definitionId,
              )
              const activeRecipeId =
                prod.order?.recipeId ?? prod.selectedRecipeId ?? recipes[0]?.id
              return (
                <div key={prod.id} className="inspector-block">
                  <div>
                    <strong>{bName}</strong> ·{' '}
                    {PROD_STATUS_LABELS[prod.status] ?? prod.status} (
                    {Math.round(prod.batchProgress * 100)}%)
                  </div>
                  <div className="hint">
                    Đã hoàn thành: {prod.totalBatchesCompleted} mẻ
                    {prod.blockedReason ? ` · ${prod.blockedReason}` : ''}
                  </div>
                  <div className="switches">
                    <select
                      aria-label={`Chế độ ${prod.id}`}
                      value={prodMode}
                      onChange={(e) =>
                        setProdMode(e.target.value as ProductionMode)
                      }
                    >
                      <option value="ONCE">1 mẻ</option>
                      <option value="FIXED_QUANTITY">Số lượng cố định</option>
                      <option value="REPEAT">Lặp vô hạn</option>
                      <option value="MAINTAIN_STOCK">Giữ tồn kho</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={prodTarget}
                      onChange={(e) =>
                        setProdTarget(Math.max(1, Number(e.target.value) || 1))
                      }
                      style={{ width: '4rem' }}
                      aria-label={`Số lượng ${prod.id}`}
                    />
                    {activeRecipeId && (
                      <button
                        type="button"
                        onClick={() =>
                          setProductionOrderAction(
                            prod.buildingId,
                            activeRecipeId,
                            prodMode,
                            prodTarget,
                          )
                        }
                      >
                        Đặt lệnh
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setProductionPausedAction(prod.id, !prod.paused)
                      }
                    >
                      {prod.paused ? 'Tiếp tục' : 'Tạm dừng'}
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}
    </section>
  )
}
