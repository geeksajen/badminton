import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import GameCard from '../components/GameCard'
import { useAuth } from '../contexts/AuthContext'
import { byTime, gameState } from '../utils/games'
import { fetchGames, fetchMyGames } from '../utils/gamesStore'
import { LEVELS } from '../utils/playstyle'
import { datesInRange, taipeiNow } from '../utils/schedule'
import { fetchVenues, matchVenue } from '../utils/venues'

const selectCls =
  'h-11 min-w-0 rounded-xl border border-slate-300 bg-white px-1.5 text-sm sm:px-3 sm:text-[15px] font-semibold text-slate-700 outline-none focus-visible:ring-2 focus-visible:ring-brand-500'

const isOver = (game, now) => ['ended', 'cancelled'].includes(gameState(game, now))

// 臨打揪團列表（/games），免登入。
export default function Games() {
  const { user, loading: authLoading } = useAuth()
  const uid = user?.uid
  const [games, setGames] = useState([])
  const [mine, setMine] = useState([])
  const [venues, setVenues] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [now, setNow] = useState(() => taipeiNow())

  const [range, setRange] = useState('')
  const [city, setCity] = useState('')
  const [level, setLevel] = useState('')

  const load = useCallback(async (forceRefresh) => {
    setLoading(true)
    setError('')
    setNow(taipeiNow())
    try {
      setGames(await fetchGames(forceRefresh))
    } catch (err) {
      console.error('讀取揪團失敗（請確認 firestore.rules 已發佈）', err)
      setError(
        err.code === 'permission-denied'
          ? '臨打揪團正在準備中，很快就會開放。'
          : '目前讀不到揪團，請稍後再試。',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load(false)
  }, [load])

  useEffect(() => {
    fetchVenues()
      .then((d) => setVenues(d.venues))
      .catch((err) => console.error(err)) // 沒有球館資料時只是不能選縣市
  }, [])

  const loadMine = useCallback(async () => {
    if (!uid) return []
    try {
      return await fetchMyGames(uid)
    } catch (err) {
      console.error(err) // 不擋畫面，公開列表照常顯示
      return []
    }
  }, [uid])

  useEffect(() => {
    let alive = true
    loadMine().then((list) => alive && setMine(list))
    return () => {
      alive = false
    }
  }, [loadMine])

  const refresh = async () => {
    const [, list] = await Promise.all([load(true), loadMine()])
    setMine(list)
  }

  const venueOf = useMemo(() => {
    const map = new Map()
    for (const g of [...games, ...mine]) map.set(g.id, matchVenue(g.place, venues))
    return (g) => map.get(g.id)
  }, [games, mine, venues])

  const myGames = mine.filter((g) => !isOver(g, now)).sort(byTime)
  const open = games.filter((g) => !isOver(g, now)).sort(byTime)
  const shown = open.filter(
    (g) =>
      (!range || datesInRange(range, now).includes(g.date)) &&
      (!city || venueOf(g)?.city === city) &&
      (!level || g.levels.includes(level)),
  )

  const card = (g) => {
    const venue = venueOf(g)
    return (
      <li key={g.id}>
        <GameCard game={g} area={venue && venue.city + venue.district} now={now} uid={uid} />
      </li>
    )
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">臨打揪團</h1>
          <p className="mt-1 text-sm text-slate-600">
            找一場加入，或自己開一場，把連結貼到 LINE 群讓球友按 +1。
          </p>
        </div>
        <Link
          to="/games/new"
          className="w-full rounded-xl bg-brand-700 px-5 py-3 text-center font-bold text-white hover:bg-brand-600 sm:w-auto"
        >
          我要開團
        </Link>
      </div>

      {!authLoading && myGames.length > 0 && (
        <section className="mt-6">
          <h2 className="text-lg font-bold text-slate-800">我的揪團</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{myGames.map(card)}</ul>
        </section>
      )}

      <section className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-800">找一場打</h2>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-60"
          >
            重新整理
          </button>
        </div>

        {open.length > 0 && (
          <div className="mt-3 grid grid-cols-3 gap-2 sm:flex">
            <select
              aria-label="日期"
              value={range}
              onChange={(e) => setRange(e.target.value)}
              className={selectCls}
            >
              <option value="">日期不限</option>
              <option value="today">今天</option>
              <option value="weekend">這週末</option>
            </select>
            <select
              aria-label="縣市"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className={selectCls}
            >
              <option value="">縣市不限</option>
              {[...new Set(venues.map((v) => v.city))].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              aria-label="程度"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className={selectCls}
            >
              <option value="">程度不限</option>
              {LEVELS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </div>
        )}

        {loading ? (
          <p className="py-16 text-center text-slate-500">載入揪團中…</p>
        ) : error ? (
          <p className="mt-3 rounded-xl bg-amber-50 px-4 py-6 text-center text-sm text-amber-800">
            {error}
          </p>
        ) : shown.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-12 text-center text-slate-600">
            {open.length > 0
              ? '沒有符合條件的揪團，換個日期、縣市或程度看看。'
              : '目前還沒有人開團，你可以開第一場。'}
          </p>
        ) : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{shown.map(card)}</ul>
        )}
      </section>
    </div>
  )
}
