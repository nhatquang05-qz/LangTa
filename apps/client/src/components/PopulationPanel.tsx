import { catalogs, registry } from '@langta/game-data'
import {
  computeVillageAttractiveness,
  getVillageNeedsForecast,
} from '@langta/simulation'
import { useGameView } from '../game/bridge'

const DAY_PHASE_LABELS: Record<string, string> = {
  dawn: 'Bình minh',
  day: 'Ban ngày',
  dusk: 'Hoàng hôn',
  night: 'Ban đêm',
}

const SCHEDULE_LABELS: Record<string, string> = {
  wake_eat: 'Thức dậy & ăn sáng',
  work: 'Lao động',
  lunch_rest: 'Nghỉ trưa',
  evening_social: 'Sinh hoạt tối',
  sleep: 'Ngủ nghỉ',
}

export function PopulationPanel() {
  const open = useGameView((s) => s.activePanel === 'populationPanel')
  const village = useGameView((s) => s.village)
  const togglePopulationPanel = useGameView((s) => s.togglePopulationPanel)
  const acceptImmigrationAction = useGameView((s) => s.acceptImmigrationAction)
  const rejectImmigrationAction = useGameView((s) => s.rejectImmigrationAction)
  const setPopulationPolicyAction = useGameView(
    (s) => s.setPopulationPolicyAction,
  )

  if (!open || !village) return null

  const cal = village.calendar
  const forecast = getVillageNeedsForecast(village)
  const attractiveness = computeVillageAttractiveness(village, catalogs)
  const households = Object.values(village.households)
  const pendingCandidates = Object.values(village.immigrationCandidates).filter(
    (c) => c.status === 'PENDING',
  )

  return (
    <section
      aria-label="Đời sống và dân số"
      className="population-panel"
      data-testid="population-panel"
    >
      <div className="section-head">
        <h2>Đời sống & Dân số</h2>
        <button
          type="button"
          className="ghost-btn"
          onClick={togglePopulationPanel}
        >
          Đóng
        </button>
      </div>

      <div className="inspector-block">
        <strong>Nhịp thời gian & Lịch sinh hoạt</strong>
        <dl>
          <dt>Lịch làng</dt>
          <dd>
            Ngày {cal.day} tháng {cal.month} năm {cal.year} ·{' '}
            {String(cal.hour).padStart(2, '0')}:
            {String(cal.minute).padStart(2, '0')}
          </dd>
          <dt>Khung ngày</dt>
          <dd>{DAY_PHASE_LABELS[cal.dayPhase] ?? cal.dayPhase}</dd>
          <dt>Sinh hoạt</dt>
          <dd>
            {SCHEDULE_LABELS[cal.scheduleActivity] ?? cal.scheduleActivity}
          </dd>
        </dl>
      </div>

      <div className="inspector-block">
        <strong>Dự báo lương thực & Nhu cầu</strong>
        <dl>
          <dt>Lương thực ăn được</dt>
          <dd>
            {forecast.edibleFoodReserve} (~{forecast.estimatedFoodDays} ngày)
          </dd>
          <dt>Nước sạch dự trữ</dt>
          <dd>
            {forecast.waterReserve} (~{forecast.estimatedWaterDays} ngày)
          </dd>
          <dt>Đang đói / khát / kiệt sức</dt>
          <dd>
            {forecast.hungryCount} / {forecast.thirstyCount} /{' '}
            {forecast.exhaustedCount}
          </dd>
          <dt>Hạnh phúc / Sức khỏe TB</dt>
          <dd>
            {forecast.averageHappiness} / {forecast.averageHealth}
          </dd>
        </dl>
      </div>

      <div className="inspector-block">
        <strong>Sức hút làng & Nhập cư</strong>
        <dl>
          <dt>Điểm sức hút</dt>
          <dd>
            {attractiveness.score}/100 (
            {attractiveness.eligibleForImmigration
              ? 'Đủ điều kiện đón dân'
              : 'Chưa đủ điều kiện'}
            )
          </dd>
          <dt>Chỗ ở còn trống</dt>
          <dd>
            {Math.max(
              0,
              village.housingCapacity - Object.keys(village.villagers).length,
            )}{' '}
            / {village.housingCapacity}
          </dd>
        </dl>
        <div className="switches">
          <button
            type="button"
            aria-pressed={village.populationPolicy.autoAcceptImmigration}
            onClick={() =>
              setPopulationPolicyAction({
                autoAcceptImmigration:
                  !village.populationPolicy.autoAcceptImmigration,
              })
            }
          >
            {village.populationPolicy.autoAcceptImmigration
              ? 'Tự động duyệt nhập cư: Bật'
              : 'Tự động duyệt nhập cư: Tắt'}
          </button>
        </div>

        {pendingCandidates.length > 0 && (
          <div style={{ marginTop: '0.5rem' }}>
            <strong>Đơn nhập cư chờ duyệt ({pendingCandidates.length})</strong>
            {pendingCandidates.map((cand) => (
              <div key={cand.id} className="inspector-block">
                <div>
                  <strong>{cand.fullName}</strong> ({cand.age} tuổi ·{' '}
                  {registry.occupations.get(cand.occupationId)?.name ??
                    cand.occupationId}
                  )
                </div>
                <div className="switches">
                  <button
                    type="button"
                    className="primary"
                    onClick={() => acceptImmigrationAction(cand.id)}
                  >
                    Chấp nhận
                  </button>
                  <button
                    type="button"
                    onClick={() => rejectImmigrationAction(cand.id)}
                  >
                    Từ chối
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="inspector-block">
        <strong>Hộ gia đình ({households.length})</strong>
        {households.length === 0 ? (
          <p className="hint">Chưa có hộ gia đình nào.</p>
        ) : (
          <ul className="compact-list">
            {households.map((hh) => (
              <li key={hh.id}>
                <strong>{hh.name}</strong> · {hh.memberIds.length} thành viên
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
