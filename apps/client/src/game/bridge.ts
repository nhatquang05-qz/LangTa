import { create } from 'zustand'

interface ViewState {
  ready: boolean
  gridVisible: boolean
  setReady: (ready: boolean) => void
  toggleGrid: () => void
}
export const useGameView = create<ViewState>((set) => ({
  ready: false,
  gridVisible: false,
  setReady: (ready) => set({ ready }),
  toggleGrid: () => set((state) => ({ gridVisible: !state.gridVisible })),
}))
