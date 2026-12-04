import { useState } from 'react'
import { festivalsCatalog, regionsCatalog } from '@langta/game-data'
import type { DisasterDifficulty } from '@langta/shared'
import { useGameView } from '../game/bridge'

type CultureTab = 'culture' | 'festivals' | 'weather'

const SEASON_LABELS: Record<string, string> = {
  spring: 'Mùa Xuân',
  summer: 'Mùa Hạ',
  autumn: 'Mùa Thu',
  winter: 'Mùa Đông',
}

const WEATHER_LABELS: Record<string, string> = {
  sunny: 'Nắng đẹp',
  cloudy: 'Nhiều mây',
  light_rain: 'Mưa nhỏ',
  heavy_rain: 'Mưa lớn',
  thunderstorm: 'Dông sét',
  fog: 'Sương mù',
  heatwave: 'Nắng nóng',
  cold_spell: 'Rét đậm',
  drought: 'Hạn hán',
  storm: 'Bão',
}

export function CultureWeatherPanel() {
  const open = useGameView((s) => s.activePanel === 'cultureWeatherPanel')
  const village = useGameView((s) => s.village)
  const toggleCultureWeatherPanel = useGameView(
    (s) => s.toggleCultureWeatherPanel,
  )
  const startFestivalAction = useGameView((s) => s.startFestivalAction)
  const cancelFestivalAction = useGameView((s) => s.cancelFestivalAction)
  const recoverEnvAction = useGameView((s) => s.recoverEnvAction)
  const setDisasterDiffAction = useGameView((s) => s.setDisasterDiffAction)
  const toggleReducedWeatherAction = useGameView(
    (s) => s.toggleReducedWeatherAction,
  )

  const [tab, setTab] = useState<CultureTab>('culture')

  if (!open || !village) return null

  const region =
    regionsCatalog.find((r) => r.id === village.culture.regionId) ??
    regionsCatalog[0]
  const activeFest = village.culture.activeFestival
  const w = village.weather
  const env = village.environment

  return (
    <section
      aria-label="Văn hóa và thời tiết"
      className="culture-weather-panel"
      data-testid="culture-weather-panel"
    >
      <div className="section-head">
        <h2>Văn hóa & Thời tiết</h2>
        <button
          type="button"
          className="ghost-btn"
          onClick={toggleCultureWeatherPanel}
        >
          Đóng
        </button>
      </div>

      <div className="switches" style={{ marginBottom: '0.5rem' }}>
        <button
          type="button"
          aria-pressed={tab === 'culture'}
          onClick={() => setTab('culture')}
        >
          Vùng miền
        </button>
        <button
          type="button"
          aria-pressed={tab === 'festivals'}
          onClick={() => setTab('festivals')}
        >
          Lễ hội
        </button>
        <button
          type="button"
          aria-pressed={tab === 'weather'}
          onClick={() => setTab('weather')}
        >
          Thời tiết & MT
        </button>
      </div>

      {tab === 'culture' && (
        <div>
          <dl>
            <dt>Vùng miền</dt>
            <dd>{region.name}</dd>
            <dt>Kiến trúc đặc trưng</dt>
            <dd>{region.architectureStyle}</dd>
            <dt>Giá trị văn hóa làng</dt>
            <dd>{village.culture.culturalValue}</dd>
          </dl>
          <p className="hint">{region.description}</p>
          <strong>Thuận lợi</strong>
          <ul className="compact-list">
            {region.advantages.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
          <strong>Thử thách</strong>
          <ul className="compact-list">
            {region.challenges.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      )}

      {tab === 'festivals' && (
        <div>
          {activeFest && (
            <div className="inspector-block">
              <strong>
                Đang diễn ra:{' '}
                {festivalsCatalog.find((f) => f.id === activeFest.festivalId)
                  ?.name ?? activeFest.festivalId}
              </strong>
              <div className="hint">
                Trạng thái: {activeFest.status} · Chuẩn bị:{' '}
                {activeFest.preparationWorkDone}/{activeFest.requiredWork}
              </div>
              <button type="button" onClick={cancelFestivalAction}>
                Hủy lễ hội
              </button>
            </div>
          )}
          {festivalsCatalog.map((f) => {
            const doneThisYear = Boolean(
              village.culture.completedFestivalKeys[
                `${f.id}:Y${village.calendar.year}`
              ],
            )
            return (
              <div key={f.id} className="inspector-block">
                <div>
                  <strong>{f.name}</strong> (Tháng {f.calendarMonth} · Ngày{' '}
                  {f.calendarDay} theo lịch game)
                </div>
                <div className="hint">{f.description}</div>
                <div className="hint">
                  Thưởng: +{f.happinessBonus} Hạnh phúc · +{f.culturalExpReward}{' '}
                  EXP
                </div>
                <button
                  type="button"
                  disabled={Boolean(activeFest) || doneThisYear}
                  onClick={() => startFestivalAction(f.id)}
                >
                  {doneThisYear ? 'Đã tổ chức năm nay' : 'Tổ chức lễ hội'}
                </button>
              </div>
            )
          })}
        </div>
      )}

      {tab === 'weather' && (
        <div>
          <dl>
            <dt>Mùa hiện tại</dt>
            <dd>{SEASON_LABELS[w.season] ?? w.season}</dd>
            <dt>Thời tiết</dt>
            <dd>
              {WEATHER_LABELS[w.currentWeather] ?? w.currentWeather} ·{' '}
              {w.temperatureC}°C (Ẩm {w.humidity}%)
            </dd>
            <dt>Chất lượng môi trường / nước</dt>
            <dd>
              {env.environmentalQuality}/100 · Nước {env.waterQuality}/100 · Ô
              nhiễm {env.pollutionLevel}
            </dd>
          </dl>

          {w.activeEvent && (
            <div className="inspector-block">
              <strong>Cảnh báo thiên tai: {w.activeEvent.name}</strong>
              <div className="hint">Cường độ: {w.activeEvent.intensity}×</div>
            </div>
          )}

          <div className="inspector-block">
            <strong>Dự báo thời tiết (lịch giả lập)</strong>
            <ul className="compact-list">
              {w.forecast.slice(0, 4).map((f) => (
                <li key={f.day}>
                  Ngày {f.day}: {WEATHER_LABELS[f.weather] ?? f.weather} ·{' '}
                  {f.temperatureC}°C
                </li>
              ))}
            </ul>
          </div>

          <div className="inspector-block">
            <strong>Cài đặt & Ứng phó môi trường</strong>
            <div className="switches">
              <select
                aria-label="Mức độ thiên tai"
                value={w.disasterDifficulty}
                onChange={(e) =>
                  setDisasterDiffAction(e.target.value as DisasterDifficulty)
                }
              >
                <option value="off">Thiên tai: Tắt</option>
                <option value="mild">Thiên tai: Nhẹ</option>
                <option value="normal">Thiên tai: Bình thường</option>
                <option value="harsh">Thiên tai: Khắc nghiệt</option>
              </select>
              <button
                type="button"
                aria-pressed={w.reducedEffects}
                onClick={toggleReducedWeatherAction}
              >
                {w.reducedEffects ? 'Hiệu ứng mưa: Giảm' : 'Hiệu ứng mưa: Bật'}
              </button>
            </div>
            <div className="switches" style={{ marginTop: '0.4rem' }}>
              <button
                type="button"
                onClick={() => recoverEnvAction('irrigate_all')}
              >
                Tưới khẩn cấp (4 Nước)
              </button>
              <button
                type="button"
                onClick={() => recoverEnvAction('clean_waste')}
              >
                Dọn chất thải
              </button>
              <button
                type="button"
                onClick={() => recoverEnvAction('plant_trees')}
              >
                Trồng cây xanh
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
