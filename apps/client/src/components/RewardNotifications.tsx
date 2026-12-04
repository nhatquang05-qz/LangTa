import { useEffect } from 'react'
import { useGameView } from '../game/bridge'

export function RewardNotifications() {
  const notifications = useGameView((s) => s.notifications)
  useEffect(() => {
    if (!notifications.length) return
    const timer = setTimeout(
      () => useGameView.getState().clearNotifications(),
      3500,
    )
    return () => clearTimeout(timer)
  }, [notifications])
  return (
    <div className="reward-notifications" role="status" aria-live="polite">
      {notifications.map((n) => (
        <div key={n.id}>{n.message}</div>
      ))}
    </div>
  )
}
