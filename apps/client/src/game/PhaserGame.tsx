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
      aria-label="Bản đồ địa hình của làng. Chạm hoặc rê chuột để xem thông tin ô."
    />
  )
}
