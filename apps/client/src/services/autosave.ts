import { catalogs } from '@langta/game-data'
import { restoreVillageFromSnapshot } from '@langta/simulation'
import type { SaveSnapshot } from '@langta/shared'
import { useGameView } from '../game/bridge'
import { apiClient } from './apiClient'
import { listLocalWorlds, loadLocalSnapshot } from './localSaveDb'

let bootstrap: Promise<void> | undefined
let saving: Promise<void> | undefined
let lastSaved: unknown
const pendingCloud = new Map<string, { snapshot: SaveSnapshot; key: string }>()
const conflicts = new Set<string>()
const failures = new Map<string, number>()
const synced = new Map<string, string>()
let cloudSaving: Promise<void> | undefined

async function syncCloud(snapshot: SaveSnapshot) {
  const user = useGameView.getState().authUser
  if (!user)
    throw new Error('Phiên đăng nhập đã thay đổi. Bản cục bộ vẫn được giữ.')
  const bindingKey = `langta-cloud:${user.id}:${snapshot.metadata.worldId}`
  if (conflicts.has(bindingKey))
    throw new Error(
      'Cloud có bản mới hơn. Tải bản cloud để giải quyết xung đột.',
    )
  if ((failures.get(bindingKey) ?? 0) >= 3)
    throw new Error(
      'Mất kết nối · Đã dừng thử lại. Sẽ thử lại khi kết nối trở lại.',
    )
  if (synced.get(bindingKey) === snapshot.metadata.checksum) return
  let binding = JSON.parse(localStorage.getItem(bindingKey) ?? 'null') as {
    id: string
    revision: number
  } | null
  if (!binding) {
    const created = await apiClient.createWorld({
      worldName: snapshot.metadata.worldName,
      worldSeed: snapshot.state.world.seed,
      worldRegion: snapshot.metadata.regionId,
      worldWidth: snapshot.state.world.width,
      worldHeight: snapshot.state.world.height,
    })
    if (!created.ok) throw new Error(created.error.message)
    binding = { id: created.data.id, revision: 0 }
    localStorage.setItem(bindingKey, JSON.stringify(binding))
  }
  const pending = pendingCloud.get(bindingKey) ?? {
    snapshot,
    key: crypto.randomUUID(),
  }
  pendingCloud.set(bindingKey, pending)
  const result = await apiClient.saveSnapshot(
    binding.id,
    pending.snapshot,
    binding.revision,
    'autosave',
    pending.key,
  )
  if (!result.ok) {
    if (result.error.code === 'SAVE_CONFLICT') {
      conflicts.add(bindingKey)
      throw new Error(
        'Cloud có bản mới hơn. Tải bản cloud trong danh sách làng để tiếp tục đồng bộ.',
      )
    }
    throw new Error(result.error.message)
  }
  binding.revision = result.data.save.saveRevision
  localStorage.setItem(bindingKey, JSON.stringify(binding))
  pendingCloud.delete(bindingKey)
  synced.set(bindingKey, pending.snapshot.metadata.checksum)
  failures.delete(bindingKey)
}

export function checkpoint(): Promise<void> {
  if (saving) return saving.then(() => checkpoint())
  const initial = useGameView.getState()
  if (!initial.persistenceReady || !initial.village) return Promise.resolve()
  saving = (async () => {
    if (initial.village !== lastSaved) {
      await initial.saveLocalAction(undefined, 'autosave')
      if (useGameView.getState().saveStatus.startsWith('Lưu thất bại')) return
      lastSaved = initial.village
    }
    if (!initial.authUser || cloudSaving) return
    const snapshot = await loadLocalSnapshot(initial.currentWorldId)
    if (!snapshot) return
    const status = (saveStatus: string) => {
      if (useGameView.getState().currentWorldId === initial.currentWorldId)
        useGameView.setState({ saveStatus })
    }
    status('Đang đồng bộ…')
    const key = `langta-cloud:${initial.authUser.id}:${initial.currentWorldId}`
    cloudSaving = syncCloud(snapshot)
      .then(() => {
        status('Đã lưu · Đã đồng bộ')
      })
      .catch((error: unknown) => {
        failures.set(key, (failures.get(key) ?? 0) + 1)
        status(
          `Đã lưu cục bộ · ${error instanceof Error ? error.message : 'Mất kết nối'}`,
        )
      })
      .finally(() => {
        cloudSaving = undefined
      })
  })()
    .catch(() => {
      if (useGameView.getState().currentWorldId === initial.currentWorldId)
        useGameView.setState({
          saveStatus: 'Lưu thất bại (lỗi bộ nhớ trình duyệt)',
        })
    })
    .finally(() => {
      saving = undefined
    })
  return saving
}

/** One bootstrap across StrictMode mounts; timers and listeners belong to each mount. */
export function startAutosave(): () => void {
  bootstrap ??= (async () => {
    try {
      const worlds = await listLocalWorlds()
      if (worlds[0])
        await useGameView.getState().loadLocalAction(worlds[0].worldId)
    } finally {
      useGameView.setState({ persistenceReady: true })
    }
    const me = await apiClient.me()
    if (me.ok) useGameView.getState().setAuthUser(me.data.user)
  })().catch(() => {
    useGameView.setState({
      saveStatus: 'Không thể đọc lưu cục bộ',
      persistenceReady: true,
    })
  })
  let debounce: ReturnType<typeof setTimeout> | undefined
  const unsubscribe = useGameView.subscribe((state, prev) => {
    const a = state.village,
      b = prev.village
    if (!a || !b || !state.persistenceReady) return
    const command = a.clock.tick === b.clock.tick && a !== b
    const completedBuilding =
      a.buildings !== b.buildings &&
      Object.values(a.buildings).some(
        (building) => building.status !== b.buildings[building.id]?.status,
      )
    const inventoryChanged =
      a.resources !== b.resources &&
      Object.keys(a.resources).some((id) => a.resources[id] !== b.resources[id])
    const important =
      command ||
      completedBuilding ||
      a.world !== b.world ||
      inventoryChanged ||
      state.activeModal !== prev.activeModal ||
      state.authUser !== prev.authUser
    if (important && !debounce)
      debounce = setTimeout(() => {
        debounce = undefined
        void checkpoint()
      }, 2000)
  })
  const timer = setInterval(() => {
    void checkpoint()
  }, 30_000)
  const hidden = () => {
    if (document.hidden) void checkpoint()
  }
  const online = () => {
    failures.clear()
    void checkpoint()
  }
  const leaving = () => {
    void checkpoint()
  }
  document.addEventListener('visibilitychange', hidden)
  window.addEventListener('pagehide', leaving)
  window.addEventListener('online', online)
  return () => {
    unsubscribe()
    clearInterval(timer)
    clearTimeout(debounce)
    document.removeEventListener('visibilitychange', hidden)
    window.removeEventListener('pagehide', leaving)
    window.removeEventListener('online', online)
  }
}

export async function loadCloudWorld(worldId: string) {
  await checkpoint()
  await cloudSaving
  const result = await apiClient.loadLatestSave(worldId)
  if (!result.ok) throw new Error(result.error.message)
  const restored = restoreVillageFromSnapshot(result.data.snapshot, catalogs)
  if (!restored.ok) throw new Error('Bản cloud không hợp lệ')
  const user = useGameView.getState().authUser
  if (!user) return
  const localId = restored.snapshot.metadata.worldId
  const key = `langta-cloud:${user.id}:${localId}`
  localStorage.setItem(
    key,
    JSON.stringify({ id: worldId, revision: result.data.saveRevision }),
  )
  conflicts.delete(key)
  pendingCloud.delete(key)
  failures.delete(key)
  useGameView.getState().importSaveJson(JSON.stringify(restored.snapshot))
  await useGameView.getState().saveLocalAction(undefined, 'autosave')
}
