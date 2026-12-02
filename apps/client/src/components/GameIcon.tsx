export type GameIconName =
  | 'build'
  | 'villagers'
  | 'farm'
  | 'jobs'
  | 'warehouse'
  | 'animals'
  | 'fish'
  | 'production'
  | 'research'
  | 'culture'
  | 'community'
  | 'notifications'
  | 'settings'
  | 'market'
  | 'save'
  | 'help'
  | 'zoom-in'
  | 'zoom-out'
  | 'focus'
  | 'fullscreen'
  | 'close'
  | 'check'
  | 'warning'
  | 'wood'
  | 'stone'
  | 'bamboo'
  | 'rice'
  | 'water'
  | 'food'
  | 'coin'
  | 'housing'
  | 'happiness'
  | 'clock'
  | 'weather'
  | 'assign'
  | 'priority'
  | 'back'
  | 'cancel'
  | 'quest'
  | 'demolish'
  | 'auto'

const UI_BRAND_ASSETS = Object.freeze({
  basePath: '/assets/ui/langta/',
  logo: '/assets/ui/langta/brand/langta-logo.svg',
  mark: '/assets/ui/langta/brand/langta-mark.svg',
})

function getUiIconPath(name: GameIconName): string {
  return `/assets/ui/langta/icons/${name}.svg`
}

export function GameIcon({
  name,
  size = 20,
  alt = '',
  className = '',
}: {
  name: GameIconName
  size?: number
  alt?: string
  className?: string
}) {
  return (
    <img
      src={getUiIconPath(name)}
      width={size}
      height={size}
      alt={alt}
      aria-hidden={alt === '' ? true : undefined}
      className={`lt-icon ${className}`.trim()}
      draggable={false}
    />
  )
}

export function LangTaLogo({
  variant = 'full',
  height = 44,
  className = '',
}: {
  variant?: 'full' | 'mark'
  height?: number
  className?: string
}) {
  const src = variant === 'full' ? UI_BRAND_ASSETS.logo : UI_BRAND_ASSETS.mark
  return (
    <img
      src={src}
      alt="Làng Ta"
      height={height}
      className={`lt-brand-${variant} ${className}`.trim()}
      draggable={false}
    />
  )
}
