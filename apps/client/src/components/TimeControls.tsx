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

// Fixed Game Time (1x): read-only display without speed-up/slow-down controls.
export function TimeControls() {
  const village = useGameView((s) => s.village)
  if (!village) return null

  return (
    <div className="time-controls" aria-label="Đồng hồ làng">
      <span className="time-readout" data-testid="game-clock">
        {formatGameClock(village.calendar)}
      </span>
    </div>
  )
}
