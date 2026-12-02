import { useEffect, useRef } from 'react'
import { mountGame } from './lifecycle'
export function PhaserGame() {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (host.current) return mountGame(host.current)
  }, [])
  return (
    <div
      className="game-host"
      ref={host}
      role="img"
      aria-label="Toàn cảnh làng với mái ngói, ruộng lúa và dòng sông"
    />
  )
}
