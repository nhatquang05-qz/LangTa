import { constructionConfig, startingScenario } from '@langta/game-data'
import { useGameView } from '../game/bridge'

function formatGameClock(tick: number): string {
  const totalMinutes = startingScenario.startMinute + tick
  const day = startingScenario.startDay + Math.floor(totalMinutes / 1440)
  const minuteOfDay = totalMinutes % 1440
  const hh = String(Math.floor(minuteOfDay / 60)).padStart(2, '0')
  const mm = String(minuteOfDay % 60).padStart(2, '0')
  return `Ngày ${day} · ${hh}:${mm}`
}

export function TimeControls() {
  const village = useGameView((s) => s.village)
  const setSpeed = useGameView((s) => s.setSpeed)
  const togglePause = useGameView((s) => s.togglePause)
  if (!village) return null

  const paused = village.paused || village.gameSpeed === 0

  return (
    <div className="time-controls" aria-label="Điều khiển thời gian">
      <span className="time-readout" data-testid="game-clock">
        {formatGameClock(village.clock.tick)} ·{' '}
        <strong>{paused ? 'Tạm dừng' : `${village.gameSpeed}×`}</strong>
      </span>
      <div className="switches">
        <button
          type="button"
          aria-pressed={paused}
          onClick={togglePause}
          data-speed="pause"
        >
          {paused ? 'Tiếp tục' : 'Tạm dừng'}
        </button>
        {constructionConfig.supportedSpeeds
          .filter((s) => s > 0)
          .map((speed) => (
            <button
              key={speed}
              type="button"
              aria-pressed={!paused && village.gameSpeed === speed}
              onClick={() => setSpeed(speed)}
              data-speed={speed}
            >
              {speed}×
            </button>
          ))}
      </div>
    </div>
  )
}
