export interface AudioSettingsState {
  master: number
  music: number
  ambient: number
  effects: number
  ui: number
  muted: boolean
  muteWhenInactive: boolean
}

const DEFAULT_AUDIO_SETTINGS: AudioSettingsState = {
  master: 0.6,
  music: 0.4,
  ambient: 0.4,
  effects: 0.7,
  ui: 0.6,
  muted: false,
  muteWhenInactive: true,
}

const STORAGE_KEY = 'langta_audio_settings_v1'

class AudioManager {
  private ctx: AudioContext | null = null
  private settings: AudioSettingsState = { ...DEFAULT_AUDIO_SETTINGS }
  private lastSfxAt = 0

  constructor() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        this.settings = { ...DEFAULT_AUDIO_SETTINGS, ...JSON.parse(saved) }
      }
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  getSettings(): AudioSettingsState {
    return { ...this.settings }
  }

  updateSettings(patch: Partial<AudioSettingsState>): AudioSettingsState {
    this.settings = { ...this.settings, ...patch }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings))
    } catch {
      // Ignore storage quota errors
    }
    return this.getSettings()
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    if (this.settings.muted) return null
    if (this.settings.muteWhenInactive && document.hidden) return null
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      if (!Ctor) return null
      this.ctx = new Ctor()
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  private playTone(
    freq: number,
    durationSec: number,
    channel: 'ui' | 'effects',
    type: OscillatorType = 'sine',
  ) {
    const nowMs = performance.now()
    if (nowMs - this.lastSfxAt < 60) return // Prevent per-tick spam
    this.lastSfxAt = nowMs

    const ctx = this.ensureContext()
    if (!ctx) return
    const gainLevel =
      this.settings.master *
      (channel === 'ui' ? this.settings.ui : this.settings.effects) *
      0.15
    if (gainLevel <= 0.001) return

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.value = freq
    gain.gain.setValueAtTime(gainLevel, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      ctx.currentTime + durationSec,
    )
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + durationSec)
  }

  // Vietnamese pentatonic scale (C5=523, D5=587, E5=659, G5=784, A5=880)
  playUiClick() {
    this.playTone(587.33, 0.06, 'ui', 'triangle')
  }

  playBuildConfirm() {
    this.playTone(523.25, 0.09, 'effects', 'triangle')
  }

  playLevelUp() {
    this.playTone(783.99, 0.18, 'effects', 'sine')
  }

  playError() {
    this.playTone(220, 0.12, 'ui', 'sawtooth')
  }

  dispose() {
    if (this.ctx) {
      void this.ctx.close().catch(() => {})
      this.ctx = null
    }
  }
}

export const audioManager = new AudioManager()
