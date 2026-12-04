import { useState } from 'react'
import {
  achievementsCatalog,
  buildingUpgradeCatalog,
  catalogs,
  registry,
} from '@langta/game-data'
import { evaluateLevelUp, isTechnologyUnlocked } from '@langta/simulation'
import { useGameView } from '../game/bridge'

type ProgTab = 'level' | 'tech' | 'upgrades' | 'achievements'

const TIER_LABELS: Record<string, string> = {
  hamlet: 'Xóm nhỏ (1–5)',
  settlement: 'Thôn (6–10)',
  village: 'Làng (11–20)',
  craft_village: 'Làng nghề (21–30)',
  model_village: 'Làng kiểu mẫu (31–40)',
  town: 'Thị trấn (41–50)',
}

export function ProgressionPanel() {
  const open = useGameView((s) => s.activePanel === 'progressionPanel')
  const village = useGameView((s) => s.village)
  const toggleProgressionPanel = useGameView((s) => s.toggleProgressionPanel)
  const levelUpAction = useGameView((s) => s.levelUpAction)
  const claimAchievementAction = useGameView((s) => s.claimAchievementAction)
  const upgradeBuildingAction = useGameView((s) => s.upgradeBuildingAction)
  const queueResearchAction = useGameView((s) => s.queueResearchAction)
  const cancelResearchAction = useGameView((s) => s.cancelResearchAction)

  const [tab, setTab] = useState<ProgTab>('level')

  if (!open || !village) return null

  const levelEval = evaluateLevelUp(village, catalogs.villageLevels, catalogs)
  const stats = village.progression.statistics
  const completedBuildings = Object.values(village.buildings).filter(
    (b) => b.status === 'completed',
  )

  return (
    <section
      aria-label="Phát triển và công nghệ"
      className="progression-panel"
      data-testid="progression-panel"
    >
      <div className="section-head">
        <h2>Phát triển & Công nghệ</h2>
        <button
          type="button"
          className="ghost-btn"
          onClick={toggleProgressionPanel}
        >
          Đóng
        </button>
      </div>

      <div className="switches" style={{ marginBottom: '0.5rem' }}>
        <button
          type="button"
          aria-pressed={tab === 'level'}
          onClick={() => setTab('level')}
        >
          Cấp làng ({village.villageLevel})
        </button>
        <button
          type="button"
          aria-pressed={tab === 'tech'}
          onClick={() => setTab('tech')}
        >
          Công nghệ ({village.unlockedTechnologies.length}/
          {catalogs.technologies.length})
        </button>
        <button
          type="button"
          aria-pressed={tab === 'upgrades'}
          onClick={() => setTab('upgrades')}
        >
          Nâng cấp
        </button>
        <button
          type="button"
          aria-pressed={tab === 'achievements'}
          onClick={() => setTab('achievements')}
        >
          Thành tựu & TK
        </button>
      </div>

      {tab === 'level' && (
        <div>
          <dl>
            <dt>Cấp hiện tại</dt>
            <dd>
              Cấp {village.villageLevel} ·{' '}
              {TIER_LABELS[village.progression.tierId] ??
                village.progression.tierId}
            </dd>
            <dt>Kinh nghiệm làng</dt>
            <dd>
              {village.progression.experience.current} EXP (tổng:{' '}
              {village.progression.experience.lifetime})
            </dd>
          </dl>
          {levelEval.atMaxLevel ? (
            <p className="hint">Làng đã đạt cấp tối đa (Cấp 50).</p>
          ) : (
            <div className="inspector-block">
              <strong>Điều kiện lên Cấp {levelEval.nextLevel}</strong>
              <ul className="compact-list">
                {levelEval.checks.map((c) => (
                  <li key={c.key}>
                    {c.met ? '✓' : '✗'} {c.label}: {c.actual}/{c.required}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="primary"
                disabled={!levelEval.canLevelUp}
                onClick={levelUpAction}
              >
                Nâng cấp lên Cấp {levelEval.nextLevel}
              </button>
            </div>
          )}
        </div>
      )}

      {tab === 'tech' && (
        <div>
          <dl>
            <dt>Tri thức hiện có</dt>
            <dd>{village.resources.knowledge ?? 0}</dd>
            <dt>Mạng điện làng</dt>
            <dd>
              Phát: {village.energy.totalGeneration} / Cầu:{' '}
              {village.energy.totalDemand} (
              {Math.round(village.energy.ratio * 100)}
              %)
            </dd>
          </dl>
          {village.research.queue.length > 0 && (
            <div className="inspector-block">
              <strong>Hàng đợi nghiên cứu</strong>
              {village.research.queue.map((techId) => {
                const proj = village.research.projects[techId]
                const def = catalogs.technologies.find((t) => t.id === techId)
                const pct = proj
                  ? Math.round((proj.completedWork / proj.requiredWork) * 100)
                  : 0
                return (
                  <div key={techId} className="mode-row">
                    <span>
                      {def?.name ?? techId} · {proj?.status} ({pct}%)
                    </span>
                    <button
                      type="button"
                      onClick={() => cancelResearchAction(techId)}
                    >
                      Hủy
                    </button>
                  </div>
                )
              })}
            </div>
          )}
          {catalogs.technologies.map((tech) => {
            const done = village.unlockedTechnologies.includes(tech.id)
            const queued = village.research.queue.includes(tech.id)
            const check = isTechnologyUnlocked(village, tech.id, catalogs)
            return (
              <div key={tech.id} className="inspector-block">
                <div>
                  <strong>{tech.name}</strong> ({tech.category}) ·{' '}
                  {done
                    ? 'Đã hoàn thành'
                    : queued
                      ? 'Trong hàng đợi'
                      : check.unlocked
                        ? 'Khả dụng'
                        : 'Đang khóa'}
                </div>
                <div className="hint">{tech.description}</div>
                {!done && !queued && (
                  <div className="switches">
                    <button
                      type="button"
                      disabled={!check.unlocked}
                      onClick={() => queueResearchAction(tech.id)}
                    >
                      Nghiên cứu
                    </button>
                    {!check.unlocked && (
                      <span className="hint">{check.reasons.join(' · ')}</span>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {tab === 'upgrades' && (
        <div>
          {completedBuildings.map((b) => {
            const upgrades = buildingUpgradeCatalog.filter(
              (u) => u.fromDefinitionId === b.definitionId,
            )
            if (upgrades.length === 0) return null
            const bName =
              registry.buildings.get(b.definitionId)?.name ?? b.definitionId
            const active = village.progression.activeUpgrades[b.id]
            return (
              <div key={b.id} className="inspector-block">
                <strong>
                  {bName} ({b.x},{b.y}) · Cấp {b.level}
                </strong>
                {active ? (
                  <p className="hint">Đang thi công nâng cấp...</p>
                ) : (
                  upgrades.map((u) => (
                    <div key={u.id} style={{ marginTop: '0.25rem' }}>
                      <div className="hint">
                        {u.name} (Cần Cấp làng {u.requiredVillageLevel})
                      </div>
                      <button
                        type="button"
                        onClick={() => upgradeBuildingAction(b.id, u.id)}
                      >
                        Bắt đầu nâng cấp
                      </button>
                    </div>
                  ))
                )}
              </div>
            )
          })}
        </div>
      )}

      {tab === 'achievements' && (
        <div>
          <dl>
            <dt>Công trình hoàn thành / nâng cấp</dt>
            <dd>
              {stats.totalBuildingsConstructed} / {stats.totalBuildingsUpgraded}
            </dd>
            <dt>Vụ mùa / Sản xuất / Chăn nuôi</dt>
            <dd>
              {stats.totalCropsHarvested} / {stats.totalProductionBatches} /{' '}
              {stats.totalAnimalsRaised}
            </dd>
            <dt>Dân số cao nhất / Ngày đã chơi</dt>
            <dd>
              {stats.highestPopulation} / {stats.daysPlayed}
            </dd>
          </dl>
          <strong>Thành tựu làng</strong>
          {achievementsCatalog.map((ach) => {
            const prog = village.progression.achievements[ach.id]
            return (
              <div key={ach.id} className="inspector-block">
                <div>
                  <strong>{ach.name}</strong> ({prog?.currentValue ?? 0}/
                  {ach.target})
                </div>
                <div className="hint">{ach.description}</div>
                {prog?.unlocked && !prog.rewardClaimed && (
                  <button
                    type="button"
                    className="primary"
                    onClick={() => claimAchievementAction(ach.id)}
                  >
                    Nhận thưởng (+{ach.reward.exp ?? 0} EXP, +
                    {ach.reward.coin ?? 0} xu)
                  </button>
                )}
                {prog?.rewardClaimed && (
                  <span className="hint">Đã nhận thưởng ✓</span>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
