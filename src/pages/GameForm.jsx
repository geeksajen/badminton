import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { usePlayerCard } from '../contexts/PlayerCardContext'
import { setPageTitle } from '../site'
import {
  CONTACT_MAX,
  FEE_MAX,
  NAME_MAX,
  NOTE_MAX,
  PLACE_MAX,
  SLOTS_MAX,
  bookableDates,
  gameError,
} from '../utils/games'
import { createGame, fetchContact, fetchGame, updateGame } from '../utils/gamesStore'
import { LEVELS } from '../utils/playstyle'
import { addDays, taipeiNow } from '../utils/schedule'
import { fetchVenues } from '../utils/venues'

const inputCls =
  'mt-1.5 block w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base font-normal outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100'
const labelCls = 'block text-sm font-bold text-slate-700'

const EMPTY = {
  host_name: '',
  place: '',
  date: '',
  start_time: '19:00',
  end_time: '21:00',
  levels: LEVELS,
  fee: '200',
  slots: '4',
  note: '',
  listed: true,
  contact: '',
}

// 開團（/games/new）、照舊的再開一場（/games/new?copy=編號）和編輯（/games/:id/edit）。
export default function GameForm() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const sourceId = id || params.get('copy')
  const { user } = useAuth()
  const { card } = usePlayerCard()
  const navigate = useNavigate()
  const [form, setForm] = useState(EMPTY)
  const [loading, setLoading] = useState(Boolean(sourceId))
  const [blocked, setBlocked] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [venues, setVenues] = useState([])
  const [placeOpen, setPlaceOpen] = useState(false)

  useEffect(() => {
    setPageTitle(id ? '編輯揪團' : '我要開團')
  }, [id])

  useEffect(() => {
    fetchVenues()
      .then((d) => setVenues(d.venues.filter((v) => !v.closed)))
      .catch((err) => console.error(err)) // 沒有球館清單時可以自己打字
  }, [])

  useEffect(() => {
    if (!sourceId) return
    let alive = true
    const load = async () => {
      try {
        const game = await fetchGame(sourceId)
        if (!alive) return
        if (!game || game.host_uid !== user.uid) {
          setBlocked('找不到這場揪團，或是你不是團主。')
          return
        }
        if (id && game.status === 'cancelled') {
          setBlocked('這場已經取消，不能再編輯。')
          return
        }
        const contact = await fetchContact(sourceId)
        if (!alive) return
        // 再開一場：預設排在下一個還沒過的同一個星期幾。
        let { date } = game
        if (!id) {
          const now = taipeiNow()
          do date = addDays(date, 7)
          while (`${date}T${game.start_time}` <= now)
        }
        const { host_name, place, start_time, end_time, levels, note, listed } = game
        setForm({
          host_name,
          place,
          date,
          start_time,
          end_time,
          levels,
          note,
          listed,
          contact,
          fee: String(game.fee),
          slots: String(game.slots),
        })
      } catch (err) {
        console.error(err)
        if (alive) setBlocked('目前讀不到這場揪團，請稍後再試。')
      } finally {
        if (alive) setLoading(false)
      }
    }
    load()
    return () => {
      alive = false
    }
  }, [id, sourceId, user.uid])

  // 新開的一場先帶入球友卡的暱稱，沒有就用帳號名稱；已經打字就不蓋掉。
  const defaultName = (card?.name || user.displayName || '').slice(0, NAME_MAX)
  useEffect(() => {
    if (!sourceId) setForm((f) => (f.host_name ? f : { ...f, host_name: defaultName }))
  }, [sourceId, defaultName])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const toggleLevel = (level) =>
    setForm((f) => ({
      ...f,
      levels: LEVELS.filter((l) => f.levels.includes(l) !== (l === level)),
    }))

  const suggestions = useMemo(() => {
    const clean = (s) => s.trim().replace(/台/g, '臺')
    const kw = clean(form.place)
    if (!kw) return []
    return venues.filter((v) => clean(v.name + v.district).includes(kw)).slice(0, 6)
  }, [venues, form.place])

  const submit = async (e) => {
    e.preventDefault()
    const problem = gameError(form, taipeiNow())
    setError(problem)
    if (problem) return
    setSaving(true)
    const { contact, ...rest } = form
    const fields = {
      ...rest,
      host_name: form.host_name.trim(),
      place: form.place.trim(),
      note: form.note.trim(),
      fee: Number(form.fee),
      slots: Number(form.slots),
    }
    try {
      if (id) {
        await updateGame(id, fields, contact.trim())
        navigate(`/games/${id}`, { replace: true })
      } else {
        const newId = await createGame(user.uid, fields, contact.trim())
        navigate(`/games/${newId}`, { replace: true })
      }
    } catch (err) {
      console.error('儲存揪團失敗（請確認 firestore.rules 已發佈）', err)
      setError('沒有存成功，請稍後再試一次。')
      setSaving(false)
    }
  }

  if (loading) return <p className="py-20 text-center text-slate-500">載入中…</p>
  if (blocked) {
    return (
      <div className="py-16 text-center">
        <p className="text-slate-700">{blocked}</p>
        <Link to="/games" className="mt-4 inline-block font-bold text-brand-700 underline">
          回臨打揪團
        </Link>
      </div>
    )
  }

  const dates = bookableDates(taipeiNow())

  return (
    <form onSubmit={submit} onChange={() => setError('')} noValidate className="mx-auto max-w-xl">
      <h1 className="text-2xl font-bold text-slate-800">{id ? '編輯揪團' : '我要開團'}</h1>
      {!id && (
        <p className="mt-1 text-sm text-slate-600">填好就會產生連結，貼到 LINE 群就能收 +1。</p>
      )}

      <div className="mt-5 space-y-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="relative">
          <label className={labelCls}>
            球館
            <input
              value={form.place}
              onChange={(e) => {
                set('place')(e)
                setPlaceOpen(true)
              }}
              onBlur={() => setPlaceOpen(false)}
              maxLength={PLACE_MAX}
              autoComplete="off"
              placeholder="輸入球館名稱或行政區"
              className={inputCls}
            />
          </label>
          {placeOpen && suggestions.length > 0 && (
            <ul className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
              {suggestions.map((v) => (
                <li key={v.id}>
                  <button
                    type="button"
                    // 先擋掉失焦，清單才不會在點到之前就關掉
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setForm((f) => ({ ...f, place: v.name.slice(0, PLACE_MAX) }))
                      setPlaceOpen(false)
                    }}
                    className="block w-full px-3 py-2.5 text-left hover:bg-slate-50"
                  >
                    <span className="block font-semibold text-slate-800">{v.name}</span>
                    <span className="block text-sm text-slate-500">
                      {v.city}
                      {v.district}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <label className={labelCls + ' col-span-2 sm:col-span-1'}>
            日期
            <input
              type="date"
              value={form.date}
              min={dates[0]}
              max={dates[dates.length - 1]}
              onChange={set('date')}
              className={inputCls}
            />
          </label>
          <label className={labelCls}>
            開始
            <input
              type="time"
              value={form.start_time}
              onChange={set('start_time')}
              className={inputCls}
            />
          </label>
          <label className={labelCls}>
            結束
            <input
              type="time"
              value={form.end_time}
              onChange={set('end_time')}
              className={inputCls}
            />
          </label>
        </div>

        <fieldset>
          <legend className={labelCls}>適合的程度（可複選）</legend>
          <div className="mt-1.5 grid grid-cols-4 gap-2">
            {LEVELS.map((l) => {
              const on = form.levels.includes(l)
              return (
                <button
                  key={l}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleLevel(l)}
                  className={
                    'h-11 rounded-xl border text-[15px] font-semibold ' +
                    (on
                      ? 'border-brand-700 bg-brand-700 text-white'
                      : 'border-slate-300 bg-white text-slate-600')
                  }
                >
                  {l}
                </button>
              )
            })}
          </div>
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <label className={labelCls}>
            缺幾人（不含你）
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={SLOTS_MAX}
              value={form.slots}
              onChange={set('slots')}
              className={inputCls}
            />
          </label>
          <label className={labelCls}>
            每人費用（元）
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={FEE_MAX}
              value={form.fee}
              onChange={set('fee')}
              className={inputCls}
            />
          </label>
        </div>
        {id && (
          <p className="text-sm text-slate-500">
            如果把人數改少，較晚報名的人會變成候補。改時間或地點，記得到群組說一聲。
          </p>
        )}

        <label className={labelCls}>
          團主暱稱
          <input
            value={form.host_name}
            onChange={set('host_name')}
            maxLength={NAME_MAX}
            className={inputCls}
          />
        </label>

        <label className={labelCls}>
          聯絡方式（選填）
          <input
            value={form.contact}
            onChange={set('contact')}
            maxLength={CONTACT_MAX}
            placeholder="例如 LINE ID"
            className={inputCls}
          />
          <span className="mt-1 block font-normal text-slate-500">報名的人才看得到。</span>
        </label>

        <label className={labelCls}>
          備註（選填）
          <textarea
            value={form.note}
            onChange={set('note')}
            maxLength={NOTE_MAX}
            rows={3}
            placeholder="例如用什麼球、第幾號場地、要不要自備飲水"
            className={inputCls}
          />
          <span className="mt-1 block font-normal text-slate-500">
            所有人都看得到，請不要寫電話或匯款帳號。
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={form.listed}
            onChange={(e) => setForm((f) => ({ ...f, listed: e.target.checked }))}
            className="mt-0.5 h-5 w-5 shrink-0 accent-brand-700"
          />
          <span className="text-sm">
            <span className="block font-bold text-slate-700">放到公開列表，讓其他球友也找得到</span>
            <span className="block text-slate-500">不勾的話，只有拿到連結的人看得到。</span>
          </span>
        </label>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      )}
      <div className="mt-4 flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="h-12 flex-1 rounded-xl bg-brand-700 font-bold text-white hover:bg-brand-600 disabled:opacity-60"
        >
          {saving ? '儲存中…' : id ? '儲存' : '開團'}
        </button>
        <Link
          to={id ? `/games/${id}` : '/games'}
          className="flex h-12 items-center rounded-xl border border-slate-300 bg-white px-5 font-bold text-slate-700 hover:bg-slate-50"
        >
          返回
        </Link>
      </div>
    </form>
  )
}
