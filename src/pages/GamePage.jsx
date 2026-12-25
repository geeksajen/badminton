import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { usePlayerCard } from '../contexts/PlayerCardContext'
import { setPageTitle } from '../site'
import {
  NAME_MAX,
  PARTY_MAX,
  SIGNUPS_MAX,
  feeText,
  gameState,
  gameTime,
  inviteText,
  levelText,
  seating,
} from '../utils/games'
import {
  cancelGame,
  deleteGame,
  fetchContact,
  joinGame,
  leaveGame,
  reduceParty,
  watchGame,
} from '../utils/gamesStore'
import { taipeiNow } from '../utils/schedule'
import { fetchVenues, matchVenue, navigateUrl } from '../utils/venues'

const btnCls =
  'flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold hover:bg-slate-50 disabled:opacity-60 '
const outlineBtn = btnCls + 'text-slate-700'
const dangerBtn = btnCls + 'text-rose-700'

// 先到有 LINE 預覽圖文的靜態頁，再轉進網站；openExternalBrowser 讓 LINE 改用手機瀏覽器開啟，
// 才能用 Google 登入。
function gameShareUrl(id) {
  const root = window.location.href.split('#')[0].split('?')[0]
  return new URL(`game.html?g=${id}&openExternalBrowser=1`, root).href
}

// 單一場揪團（/games/:id），免登入就能看，登入後才能報名。
export default function GamePage() {
  const { id } = useParams()
  const { user, loading: authLoading, isSystemAdmin } = useAuth()
  const navigate = useNavigate()
  const [state, setState] = useState({ id: null, game: null, error: '' })
  const [now, setNow] = useState(() => taipeiNow())
  const [venues, setVenues] = useState([])
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(
    () =>
      watchGame(
        id,
        (game) => setState({ id, game, error: '' }),
        (err) => {
          console.error('讀取揪團失敗（請確認 firestore.rules 已發佈）', err)
          setState({ id, game: null, error: '目前讀不到這場揪團，請重新整理頁面再試一次。' })
        },
      ),
    [id],
  )

  // 頁面開著時，時間到了要自動停止報名。
  useEffect(() => {
    const timer = setInterval(() => setNow(taipeiNow()), 30 * 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    fetchVenues()
      .then((d) => setVenues(d.venues))
      .catch((err) => console.error(err)) // 沒有球館資料時只是少了地址和導航
  }, [])

  const { game } = state
  const place = game?.place
  useEffect(() => {
    setPageTitle(place ? `${place}臨打` : '臨打揪團')
  }, [place])
  const venue = useMemo(() => matchVenue(place, venues), [place, venues])

  if (state.error) {
    return (
      <p className="rounded-xl bg-rose-50 px-4 py-6 text-center text-sm text-rose-700">
        {state.error}
      </p>
    )
  }
  if (state.id !== id || authLoading) {
    return <p className="py-20 text-center text-slate-500">載入中…</p>
  }
  if (!game) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-xl font-bold text-slate-800">找不到這場揪團</h1>
        <p className="mt-2 text-sm text-slate-600">可能已經下架，或是連結不完整。</p>
        <Link
          to="/games"
          className="mt-5 inline-block rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-600"
        >
          看其他揪團
        </Link>
      </div>
    )
  }

  const status = gameState(game, now)
  const active = status === 'open' || status === 'full'
  const { rows, left, waiting } = seating(game)
  const isHost = user?.uid === game.host_uid
  const mine = rows.find((r) => r.uid === user?.uid)

  // 執行一個動作；成功後名單會由 watchGame 自動更新。
  const run = async (action, failed = '沒有成功，請稍後再試一次。') => {
    setBusy(true)
    setNotice('')
    try {
      await action()
      return true
    } catch (err) {
      console.error(err)
      setNotice(failed)
      return false
    } finally {
      setBusy(false)
    }
  }

  const cancel = () => {
    if (!window.confirm('確定要取消這場揪團嗎？取消後不能恢復，請記得到群組通知大家。')) return
    run(() => cancelGame(id))
  }
  const remove = async () => {
    if (!window.confirm('確定要刪除這場揪團嗎？刪除後不能恢復。')) return
    if (await run(() => deleteGame(id))) navigate('/games', { replace: true })
  }
  const kick = (row) => {
    if (window.confirm(`確定要把「${row.name}」移出名單嗎？`)) run(() => leaveGame(id, row.uid))
  }

  return (
    <div className="mx-auto max-w-4xl">
      <Link to="/games" className="text-sm font-bold text-brand-700 hover:underline">
        所有揪團
      </Link>

      {status === 'cancelled' && <Banner>這場已經取消了。</Banner>}
      {status === 'started' && <Banner>這場正在進行，已停止報名。</Banner>}
      {status === 'ended' && <Banner>這場已經結束了。</Banner>}

      <div className="mt-3 grid items-start gap-4 md:grid-cols-[1.2fr_1fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-lg font-bold text-brand-700">{gameTime(game, now)}</p>
          <h1 className="mt-1 break-words text-2xl font-bold text-slate-800">{game.place}</h1>
          {venue && (
            <p className="mt-1 text-sm text-slate-600">
              {venue.address}
              <a
                href={navigateUrl(venue)}
                target="_blank"
                rel="noreferrer"
                className="ml-2 whitespace-nowrap font-bold text-brand-700 underline"
              >
                導航
              </a>
            </p>
          )}
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[15px]">
            <Fact label="程度">{levelText(game.levels)}</Fact>
            <Fact label="費用">{feeText(game.fee)}</Fact>
            <Fact label="團主">{game.host_name}</Fact>
            {game.note && <Fact label="備註">{game.note}</Fact>}
            {(isHost || mine) && <Contact id={id} isHost={isHost} uid={user.uid} />}
          </dl>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-xl font-bold text-slate-800">
            {!active ? '報名名單' : left > 0 ? `還缺 ${left} 位` : '已額滿'}
            <span className="ml-2 text-sm font-semibold text-slate-500">
              {game.slots - left}/{game.slots} 位
              {waiting > 0 && `，候補 ${waiting} 位`}
            </span>
          </h2>

          {rows.length > 0 ? (
            <ol className="mt-3 divide-y divide-slate-100">
              {rows.map((r, i) => (
                <li key={r.uid} className="flex items-center gap-3 py-2.5">
                  <span className="w-5 shrink-0 text-right text-sm font-bold text-slate-500">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 break-words font-semibold text-slate-800">
                    {r.name}
                    {r.n > 1 && <span className="text-slate-600"> +{r.n - 1}</span>}
                    {r.uid === user?.uid && <span className="text-brand-700">（你）</span>}
                  </span>
                  <SeatTag row={r} />
                  {isHost && active && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => kick(r)}
                      aria-label={`移除 ${r.name}`}
                      className="shrink-0 px-1 py-1 text-sm font-semibold text-slate-500 underline hover:text-rose-700"
                    >
                      移除
                    </button>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-3 text-sm text-slate-600">
              {!active
                ? '沒有人報名。'
                : isHost
                  ? '還沒有人報名，把連結貼到群組吧。'
                  : '還沒有人報名，來當第一個。'}
            </p>
          )}

          {!isHost && mine && status !== 'ended' && (
            <MySeat
              row={mine}
              busy={busy}
              onReduce={() => run(() => reduceParty(id, mine.uid, mine.n - 1))}
              onLeave={() => {
                if (window.confirm('確定要取消報名嗎？之後再報名會排到最後面。')) {
                  run(() => leaveGame(id, mine.uid))
                }
              }}
            />
          )}
          {!isHost && !mine && active && rows.length < SIGNUPS_MAX && (
            <JoinForm
              left={left}
              busy={busy}
              onJoin={(name, n) =>
                run(
                  () => joinGame(id, user.uid, name, n),
                  '報名沒有成功，這場可能剛剛取消了，請重新整理再試一次。',
                )
              }
            />
          )}
          {!isHost && !mine && active && rows.length >= SIGNUPS_MAX && (
            <p className="mt-4 text-sm text-slate-600">候補也滿了，看看其他場次吧。</p>
          )}
          {notice && (
            <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {notice}
            </p>
          )}
        </section>
      </div>

      {active && <Invite text={inviteText(game, gameShareUrl(id), now)} />}

      {(isHost || isSystemAdmin) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {isHost && active && (
            <Link to={`/games/${id}/edit`} className={outlineBtn}>
              編輯
            </Link>
          )}
          {isHost && (
            <Link to={`/games/new?copy=${id}`} className={outlineBtn}>
              照這場再開一場
            </Link>
          )}
          {isHost && active && (
            <button
              type="button"
              disabled={busy}
              onClick={cancel}
              className={dangerBtn}
            >
              取消這場
            </button>
          )}
          {isSystemAdmin && (
            <button
              type="button"
              disabled={busy}
              onClick={remove}
              className={dangerBtn}
            >
              刪除（管理員）
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function Banner({ children }) {
  return (
    <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 font-bold text-amber-800">{children}</p>
  )
}

function Fact({ label, children }) {
  return (
    <>
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 whitespace-pre-wrap break-words text-slate-800">{children}</dd>
    </>
  )
}

function Contact({ id, isHost, uid }) {
  const [text, setText] = useState('')
  useEffect(() => {
    let alive = true
    fetchContact(id)
      .then((t) => alive && setText(t))
      .catch((err) => console.error(err))
    return () => {
      alive = false
    }
  }, [id, uid])
  if (!text) return null
  return (
    <Fact label="聯絡">
      {text}
      <span className="block text-sm text-slate-500">
        {isHost ? '只有報名的人看得到' : '只給報名的人看，請不要轉傳'}
      </span>
    </Fact>
  )
}

function SeatTag({ row }) {
  const partial = row.inside > 0 && row.waiting > 0
  return (
    <span
      className={
        'shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ' +
        (row.waiting > 0 ? 'bg-amber-100 text-amber-800' : 'bg-brand-100 text-brand-700')
      }
    >
      {partial ? `正取 ${row.inside}、候補 ${row.waiting}` : row.waiting > 0 ? '候補' : '正取'}
    </span>
  )
}

function MySeat({ row, busy, onReduce, onLeave }) {
  let message = '你已經報名，球場見。'
  if (row.inside === 0) message = '你在候補名單，有人取消就會依順序自動遞補，記得回來看看。'
  else if (row.waiting > 0) message = `你們有 ${row.inside} 位正取，另外 ${row.waiting} 位在候補。`
  return (
    <div className="mt-4 rounded-xl bg-brand-50 p-4">
      <p className="font-bold text-slate-800">{message}</p>
      <div className="mt-3 flex gap-2">
        {row.n > 1 && (
          <button type="button" disabled={busy} onClick={onReduce} className={outlineBtn}>
            少帶一位
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={onLeave}
          className={dangerBtn}
        >
          取消報名
        </button>
      </div>
    </div>
  )
}

function JoinForm({ left, busy, onJoin }) {
  const { user } = useAuth()
  const { card } = usePlayerCard()
  const { pathname } = useLocation()
  const [typed, setTyped] = useState(null) // null = 還沒改過，用預設暱稱
  const [n, setN] = useState(1)

  const action = left >= n ? `報名 +${n}` : left > 0 ? `報名 +${n}（部分候補）` : `排候補 +${n}`

  if (!user) {
    return (
      <Link
        to="/login"
        state={{ from: { pathname } }}
        className="mt-4 block rounded-xl bg-brand-700 px-4 py-3 text-center font-bold text-white hover:bg-brand-600"
      >
        {left > 0 ? '登入後報名 +1' : '登入後排候補'}
      </Link>
    )
  }

  const name = typed ?? (card?.name || user.displayName || '').slice(0, NAME_MAX)
  return (
    <form
      className="mt-4 border-t border-slate-200 pt-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (name.trim()) onJoin(name.trim(), n)
      }}
    >
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <label className="block min-w-0 text-sm font-bold text-slate-700">
          暱稱
          <input
            required
            value={name}
            onChange={(e) => setTyped(e.target.value)}
            maxLength={NAME_MAX}
            className="mt-1.5 block w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base font-normal outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
        </label>
        <label className="block text-sm font-bold text-slate-700">
          人數
          <select
            value={n}
            onChange={(e) => setN(Number(e.target.value))}
            className="mt-1.5 block h-[46px] rounded-xl border border-slate-300 bg-white px-3 text-base font-normal outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          >
            {Array.from({ length: PARTY_MAX }, (_, i) => (
              <option key={i} value={i + 1}>
                {i === 0 ? '只有我' : `我和 ${i} 位朋友`}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="mt-2 text-sm text-slate-500">暱稱會顯示在名單上，看得到這頁的人都看得到。</p>
      <button
        type="submit"
        disabled={busy || !name.trim()}
        className="mt-3 h-12 w-full rounded-xl bg-brand-700 font-bold text-white hover:bg-brand-600 disabled:opacity-60"
      >
        {busy ? '送出中…' : action}
      </button>
    </form>
  )
}

function Invite({ text }) {
  const [note, setNote] = useState('')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setNote('已複製，貼到群組就可以了。')
    } catch (err) {
      console.error(err)
      setNote('這個瀏覽器不能自動複製，請長按上面的文字複製。')
    }
  }
  return (
    <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-bold text-slate-800">揪球友一起來</h2>
      <p className="mt-2 whitespace-pre-wrap break-all rounded-xl bg-slate-100 px-4 py-3 text-sm leading-relaxed text-slate-700">
        {text}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <a
          href={`https://line.me/R/share?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-11 items-center rounded-xl bg-[#06703a] px-5 py-2 text-sm font-bold text-white hover:bg-[#085c31]"
        >
          傳到 LINE
        </a>
        <button type="button" onClick={copy} className={outlineBtn}>
          複製文字和連結
        </button>
        {note && (
          <span role="status" className="text-sm text-slate-600">
            {note}
          </span>
        )}
      </div>
    </section>
  )
}
