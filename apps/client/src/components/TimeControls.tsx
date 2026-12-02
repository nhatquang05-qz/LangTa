import { constructionConfig } from '@langta/game-data'
import type { GameCalendar } from '@langta/shared'
import { useGameView } from '../game/bridge'

const PHASE_LABELS: Record<GameCalendar['dayPhase'], string> = {
  dawn: 'Sáng sớm',
  day: 'Ban ngày',
  dusk: 'Chiều tà',
  night: 'Đêm',
}

function formatGameClock(cal: GameCalendar): string {
  const hh = String(cal.hour).padStart(2, '0')
  const mm = String(cal.minute).padStart(2, '0')
  return `Ngày ${cal.day}/${cal.month} N${cal.year} · ${hh}:${mm} (${PHASE_LABELS[cal.dayPhase]})`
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
        {formatGameClock(village.calendar)} ·{' '}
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
