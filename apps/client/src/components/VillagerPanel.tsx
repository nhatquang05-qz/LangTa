import { useMemo, useState } from 'react'
import {
  catalogs,
  lifeStages,
  registry,
  villagerSkills,
} from '@langta/game-data'
import type { VillagerLifeStage, VillagerState } from '@langta/shared'
import {
  getAllVillagers,
  getPopulationSummary,
  getVillagersByOccupation,
} from '@langta/simulation'
import { VILLAGER_STATE_LABELS } from '../game/placementMessages'
import { useGameView } from '../game/bridge'
import { VillagerPortrait } from './VillagerInspector'

type SortKey = 'name' | 'age' | 'skill' | 'happiness'
type HousingFilter = 'all' | 'housed' | 'homeless'

const skillNameMap = new Map(villagerSkills.map((s) => [s.id, s.name]))

export function VillagerPanel() {
  const village = useGameView((s) => s.village)
  const villagerPanelOpen = useGameView(
    (s) => s.activePanel === 'villagerPanel',
  )
  const selection = useGameView((s) => s.selection)
  const cameraActions = useGameView((s) => s.cameraActions)
  const toggleVillagerPanel = useGameView((s) => s.toggleVillagerPanel)
  const selectVillager = useGameView((s) => s.selectVillager)
  const changeOccupation = useGameView((s) => s.changeOccupation)

  const [tab, setTab] = useState<'residents' | 'occupations'>('residents')
  const [query, setQuery] = useState('')
  const [occFilter, setOccFilter] = useState('all')
  const [stageFilter, setStageFilter] = useState<'all' | VillagerLifeStage>(
    'all',
  )
  const [stateFilter, setStateFilter] = useState<'all' | VillagerState>('all')
  const [housingFilter, setHousingFilter] = useState<HousingFilter>('all')
  const [sortBy, setSortBy] = useState<SortKey>('name')

  const filtered = useMemo(() => {
    if (!village) return []
    const q = query.trim().toLowerCase()
    const list = getAllVillagers(village).filter((v) => {
      if (q && !v.fullName.toLowerCase().includes(q)) return false
      if (occFilter !== 'all' && v.occupationId !== occFilter) return false
      if (stageFilter !== 'all' && v.lifeStage !== stageFilter) return false
      if (stateFilter !== 'all' && v.state !== stateFilter) return false
      if (housingFilter === 'housed' && !v.homeBuildingId) return false
      if (housingFilter === 'homeless' && v.homeBuildingId) return false
      return true
    })
    return list.sort((a, b) => {
      if (sortBy === 'age') return a.age - b.age
      if (sortBy === 'happiness') return b.needs.happiness - a.needs.happiness
      if (sortBy === 'skill') {
        const sumA = Object.values(a.skills).reduce((s, k) => s + k.level, 0)
        const sumB = Object.values(b.skills).reduce((s, k) => s + k.level, 0)
        return sumB - sumA
      }
      return a.fullName.localeCompare(b.fullName, 'vi')
    })
  }, [
    village,
    query,
    occFilter,
    stageFilter,
    stateFilter,
    housingFilter,
    sortBy,
  ])

  if (!villagerPanelOpen || !village) return null
  const summary = getPopulationSummary(village, lifeStages)

  const focusVillager = (x: number, y: number) => {
    const tileSizePx = village.world.tileSizePx
    cameraActions?.focusWorldPoint({
      x: (x + 0.5) * tileSizePx,
      y: (y + 0.5) * tileSizePx,
    })
  }

  return (
    <section className="villager-panel" aria-label="Quản lý dân làng">
      <div className="section-head">
        <h2>Dân làng ({summary.total})</h2>
        <button
          type="button"
          className="ghost-btn"
          onClick={toggleVillagerPanel}
        >
          Đóng
        </button>
      </div>

      <div className="site-summary-grid">
        <span>Lao động: {summary.workingAge}</span>
        <span>Chưa có nhà: {summary.homeless}</span>
        <span>
          Chỗ ở: {summary.housed}/{summary.housingCapacity} (trống{' '}
          {summary.availableHousing})
        </span>
        <span>Hạnh phúc TB: {summary.averageHappiness}</span>
      </div>

      <div className="category-tabs">
        <button
          type="button"
          className={tab === 'residents' ? 'tab active' : 'tab'}
          onClick={() => setTab('residents')}
        >
          Danh sách dân cư
        </button>
        <button
          type="button"
          className={tab === 'occupations' ? 'tab active' : 'tab'}
          onClick={() => setTab('occupations')}
        >
          Nghề nghiệp
        </button>
      </div>

      {tab === 'residents' ? (
        <>
          <input
            type="search"
            className="build-search"
            placeholder="Tìm dân làng theo tên tiếng Việt..."
            aria-label="Tìm dân làng"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="villager-filters">
            <select
              aria-label="Lọc theo nghề"
              value={occFilter}
              onChange={(e) => setOccFilter(e.target.value)}
            >
              <option value="all">Mọi nghề</option>
              {catalogs.occupations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Lọc theo độ tuổi"
              value={stageFilter}
              onChange={(e) =>
                setStageFilter(e.target.value as 'all' | VillagerLifeStage)
              }
            >
              <option value="all">Mọi độ tuổi</option>
              {lifeStages.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Lọc theo trạng thái"
              value={stateFilter}
              onChange={(e) =>
                setStateFilter(e.target.value as 'all' | VillagerState)
              }
            >
              <option value="all">Mọi trạng thái</option>
              <option value="IDLE">Đang nghỉ</option>
              <option value="WAITING">Đang chờ</option>
              <option value="UNAVAILABLE">Không sẵn sàng</option>
            </select>
            <select
              aria-label="Lọc theo nhà ở"
              value={housingFilter}
              onChange={(e) =>
                setHousingFilter(e.target.value as HousingFilter)
              }
            >
              <option value="all">Mọi cư trú</option>
              <option value="housed">Có nhà</option>
              <option value="homeless">Chưa có nhà</option>
            </select>
            <select
              aria-label="Sắp xếp dân làng"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
            >
              <option value="name">Xếp theo tên</option>
              <option value="age">Xếp theo tuổi</option>
              <option value="skill">Xếp theo kỹ năng</option>
              <option value="happiness">Xếp theo hạnh phúc</option>
            </select>
          </div>

          <div className="site-list">
            {filtered.map((v) => {
              const occ = registry.occupations.get(v.occupationId)
              const selected =
                selection?.kind === 'villager' && selection.villagerId === v.id
              return (
                <div
                  key={v.id}
                  className={`site-card${selected ? ' selected' : ''}`}
                  data-villager-id={v.id}
                >
                  <div className="villager-list-head">
                    <VillagerPortrait appearance={v.appearance} size={30} />
                    <button
                      type="button"
                      className="site-title-btn"
                      onClick={() => selectVillager(v.id)}
                    >
                      <strong>{v.fullName}</strong> ({v.age})
                    </button>
                    <span className="site-badge">
                      {VILLAGER_STATE_LABELS[v.state]}
                    </span>
                  </div>
                  <div className="site-meta">
                    <span>
                      {occ?.name ?? v.occupationId} Lv.{v.occupationLevel}
                    </span>
                    <span>SK: {v.needs.health}</span>
                    <span>HP: {v.needs.happiness}</span>
                    <span>{v.homeBuildingId ? 'Có nhà' : 'Chưa có nhà'}</span>
                  </div>
                  <div className="site-controls">
                    <select
                      aria-label={`Đổi nghề cho ${v.fullName}`}
                      value={v.occupationId}
                      onChange={(e) => changeOccupation(v.id, e.target.value)}
                    >
                      {catalogs.occupations.map((o) => {
                        const locked =
                          o.tier !== 'mvp' ||
                          o.unlock.villageLevel > village.villageLevel
                        return (
                          <option key={o.id} value={o.id} disabled={locked}>
                            {o.name}
                            {o.tier !== 'mvp' ? ' (Coming Soon)' : ''}
                          </option>
                        )
                      })}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        selectVillager(v.id)
                        focusVillager(v.position.x, v.position.y)
                      }}
                    >
                      Tới vị trí
                    </button>
                  </div>
                </div>
              )
            })}
            {filtered.length === 0 && <p>Không tìm thấy dân làng phù hợp.</p>}
          </div>
        </>
      ) : (
        <div className="site-list">
          {catalogs.occupations.map((occ) => {
            const members = getVillagersByOccupation(village, occ.id)
            const locked =
              occ.tier !== 'mvp' ||
              occ.unlock.villageLevel > village.villageLevel
            return (
              <div
                key={occ.id}
                className={`site-card${locked ? ' locked' : ''}`}
              >
                <div className="site-card-head">
                  <strong>{occ.name}</strong>
                  <span className="site-badge">
                    {members.length} người ·{' '}
                    {occ.tier !== 'mvp'
                      ? 'Coming Soon'
                      : `Cấp ${occ.unlock.villageLevel}`}
                  </span>
                </div>
                <div className="site-meta">
                  <span>
                    Kỹ năng:{' '}
                    {occ.skills
                      .map((id) => skillNameMap.get(id) ?? id)
                      .join(', ')}
                  </span>
                </div>
                {members.length > 0 && (
                  <div className="site-meta">
                    <span>
                      Nhân sự: {members.map((m) => m.fullName).join(', ')}
                    </span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
