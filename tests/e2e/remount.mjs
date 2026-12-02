import { createElement, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { PhaserGame } from '/src/game/PhaserGame.tsx'
import { useGameView } from '/src/game/bridge.ts'
const host = document.querySelector('#root')
host.style.width = '480px'
host.style.height = '240px'
const result = document.querySelector('output')
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
async function waitFor(condition) {
  const deadline = performance.now() + 6000
  while (!condition()) {
    if (performance.now() > deadline)
      throw Error('Timed out waiting for canvas lifecycle')
    await frame()
  }
}
let maxCanvases = 0
const observer = new MutationObserver(() => {
  maxCanvases = Math.max(maxCanvases, host.querySelectorAll('canvas').length)
})
observer.observe(host, { subtree: true, childList: true })
try {
  let previousHost
  for (let i = 0; i < 4; i++) {
    const root = createRoot(host)
    root.render(createElement(StrictMode, null, createElement(PhaserGame)))
    await waitFor(
      () =>
        useGameView.getState().ready &&
        host.querySelectorAll('canvas').length === 1,
    )
    const canvas = host.querySelector('canvas')
    if (previousHost?.querySelector('canvas'))
      throw Error('Previous game still owns its canvas')
    previousHost = canvas.parentElement
    root.unmount()
    if (i === 3) await waitFor(() => canvas.parentNode === null)
  }
  if (maxCanvases !== 1 || host.querySelector('canvas'))
    throw Error('Unexpected canvas count')
  result.textContent = 'PASS'
} catch (error) {
  result.textContent = 'FAIL ' + error.message
} finally {
  observer.disconnect()
}
