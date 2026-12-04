import { useMemo, useState } from 'react'
import { catalogs, registry } from '@langta/game-data'
import type { BuildingDefinition } from '@langta/shared'
import { getResourceBalance, hasAffordableCost } from '@langta/simulation'
import { useGameView } from '../game/bridge'
import { GameIcon, type GameIconName } from './GameIcon'

type MenuCategoryId =
  | 'all'
  | 'housing'
  | 'services'
  | 'agriculture'
  | 'livestock'
  | 'extraction'
  | 'production'
  | 'storage'
  | 'trade'
  | 'culture'
  | 'technology'

const CATEGORIES: { id: MenuCategoryId; label: string; icon: GameIconName }[] =
  [
    { id: 'all', label: 'Tất cả', icon: 'build' },
    { id: 'housing', label: 'Nhà ở', icon: 'housing' },
    { id: 'services', label: 'Sinh hoạt', icon: 'water' },
    { id: 'agriculture', label: 'Nông nghiệp', icon: 'farm' },
    { id: 'livestock', label: 'Chăn nuôi & thủy sản', icon: 'animals' },
    { id: 'extraction', label: 'Khai thác', icon: 'wood' },
    { id: 'production', label: 'Sản xuất', icon: 'production' },
    { id: 'storage', label: 'Lưu trữ', icon: 'warehouse' },
    { id: 'trade', label: 'Giao thương', icon: 'market' },
    { id: 'culture', label: 'Văn hóa', icon: 'culture' },
    { id: 'technology', label: 'Công nghệ', icon: 'research' },
  ]

const BUILDING_PREVIEW_IMAGES: Record<string, string> = {
  straw_house: '/assets/buildings/building_straw_house.webp',
  storehouse: '/assets/buildings/building_storehouse.webp',
}

const LIVESTOCK_IDS = new Set([
  'fish_pond',
  'chicken_coop',
  'duck_pen',
  'pig_pen',
  'cattle_shed',
])
const STORAGE_IDS = new Set(['storehouse', 'granary'])

function menuCategoryOf(def: BuildingDefinition): MenuCategoryId {
  if (def.category === 'agriculture') {
    return LIVESTOCK_IDS.has(def.id) ? 'livestock' : 'agriculture'
  }
  if (def.category === 'logistics') {
    return STORAGE_IDS.has(def.id) ? 'storage' : 'trade'
  }
  return def.category as MenuCategoryId
}

function categoryIcon(id: MenuCategoryId): GameIconName {
  return CATEGORIES.find((c) => c.id === id)?.icon ?? 'build'
}

export function BuildMenu() {
  const village = useGameView((s) => s.village)
  const buildMenuOpen = useGameView((s) => s.activePanel === 'buildMenu')
  const activeBuildId = useGameView((s) => s.activeBuildId)
  const inputMode = useGameView((s) => s.inputMode)
  const previewRotation = useGameView((s) => s.previewRotation)
  const toggleBuildMenu = useGameView((s) => s.toggleBuildMenu)
  const closeAllPanels = useGameView((s) => s.closeAllPanels)
  const startBuild = useGameView((s) => s.startBuild)
  const rotatePreview = useGameView((s) => s.rotatePreview)
  const cancelAction = useGameView((s) => s.cancelAction)

  const [category, setCategory] = useState<MenuCategoryId>('all')
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return catalogs.buildings
      .filter((def) => {
        if (category !== 'all' && menuCategoryOf(def) !== category) return false
        if (
          normalized &&
          !def.name.toLowerCase().includes(normalized) &&
          !def.id.toLowerCase().includes(normalized)
        )
          return false
        return true
      })
      .sort((a, b) => {
        const tierOrder =
          (a.tier === 'mvp' ? 0 : 1) - (b.tier === 'mvp' ? 0 : 1)
        if (tierOrder !== 0) return tierOrder
        return a.unlock.villageLevel - b.unlock.villageLevel
      })
  }, [category, query])

  if (!buildMenuOpen || !village) return null

  return (
    <section className="build-menu" aria-label="Menu xây dựng">
      <div className="section-head">
        <h2 className="lt-heading-row">
          <GameIcon name="build" size={20} />
          <span>Xây dựng</span>
        </h2>
        <button type="button" className="ghost-btn" onClick={toggleBuildMenu}>
          Đóng (B)
        </button>
      </div>

      {inputMode === 'build' && activeBuildId && (
        <div className="build-active-bar">
          <span>
            Đang đặt:{' '}
            <strong>
              {registry.buildings.get(activeBuildId)?.name ?? activeBuildId}
            </strong>{' '}
            ({previewRotation}°)
          </span>
          <div className="switches">
            <button type="button" onClick={rotatePreview}>
              Xoay (R)
            </button>
            <button type="button" onClick={cancelAction}>
              Hủy (Esc)
            </button>
          </div>
        </div>
      )}

      <input
        type="search"
        className="build-search"
        placeholder="Tìm công trình theo tên tiếng Việt..."
        aria-label="Tìm công trình"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      <div
        className="category-tabs"
        role="tablist"
        aria-label="Danh mục công trình"
      >
        {CATEGORIES.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={category === item.id}
            className={category === item.id ? 'tab active' : 'tab'}
            onClick={() => setCategory(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="build-list">
        {filtered.map((def) => {
          const isFuture = def.tier !== 'mvp'
          const levelLocked = def.unlock.villageLevel > village.villageLevel
          const missingTech = def.unlock.technologyIds.filter(
            (id) => !village.unlockedTechnologies.includes(id),
          )
          const affordable = hasAffordableCost(
            village.resources,
            def.constructionCost,
          )
          const selectable =
            !isFuture && !levelLocked && missingTech.length === 0
          const selected = inputMode === 'build' && activeBuildId === def.id
          const previewImg = BUILDING_PREVIEW_IMAGES[def.id]

          let lockReason = ''
          if (isFuture) lockReason = 'Coming Soon · Nội dung tương lai'
          else if (levelLocked)
            lockReason = `Mở khóa ở cấp làng ${def.unlock.villageLevel}`
          else if (missingTech.length > 0)
            lockReason = `Cần công nghệ: ${missingTech.map((id) => registry.technologies.get(id)?.name ?? id).join(', ')}`

          return (
            <button
              key={def.id}
              type="button"
              className={`build-card${selected ? ' selected' : ''}${!selectable ? ' locked' : ''}`}
              disabled={!selectable}
              onClick={() => {
                startBuild(def.id)
                // Collapse Build Menu so player sees the full map immediately in placement ghost mode.
                closeAllPanels()
              }}
              data-building-id={def.id}
            >
              <div className="build-card-head">
                {previewImg ? (
                  <img
                    src={previewImg}
                    alt={def.name}
                    className="build-thumb"
                    width={32}
                    height={32}
                  />
                ) : (
                  <span className="build-icon" aria-hidden="true">
                    <GameIcon
                      name={categoryIcon(menuCategoryOf(def))}
                      size={20}
                    />
                  </span>
                )}
                <strong>{def.name}</strong>
                <span className="build-fp">
                  {def.footprint.width}×{def.footprint.height}
                </span>
              </div>
              <p className="build-desc">{def.description}</p>
              <div className="build-meta">
                <span>Cấp {def.unlock.villageLevel}</span>
                {def.workerCapacity > 0 && (
                  <span>{def.workerCapacity} nhân công</span>
                )}
                {def.constructionCost.map((item) => {
                  const res = registry.resources.get(item.resourceId)
                  const have = getResourceBalance(
                    village.resources,
                    item.resourceId,
                  )
                  const enough = have >= item.amount
                  return (
                    <span
                      key={item.resourceId}
                      className={enough ? 'cost-ok' : 'cost-short'}
                    >
                      {res?.name ?? item.resourceId}: {item.amount}
                    </span>
                  )
                })}
              </div>
              {lockReason ? (
                <span className="build-status locked-text">{lockReason}</span>
              ) : !affordable ? (
                <span className="build-status short-text">
                  Không đủ tài nguyên
                </span>
              ) : (
                <span className="build-status ready-text">
                  {selected ? 'Đang chọn để xây' : 'Nhấn để đặt lên bản đồ'}
                </span>
              )}
            </button>
          )
        })}
        {filtered.length === 0 && <p>Không có công trình phù hợp.</p>}
      </div>
    </section>
  )
}
