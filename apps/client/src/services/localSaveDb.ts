import type { LocalWorldSummary, SaveSnapshot } from '@langta/shared'

const DB_NAME = 'langta_local_saves'
const DB_VERSION = 1
const STORE_NAME = 'snapshots'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'metadata.worldId' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'))
  })
}

export async function saveLocalSnapshot(snapshot: SaveSnapshot): Promise<void> {
  const db = await openDb()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(snapshot)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'))
    })
  } finally {
    db.close()
  }
}

export async function loadLocalSnapshot(
  worldId: string,
): Promise<SaveSnapshot | null> {
  const db = await openDb()
  try {
    return await new Promise<SaveSnapshot | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).get(worldId)
      req.onsuccess = () => resolve((req.result as SaveSnapshot) ?? null)
      req.onerror = () =>
        reject(req.error ?? new Error('IndexedDB read failed'))
    })
  } finally {
    db.close()
  }
}

export async function listLocalWorlds(): Promise<LocalWorldSummary[]> {
  const db = await openDb()
  try {
    const all = await new Promise<SaveSnapshot[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).getAll()
      req.onsuccess = () => resolve((req.result as SaveSnapshot[]) ?? [])
      req.onerror = () =>
        reject(req.error ?? new Error('IndexedDB list failed'))
    })
    return all
      .map((s) => ({
        worldId: s.metadata.worldId,
        worldName: s.metadata.worldName,
        regionId: s.metadata.regionId,
        seed: s.state.world.seed,
        width: s.state.world.width,
        height: s.state.world.height,
        villageLevel: s.metadata.villageLevel,
        population: s.metadata.population,
        gameDay: s.metadata.gameDay,
        saveRevision: s.metadata.saveRevision,
        lastPlayedAt: s.metadata.createdAt,
        storageKind: 'local' as const,
      }))
      .sort((a, b) => b.lastPlayedAt.localeCompare(a.lastPlayedAt))
  } finally {
    db.close()
  }
}

export async function deleteLocalWorld(worldId: string): Promise<void> {
  const db = await openDb()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(worldId)
      tx.oncomplete = () => resolve()
      tx.onerror = () =>
        reject(tx.error ?? new Error('IndexedDB delete failed'))
    })
  } finally {
    db.close()
  }
}
