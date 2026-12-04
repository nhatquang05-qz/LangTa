import { useEffect, useState } from 'react'
import type { LocalWorldSummary, CloudWorldRecord } from '@langta/shared'
import { loadCloudWorld, checkpoint } from '../services/autosave'
import { apiClient } from '../services/apiClient'
import { deleteLocalWorld, listLocalWorlds } from '../services/localSaveDb'
import { useGameView } from '../game/bridge'

export function SaveAccountPanel() {
  const open = useGameView((s) => s.activePanel === 'saveAccountPanel')
  const village = useGameView((s) => s.village)
  const authUser = useGameView((s) => s.authUser)
  const saveStatus = useGameView((s) => s.saveStatus)
  const currentWorldName = useGameView((s) => s.currentWorldName)
  const toggleSaveAccountPanel = useGameView((s) => s.toggleSaveAccountPanel)
  const setAuthUser = useGameView((s) => s.setAuthUser)
  const saveLocalAction = useGameView((s) => s.saveLocalAction)
  const loadLocalAction = useGameView((s) => s.loadLocalAction)
  const exportSaveJson = useGameView((s) => s.exportSaveJson)
  const importSaveJson = useGameView((s) => s.importSaveJson)

  const [localWorlds, setLocalWorlds] = useState<LocalWorldSummary[]>([])
  const [cloudWorlds, setCloudWorlds] = useState<CloudWorldRecord[]>([])
  const [worldNameInput, setWorldNameInput] = useState(currentWorldName)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authMsg, setAuthMsg] = useState('')
  const [importText, setImportText] = useState('')

  const refreshLocal = () => {
    listLocalWorlds()
      .then(setLocalWorlds)
      .catch(() => setLocalWorlds([]))
  }

  useEffect(() => {
    if (open) refreshLocal()
  }, [open, saveStatus])
  useEffect(() => {
    let active = true
    if (open && authUser)
      void apiClient.listWorlds().then((r) => {
        if (active && r.ok) setCloudWorlds(r.data)
      })
    return () => {
      active = false
    }
  }, [open, authUser, saveStatus])

  if (!open || !village) return null

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthMsg('')
    const res =
      authMode === 'login'
        ? await apiClient.login({ identifier: username, password })
        : await apiClient.register({ username, email, password })
    if (!res.ok) {
      setAuthMsg(res.error.message)
      return
    }
    setAuthUser(res.data.user)
    setPassword('')
    setAuthMsg(`Đã đăng nhập: ${res.data.user.displayName}`)
  }

  const handleLogout = async () => {
    await apiClient.logout()
    setAuthUser(null)
    setAuthMsg('Đã đăng xuất. Bản lưu cục bộ vẫn được giữ nguyên.')
  }

  return (
    <section
      aria-label="Lưu game và tài khoản"
      className="save-account-panel"
      data-testid="save-account-panel"
    >
      <div className="section-head">
        <h2>Lưu game & Tài khoản</h2>
        <button
          type="button"
          className="ghost-btn"
          onClick={toggleSaveAccountPanel}
        >
          Đóng
        </button>
      </div>

      <div className="inspector-block">
        <strong>Lưu cục bộ (IndexedDB · Offline Paused)</strong>
        <div className="hint">Trạng thái: {saveStatus}</div>
        <div className="seed-row" style={{ marginTop: '0.35rem' }}>
          <input
            aria-label="Tên làng lưu"
            value={worldNameInput}
            onChange={(e) => setWorldNameInput(e.target.value)}
          />
          <button
            type="button"
            className="primary"
            onClick={async () => {
              await saveLocalAction(worldNameInput)
              refreshLocal()
            }}
          >
            Lưu ngay
          </button>
        </div>
        <div className="switches" style={{ marginTop: '0.35rem' }}>
          <button
            type="button"
            onClick={() => {
              const json = exportSaveJson()
              if (json) {
                setImportText(json)
                setAuthMsg('Đã xuất JSON snapshot vào khung bên dưới.')
              }
            }}
          >
            Xuất JSON
          </button>
          <button
            type="button"
            disabled={!importText.trim()}
            onClick={() => importSaveJson(importText)}
          >
            Nhập JSON
          </button>
        </div>
        <textarea
          aria-label="JSON bản lưu"
          rows={2}
          placeholder="Dán JSON bản lưu để nhập..."
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          style={{ width: '100%', marginTop: '0.35rem', fontSize: '0.75rem' }}
        />

        {localWorlds.length > 0 && (
          <div style={{ marginTop: '0.5rem' }}>
            <strong>Danh sách làng đã lưu ({localWorlds.length})</strong>
            {localWorlds.map((w) => (
              <div key={w.worldId} className="mode-row">
                <span>
                  <strong>{w.worldName}</strong> · Cấp {w.villageLevel} ·{' '}
                  {w.population} dân · Ngày {w.gameDay}
                </span>
                <div className="switches">
                  <button
                    type="button"
                    onClick={() => loadLocalAction(w.worldId)}
                  >
                    Tải
                  </button>
                  <button
                    type="button"
                    className="danger-btn"
                    onClick={async () => {
                      if (!window.confirm(`Xóa làng "${w.worldName}"?`)) return
                      await checkpoint()
                      if (useGameView.getState().currentWorldId === w.worldId)
                        useGameView.setState({
                          village: null,
                          world: null,
                          currentWorldId: crypto.randomUUID(),
                          saveRevision: 0,
                          activePanel: null,
                          activeModal: 'menu',
                        })
                      await deleteLocalWorld(w.worldId)
                      refreshLocal()
                    }}
                  >
                    Xóa
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="inspector-block">
        <strong>Tài khoản & Đồng bộ Cloud</strong>
        {authUser &&
          cloudWorlds.map((w) => (
            <div className="mode-row" key={w.id}>
              <span>
                {w.worldName} · rev {w.latestSaveRevision}
              </span>
              <button
                onClick={() => {
                  void loadCloudWorld(w.id).catch((e: unknown) =>
                    setAuthMsg(
                      e instanceof Error ? e.message : 'Không thể tải cloud',
                    ),
                  )
                }}
              >
                Tải cloud
              </button>
            </div>
          ))}
        {authUser ? (
          <div>
            <p className="hint">
              Đang đăng nhập: <strong>{authUser.displayName}</strong> (
              {authUser.email})
            </p>
            <button type="button" onClick={handleLogout}>
              Đăng xuất
            </button>
          </div>
        ) : (
          <form onSubmit={handleAuthSubmit}>
            <p className="hint">
              Chế độ Khách (Guest Mode) — bạn có thể chơi & lưu cục bộ không cần
              đăng nhập.
            </p>
            <div className="switches" style={{ marginBottom: '0.35rem' }}>
              <button
                type="button"
                aria-pressed={authMode === 'login'}
                onClick={() => setAuthMode('login')}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                aria-pressed={authMode === 'register'}
                onClick={() => setAuthMode('register')}
              >
                Đăng ký
              </button>
            </div>
            <input
              placeholder="Tên đăng nhập"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            {authMode === 'register' && (
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            )}
            <input
              type="password"
              placeholder="Mật khẩu (≥ 8 ký tự)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button type="submit" className="primary">
              {authMode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
            </button>
          </form>
        )}
        {authMsg && <p className="hint">{authMsg}</p>}
      </div>
    </section>
  )
}
