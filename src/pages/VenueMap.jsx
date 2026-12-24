import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchCourses } from '../utils/courses'
import { hasDates, isEnded, isInRange, taipeiNow } from '../utils/schedule'
import CourseSchedule from '../components/CourseSchedule'
import { mountMap } from '../utils/mapProvider'
import { directionsUrl, fetchVenues, matchVenue } from '../utils/venues'

const CITIES = ['臺北市', '新北市', '桃園市']
const KINDS = { public: '運動中心', private: '民營球館' }

const RANGES = [
  { key: '', label: '全部日期' },
  { key: 'today', label: '今天' },
  { key: 'weekend', label: '這週末' },
]

// 浮在地圖上的篩選鈕；選了條件就變色，一眼看得出目前有篩選。
const pillCls = (active) =>
  'h-10 shrink-0 rounded-full border px-3 text-sm font-semibold shadow-md outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ' +
  (active
    ? 'border-brand-700 bg-brand-700 text-white'
    : 'border-slate-200 bg-white text-slate-700')

// 地圖被搜尋列和資訊卡遮住的範圍，移動地圖時要避開。
function mapPadding(panelOpen) {
  const wide = window.matchMedia('(min-width: 768px)').matches
  if (wide) return { top: 40, right: 60, bottom: 40, left: 450 }
  return {
    top: 130,
    right: 30,
    bottom: panelOpen ? Math.round(window.innerHeight * 0.42) : 50,
    left: 30,
  }
}

export default function VenueMap() {
  const [venues, setVenues] = useState([])
  const [updated, setUpdated] = useState('')
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [courseError, setCourseError] = useState(false)
  const [city, setCity] = useState('')
  const [kind, setKind] = useState('')
  const [onlyCourses, setOnlyCourses] = useState(false)
  const [range, setRange] = useState('') // '' | 'today' | 'weekend'
  const [now, setNow] = useState(() => taipeiNow())
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [listOpen, setListOpen] = useState(false)
  const [map, setMap] = useState(null)

  const mapEl = useRef(null)
  const panelRef = useRef(null)

  useEffect(() => {
    let alive = true
    fetchVenues()
      .then((data) => {
        if (!alive) return
        setVenues(data.venues)
        setUpdated(data.updated)
      })
      .catch((err) => {
        console.error(err)
        if (alive) setError('載入球館資料失敗，請重新整理頁面。')
      })
      .finally(() => alive && setLoading(false))

    // 課程讀不到時，地圖仍然可以看球館。
    fetchCourses()
      .then(({ list }) => alive && setCourses(list))
      .catch((err) => {
        console.error(err)
        if (alive) setCourseError(true)
      })
    return () => {
      alive = false
    }
  }, [])

  // 先拿掉已結束的課程，再套用日期篩選。
  const { shown, undated } = useMemo(() => {
    const open = courses.filter((c) => !isEnded(c, now))
    return {
      shown: range ? open.filter((c) => isInRange(c, range, now)) : open,
      undated: open.filter((c) => !hasDates(c)).length,
    }
  }, [courses, range, now])

  const { byVenue, unmatched } = useMemo(() => {
    const map = new Map()
    const rest = []
    if (venues.length > 0) {
      for (const course of shown) {
        const venue = matchVenue(course.location, venues)
        if (!venue) rest.push(course)
        else map.set(venue.id, [...(map.get(venue.id) || []), course])
      }
    }
    return { byVenue: map, unmatched: rest }
  }, [shown, venues])

  const visible = useMemo(() => {
    const kw = search.trim().toLowerCase().replace(/台/g, '臺')
    return venues
      .filter((v) => {
        if (city && v.city !== city) return false
        if (kind && v.kind !== kind) return false
        // 選了日期就是在找課，只留下那幾天有課的球館。
        if ((onlyCourses || range) && !byVenue.has(v.id)) return false
        if (!kw) return true
        const courseText = (byVenue.get(v.id) || [])
          .map((c) => `${c.title} ${c.coach}`)
          .join(' ')
        return `${v.name} ${v.address} ${courseText}`
          .toLowerCase()
          .replace(/台/g, '臺')
          .includes(kw)
      })
      .sort(
        (a, b) =>
          (byVenue.get(b.id)?.length || 0) - (byVenue.get(a.id)?.length || 0),
      )
  }, [venues, byVenue, city, kind, onlyCourses, range, search])

  // 建立地圖（只做一次）
  useEffect(
    () => mountMap(mapEl.current, { onSelect: setSelectedId, onReady: setMap }),
    [],
  )

  // 篩選或選取改變時重畫標記
  useEffect(() => {
    map?.setMarkers(
      visible
        .filter((v) => v.lat != null)
        .map((v) => ({
          id: v.id,
          name: v.name,
          lat: v.lat,
          lng: v.lng,
          kind: v.kind,
          count: byVenue.get(v.id)?.length || 0,
          selected: v.id === selectedId,
        })),
    )
  }, [map, visible, byVenue, selectedId])

  // 篩選條件改變時，把符合的球館都帶進畫面
  useEffect(() => {
    const points = visible
      .filter((v) => v.lat != null)
      .map((v) => ({ lat: v.lat, lng: v.lng }))
    if (points.length > 0) map?.fit(points, mapPadding(false))
  }, [map, visible])

  const selected = visible.find((v) => v.id === selectedId) || null

  // 選了球館就移過去；從清單選的才拉近，直接點標記則維持目前的縮放。
  const zoomNext = useRef(null)
  useEffect(() => {
    if (!selected) return
    panelRef.current?.scrollTo(0, 0)
    if (selected.lat != null) {
      map?.focus({ lat: selected.lat, lng: selected.lng }, zoomNext.current, mapPadding(true))
    }
    zoomNext.current = null
    // 只在換了一間球館時移動，課程更新不要拉走使用者的畫面。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, selected?.id])

  const choose = (venue) => {
    zoomNext.current = 15
    setSelectedId(venue.id)
  }

  const rangeLabel = RANGES.find((r) => r.key === range).label
  const panelOpen = Boolean(selected) || listOpen
  const noticeCls = 'pointer-events-auto rounded-xl px-4 py-2.5 text-sm shadow-md '

  return (
    <div className="map-page">
      <h1 className="sr-only">球館地圖</h1>
      <div ref={mapEl} className="absolute inset-0 isolate bg-slate-200" />

      {/* 浮在地圖上的操作：電腦版在左側，手機版搜尋在上、資訊卡在下 */}
      <div className="pointer-events-none absolute inset-0 flex flex-col gap-2 p-3 md:right-auto md:w-[27rem] md:p-4">
        <div className="pointer-events-auto flex h-12 shrink-0 items-center rounded-xl border border-slate-200 bg-white shadow-md focus-within:ring-2 focus-within:ring-brand-500">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setSelectedId(null)
              setListOpen(Boolean(e.target.value.trim()))
            }}
            aria-label="搜尋球館"
            placeholder="搜尋球館、地址、課程或教練"
            className="h-full min-w-0 flex-1 rounded-l-xl bg-transparent px-4 text-base outline-none"
          />
          <button
            type="button"
            aria-expanded={listOpen && !selected}
            onClick={() => {
              setListOpen(selected ? true : !listOpen)
              setSelectedId(null)
            }}
            className="h-full shrink-0 whitespace-nowrap rounded-r-xl border-l border-slate-200 px-4 text-sm font-bold text-brand-700 hover:bg-slate-50"
          >
            {listOpen && !selected
              ? '收起清單'
              : loading
                ? '載入中…'
                : `清單 ${visible.length}`}
          </button>
        </div>

        <div className="map-pills pointer-events-auto -mx-3 flex shrink-0 gap-2 overflow-x-auto px-3 pb-1.5 md:mx-0 md:flex-wrap md:px-0">
          <button
            type="button"
            aria-pressed={onlyCourses || Boolean(range)}
            disabled={Boolean(range)}
            onClick={() => setOnlyCourses(!onlyCourses)}
            className={pillCls(onlyCourses || Boolean(range))}
          >
            有課程
          </button>
          <select
            aria-label="上課日期"
            value={range}
            onChange={(e) => {
              setNow(taipeiNow()) // 頁面開著跨日時，「今天」才會正確
              setRange(e.target.value)
            }}
            className={pillCls(Boolean(range))}
          >
            {RANGES.map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </select>
          <select
            aria-label="縣市"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className={pillCls(Boolean(city))}
          >
            <option value="">全部縣市</option>
            {CITIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select
            aria-label="球館類型"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            className={pillCls(Boolean(kind))}
          >
            <option value="">全部類型</option>
            {Object.entries(KINDS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {error && <p className={noticeCls + 'bg-rose-50 text-rose-700'}>{error}</p>}
        {courseError && (
          <p className={noticeCls + 'bg-amber-50 text-amber-700'}>
            目前讀不到課程，地圖先只顯示球館。
          </p>
        )}
        {!loading && !error && !panelOpen && visible.length === 0 && (
          <p className={noticeCls + 'bg-white text-slate-600'}>
            {range
              ? `${rangeLabel}沒有符合條件的課程，可以改選「全部日期」。`
              : '找不到符合條件的球館，試試其他關鍵字或取消篩選。'}
          </p>
        )}
        {range && undated > 0 && !panelOpen && (
          <p className={noticeCls + 'bg-white text-slate-600'}>
            另有 {undated} 堂課還沒填上課日期，選「全部日期」才看得到。
          </p>
        )}

        {panelOpen && (
          <div
            ref={panelRef}
            className="pointer-events-auto -mx-3 -mb-3 mt-auto max-h-[45%] overflow-y-auto overscroll-contain rounded-t-2xl border border-slate-200 bg-white shadow-xl md:m-0 md:max-h-none md:min-h-0 md:rounded-2xl"
          >
            {selected ? (
              <VenueDetail
                venue={selected}
                courses={byVenue.get(selected.id) || []}
                closeLabel={listOpen ? '回清單' : '關閉'}
                onClose={() => setSelectedId(null)}
              />
            ) : (
              <VenueList
                venues={visible}
                byVenue={byVenue}
                unmatched={unmatched.length}
                updated={updated}
                onChoose={choose}
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function VenueList({ venues, byVenue, unmatched, updated, onChoose }) {
  return (
    <div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 border-b border-slate-200 px-4 py-3 text-xs text-slate-600">
        <span className="flex items-center gap-1.5">
          <i className="venue-dot venue-pin--public" /> 運動中心
        </span>
        <span className="flex items-center gap-1.5">
          <i className="venue-dot venue-pin--private" /> 民營球館
        </span>
        <span className="flex items-center gap-1.5">
          <i className="venue-dot venue-pin--course" /> 有課程（數字為堂數）
        </span>
      </div>

      {venues.length === 0 && (
        <p className="px-4 py-8 text-center text-sm text-slate-500">
          找不到符合條件的球館，試試其他關鍵字或取消篩選。
        </p>
      )}
      <ul className="divide-y divide-slate-100">
        {venues.map((v) => {
          const count = byVenue.get(v.id)?.length || 0
          return (
            <li key={v.id}>
              <button
                onClick={() => onChoose(v)}
                className="w-full px-4 py-3 text-left hover:bg-slate-50"
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-slate-800">{v.name}</span>
                  {count > 0 && (
                    <span className="shrink-0 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-700">
                      {count} 堂課
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block text-xs text-slate-500">
                  {v.address}
                  {v.lat == null && '（尚未標上地圖）'}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <div className="space-y-2 border-t border-slate-200 px-4 py-3 text-xs leading-relaxed text-slate-500">
        {unmatched > 0 && (
          <p>
            另有 {unmatched} 堂課的地點還沒對應到球館，可到
            <Link to="/courses" className="mx-1 font-semibold text-brand-700">
              課程報名
            </Link>
            查看。
          </p>
        )}
        <p>
          運動中心資料取自運動部「
          <a
            href="https://data.gov.tw/dataset/22849"
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            全國運動場館資訊
          </a>
          」與臺北市資料大平臺（政府資料開放授權條款第 1 版），民營球館由本站整理，部分座標來自
          OpenStreetMap
          {updated && `，整理日期 ${updated}`}。費用與開放時間可能已變動，請以球館公告為準。
        </p>
      </div>
    </div>
  )
}

function VenueDetail({ venue, courses, closeLabel, onClose }) {
  const rows = [
    ['地址', venue.address],
    ['電話', venue.phone],
    ['場地', venue.courts && `${venue.courts} 面`],
    ['時間', venue.hours],
    ['費用', venue.fee],
    ['訂場', venue.booking],
  ].filter(([, value]) => value)

  return (
    <section
      aria-label={venue.name}
      className="p-4 md:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800">{venue.name}</h2>
          <p className="text-xs text-slate-500">
            {KINDS[venue.kind]} · {venue.city}
            {venue.district}
          </p>
        </div>
        <button
          onClick={onClose}
          className="shrink-0 rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100"
        >
          {closeLabel}
        </button>
      </div>

      {venue.notice && (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700">
          {venue.notice}
        </p>
      )}

      <dl className="mt-3 space-y-1.5 text-sm text-slate-600">
        {rows.map(([label, value]) => (
          <div key={label} className="flex gap-2">
            <dt className="w-10 shrink-0 text-slate-400">{label}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ))}
      </dl>

      {venue.kind === 'private' && !venue.verified && (
        <p className="mt-2 text-xs text-amber-700">
          這間球館的資料還沒向球館確認，出發前請先查詢。
        </p>
      )}
      {venue.approx && (
        <p className="mt-1 text-xs text-slate-500">
          地圖上是大約位置，請用下方的 Google 地圖導航。
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <a
          href={directionsUrl(venue)}
          target="_blank"
          rel="noreferrer"
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          Google 地圖
        </a>
        {venue.url && (
          <a
            href={venue.url}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            場館網頁
          </a>
        )}
      </div>

      <h3 className="mt-5 text-sm font-bold text-slate-800">這裡的課程</h3>
      {courses.length === 0 ? (
        <p className="mt-1 text-sm text-slate-500">目前沒有課程。</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {courses.map((c) => {
            const remaining = Math.max(
              0,
              (c.max_capacity ?? 0) - (c.current_registrations ?? 0),
            )
            return (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-3"
              >
                <div className="min-w-0 text-sm">
                  <div className="font-semibold text-slate-800">{c.title}</div>
                  <div className="text-slate-500">{c.coach}</div>
                  <div className="text-slate-500">
                    <CourseSchedule course={c} />
                  </div>
                  <div className="text-slate-500">
                    NT$ {Number(c.price ?? 0).toLocaleString()} ·{' '}
                    {remaining > 0 ? `剩 ${remaining} 位` : '已額滿'}
                  </div>
                </div>
                <Link
                  to={`/courses?q=${encodeURIComponent(c.title || '')}`}
                  className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700"
                >
                  {remaining > 0 ? '前往報名' : '查看課程'}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
