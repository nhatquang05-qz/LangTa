import type {
  ApiResponseBody,
  AuthUser,
  CloudSaveRecord,
  CloudWorldRecord,
  RegionId,
  SaveSnapshot,
  SaveType,
} from '@langta/shared'

const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ??
  'http://localhost:4000'

async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<ApiResponseBody<T>> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: init.signal ?? AbortSignal.timeout(15000),
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    })
    const json = (await res.json()) as ApiResponseBody<T>
    return json
  } catch {
    return {
      ok: false,
      error: {
        code: 'NETWORK_ERROR',
        message: 'Không thể kết nối máy chủ. Bạn vẫn có thể lưu cục bộ.',
      },
    }
  }
}

export const apiClient = {
  me: () => apiFetch<{ user: AuthUser }>('/api/v1/auth/me'),
  register: (body: {
    username: string
    email: string
    password: string
    displayName?: string
  }) =>
    apiFetch<{ user: AuthUser }>('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  login: (body: { identifier: string; password: string }) =>
    apiFetch<{ user: AuthUser }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  logout: () =>
    apiFetch<{ loggedOut: boolean }>('/api/v1/auth/logout', { method: 'POST' }),
  listWorlds: () => apiFetch<CloudWorldRecord[]>('/api/v1/worlds'),
  createWorld: (body: {
    worldName: string
    worldSeed: string
    worldRegion: RegionId
    worldWidth: number
    worldHeight: number
  }) =>
    apiFetch<CloudWorldRecord>('/api/v1/worlds', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  saveSnapshot: (
    worldId: string,
    snapshot: SaveSnapshot,
    expectedRevision: number,
    saveType: SaveType,
    idempotencyKey: string,
  ) =>
    apiFetch<{ save: CloudSaveRecord; deduplicated: boolean }>(
      `/api/v1/worlds/${encodeURIComponent(worldId)}/saves`,
      {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({ snapshot, expectedRevision, saveType }),
      },
    ),
  loadLatestSave: (worldId: string) =>
    apiFetch<{ snapshot: SaveSnapshot; saveRevision: number }>(
      `/api/v1/worlds/${encodeURIComponent(worldId)}/saves/latest`,
    ),
}
