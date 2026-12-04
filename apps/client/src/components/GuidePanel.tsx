import { useState } from 'react'
import { catalogs } from '@langta/game-data'
import {
  evaluateLocalQuests,
  evaluateTutorialSteps,
  LOCAL_QUESTS_CATALOG,
} from '@langta/simulation'
import { useGameView } from '../game/bridge'

type GuideTab = 'tutorial' | 'quests' | 'encyclopedia'

export function GuidePanel() {
  const open = useGameView((s) => s.activePanel === 'guidePanel')
  const village = useGameView((s) => s.village)
  const saveRevision = useGameView((s) => s.saveRevision)
  const toggleGuidePanel = useGameView((s) => s.toggleGuidePanel)
  const claimLocalQuestAction = useGameView((s) => s.claimLocalQuestAction)

  const [tab, setTab] = useState<GuideTab>('tutorial')
  const [search, setSearch] = useState('')

  if (!open || !village) return null

  const tutSteps = evaluateTutorialSteps(village, saveRevision)
  const questStatuses = evaluateLocalQuests(village)
  const q = search.trim().toLowerCase()

  const filteredBuildings = catalogs.buildings
    .filter(
      (b) =>
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q),
    )
    .slice(0, 12)

  return (
    <section
      aria-label="Hướng dẫn, nhiệm vụ và sổ tay"
      className="guide-panel"
      data-testid="guide-panel"
    >
      <div className="section-head">
        <h2>Hướng dẫn & Sổ tay</h2>
        <button type="button" className="ghost-btn" onClick={toggleGuidePanel}>
          Đóng
        </button>
      </div>

      <div className="switches" style={{ marginBottom: '0.5rem' }}>
        <button
          type="button"
          aria-pressed={tab === 'tutorial'}
          onClick={() => setTab('tutorial')}
        >
          Hướng dẫn ({tutSteps.filter((s) => s.completed).length}/
          {tutSteps.length})
        </button>
        <button
          type="button"
          aria-pressed={tab === 'quests'}
          onClick={() => setTab('quests')}
        >
          Nhiệm vụ ({questStatuses.filter((s) => s.completed).length}/
          {questStatuses.length})
        </button>
        <button
          type="button"
          aria-pressed={tab === 'encyclopedia'}
          onClick={() => setTab('encyclopedia')}
        >
          Sổ tay Làng Ta
        </button>
      </div>

      {tab === 'tutorial' && (
        <div>
          <p className="hint">
            Tiến độ hướng dẫn tự động cập nhật theo trạng thái mô phỏng thực tế.
          </p>
          {tutSteps.map((s) => (
            <div key={s.id} className="inspector-block">
              <strong>
                {s.completed ? '✓' : '○'} {s.title}
              </strong>
              <div className="hint">{s.hint}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'quests' && (
        <div>
          {LOCAL_QUESTS_CATALOG.map((def) => {
            const st = questStatuses.find((s) => s.questId === def.id)
            return (
              <div key={def.id} className="inspector-block">
                <div className="hint">{def.chapterName}</div>
                <strong>
                  {def.title} ({st?.current ?? 0}/{def.target})
                </strong>
                <div className="hint">{def.description}</div>
                {st?.completed && !st.claimed && (
                  <button
                    type="button"
                    className="primary"
                    onClick={() => claimLocalQuestAction(def.id)}
                  >
                    Nhận thưởng (+{def.rewardExp} EXP, +{def.rewardCoins} xu)
                  </button>
                )}
                {st?.claimed && <span className="hint">Đã hoàn thành ✓</span>}
              </div>
            )
          })}
        </div>
      )}

      {tab === 'encyclopedia' && (
        <div>
          <input
            aria-label="Tìm trong sổ tay"
            placeholder="Tìm công trình..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%', marginBottom: '0.5rem' }}
          />
          <strong>Phím tắt nhanh</strong>
          <p className="hint">
            <code>WASD</code> Di chuyển camera · <code>B</code> Xây dựng ·{' '}
            <code>R</code> Xoay công trình · <code>X</code> Phá dỡ ·{' '}
            <code>Esc</code> Hủy thao tác
          </p>
          <strong>Danh mục công trình ({catalogs.buildings.length})</strong>
          {filteredBuildings.map((b) => (
            <div key={b.id} className="inspector-block">
              <strong>
                {b.name} (Cấp {b.unlock.villageLevel})
              </strong>
              <div className="hint">{b.description}</div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
