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
      aria-label="Bản đồ tương tác của làng. Dùng WASD hoặc mũi tên để di chuyển, cuộn chuột để thu phóng và nhấp trái để chọn ô."
    />
  )
}
