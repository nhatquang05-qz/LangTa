import type { InputMode, ScreenPosition, SelectionTarget } from '@langta/shared'

export const INPUT_MODES: readonly InputMode[] = [
  'default',
  'inspect',
  'build',
  'demolish',
  'terraform',
  'move_target',
]

export const ACTIVE_INPUT_MODES: readonly InputMode[] = ['default', 'inspect']

export function isValidInputMode(mode: string): mode is InputMode {
  return (INPUT_MODES as readonly string[]).includes(mode)
}

export function transitionInputMode(
  current: InputMode,
  next: InputMode,
): { mode: InputMode; clearSelection: boolean } {
  if (!isValidInputMode(next)) return { mode: current, clearSelection: false }
  const clearSelection =
    current !== next && next !== 'inspect' && next !== 'move_target'
  return { mode: next, clearSelection }
}

export function exceedsDragThreshold(
  start: ScreenPosition,
  current: ScreenPosition,
  thresholdPx: number,
): boolean {
  return Math.hypot(current.x - start.x, current.y - start.y) >= thresholdPx
}

export function shouldIgnoreKeyboardTarget(
  target: { tagName?: string; isContentEditable?: boolean } | null,
): boolean {
  if (!target) return false
  if (target.isContentEditable) return true
  const tag = target.tagName?.toUpperCase()
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

export function resetSelection(): SelectionTarget | null {
  return null
}
