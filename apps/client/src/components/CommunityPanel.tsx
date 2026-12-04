import { useState } from 'react'
import { catalogs } from '@langta/game-data'
import { GAME_VERSION } from '@langta/shared'
import { getLocalMerchantOffers } from '@langta/simulation'
import { useGameView } from '../game/bridge'

type CommTab = 'merchant' | 'online' | 'feedback'

export function CommunityPanel() {
  const open = useGameView((s) => s.activePanel === 'communityPanel')
  const village = useGameView((s) => s.village)
  const authUser = useGameView((s) => s.authUser)
  const toggleCommunityPanel = useGameView((s) => s.toggleCommunityPanel)
  const buyMerchantAction = useGameView((s) => s.buyMerchantAction)
  const sellMerchantAction = useGameView((s) => s.sellMerchantAction)

  const [tab, setTab] = useState<CommTab>('merchant')
  const [fbCategory, setFbCategory] = useState<
    'bug' | 'suggestion' | 'balance' | 'ui'
  >('bug')
  const [fbText, setFbText] = useState('')
  const [fbStatus, setFbStatus] = useState('')

  if (!open || !village) return null

  const offers = getLocalMerchantOffers(village, catalogs)

  const submitFeedback = async (e: React.FormEvent) => {
    e.preventDefault()
    setFbStatus('Đang gửi góp ý...')
    try {
      const apiBase =
        (import.meta.env.VITE_API_URL as string | undefined)?.replace(
          /\/$/,
          '',
        ) ?? 'http://localhost:4000'
      const res = await fetch(`${apiBase}/api/v1/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          category: fbCategory,
          description: fbText,
          gameVersion: GAME_VERSION,
          includeDiagnostics: false,
        }),
      })
      if (res.ok) {
        setFbText('')
        setFbStatus('Cảm ơn bạn! Góp ý Beta đã được ghi nhận.')
      } else {
        setFbStatus('Máy chủ góp ý chưa phản hồi (nội dung tối thiểu 5 ký tự).')
      }
    } catch {
      setFbStatus(
        'Máy chủ backend chưa chạy tại localhost:4000. Bạn có thể ghi nhận lỗi qua GitHub Issues.',
      )
    }
  }

  return (
    <section
      aria-label="Giao thương và cộng đồng"
      className="community-panel"
      data-testid="community-panel"
    >
      <div className="section-head">
        <h2>Giao thương & Cộng đồng</h2>
        <button
          type="button"
          className="ghost-btn"
          onClick={toggleCommunityPanel}
        >
          Đóng
        </button>
      </div>

      <div className="switches" style={{ marginBottom: '0.5rem' }}>
        <button
          type="button"
          aria-pressed={tab === 'merchant'}
          onClick={() => setTab('merchant')}
        >
          Thương nhân NPC
        </button>
        <button
          type="button"
          aria-pressed={tab === 'online'}
          onClick={() => setTab('online')}
        >
          Cộng đồng Online
        </button>
        <button
          type="button"
          aria-pressed={tab === 'feedback'}
          onClick={() => setTab('feedback')}
        >
          Góp ý Beta
        </button>
      </div>

      {tab === 'merchant' && (
        <div>
          <p className="hint">
            <strong>Kinh tế cục bộ (Local Village Economy):</strong> Mua/bán
            trực tiếp bằng xu của làng ({village.resources.coin ?? 0} xu). Không
            liên kết ví Online.
          </p>
          {offers.map((o) => {
            const owned = village.resources[o.resourceId] ?? 0
            return (
              <div key={o.resourceId} className="inspector-block">
                <div>
                  <strong>{o.name}</strong> · Trong kho: {owned}
                </div>
                <div className="hint">
                  Mua: {o.buyPrice} xu · Bán: {o.sellPrice} xu
                </div>
                <div className="switches">
                  <button
                    type="button"
                    onClick={() => buyMerchantAction(o.resourceId, 2)}
                  >
                    Mua 2 ({o.buyPrice * 2} xu)
                  </button>
                  <button
                    type="button"
                    disabled={owned < 2}
                    onClick={() => sellMerchantAction(o.resourceId, 2)}
                  >
                    Bán 2 (+{o.sellPrice * 2} xu)
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {tab === 'online' && (
        <div className="inspector-block">
          <strong>Kinh tế & Xã hội Online (Server-Authoritative)</strong>
          <p className="hint">
            Tách biệt hoàn toàn với bản lưu cục bộ (không chuyển xu/hàng từ save
            lên Chợ Online). Hỗ trợ Bạn bè, Tham quan làng công khai (chỉ đọc),
            Hợp đồng hằng ngày, Chợ giao thương, Hợp tác xã & Bảng xếp hạng xác
            minh qua API <code>/api/v1</code>.
          </p>
          {authUser ? (
            <p className="hint">
              Đã kết nối tài khoản <strong>{authUser.displayName}</strong>.
            </p>
          ) : (
            <p className="hint">
              Hãy mở <strong>Lưu & Tài khoản</strong> để đăng nhập khi bật
              backend <code>npm run dev:server</code>.
            </p>
          )}
        </div>
      )}

      {tab === 'feedback' && (
        <form onSubmit={submitFeedback}>
          <p className="hint">
            Gửi báo lỗi hoặc đề xuất cho phiên bản{' '}
            <strong>{GAME_VERSION}</strong> (không tự gửi bản lưu hay thông tin
            cá nhân).
          </p>
          <select
            aria-label="Loại góp ý"
            value={fbCategory}
            onChange={(e) =>
              setFbCategory(
                e.target.value as 'bug' | 'suggestion' | 'balance' | 'ui',
              )
            }
          >
            <option value="bug">Báo lỗi</option>
            <option value="suggestion">Đề xuất tính năng</option>
            <option value="balance">Cân bằng game</option>
            <option value="ui">Giao diện / Trải nghiệm</option>
          </select>
          <textarea
            aria-label="Nội dung góp ý"
            rows={3}
            required
            minLength={5}
            placeholder="Mô tả chi tiết..."
            value={fbText}
            onChange={(e) => setFbText(e.target.value)}
          />
          <button type="submit" className="primary">
            Gửi góp ý Beta
          </button>
          {fbStatus && <p className="hint">{fbStatus}</p>}
        </form>
      )}
    </section>
  )
}
