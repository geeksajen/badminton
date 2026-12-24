import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { fetchCourses } from '../utils/courses'
import { hasDates, isEnded, isInRange, taipeiNow } from '../utils/schedule'
import CourseSchedule from '../components/CourseSchedule'
import { directionsUrl, fetchVenues, matchVenue } from '../utils/venues'

const CITIES = ['臺北市', '新北市', '桃園市']
const KINDS = { public: '運動中心', private: '民營球館' }

const RANGES = [
  { key: '', label: '全部日期' },
  { key: 'today', label: '今天' },
  { key: 'weekend', label: '這週末' },
]

const selectCls =
  'rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100'

function markerIcon(venue, courseCount, selected) {
  const classes = ['venue-pin', `venue-pin--${venue.kind}`]
  if (courseCount > 0) classes.push('venue-pin--course')
  if (selected) classes.push('venue-pin--selected')
  const size = courseCount > 0 ? 34 : 22
  return L.divIcon({
    className: '',
    html: `<span class="${classes.join(' ')}">${courseCount > 0 ? courseCount : ''}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  })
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

  const mapEl = useRef(null)
  const mapRef = useRef(null)
  const layerRef = useRef(null)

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
  useEffect(() => {
    const map = L.map(mapEl.current, { zoomSnap: 0.5 }).setView([25.03, 121.4], 10)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 貢獻者',
    }).addTo(map)
    layerRef.current = L.layerGroup().addTo(map)
    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  // 篩選或選取改變時重畫標記
  useEffect(() => {
    const layer = layerRef.current
    if (!layer) return
    layer.clearLayers()
    for (const venue of visible) {
      if (venue.lat == null) continue
      const count = byVenue.get(venue.id)?.length || 0
      const isSelected = venue.id === selectedId
      L.marker([venue.lat, venue.lng], {
        icon: markerIcon(venue, count, isSelected),
        title: venue.name,
        alt: venue.name,
        zIndexOffset: isSelected ? 2000 : count > 0 ? 1000 : 0,
      })
        .on('click', () => setSelectedId(venue.id))
        .addTo(layer)
    }
  }, [visible, byVenue, selectedId])

  // 篩選條件改變時，把符合的球館都帶進畫面
  useEffect(() => {
    const points = visible
      .filter((v) => v.lat != null)
      .map((v) => [v.lat, v.lng])
    if (points.length > 0 && mapRef.current) {
      mapRef.current.fitBounds(points, { padding: [30, 30], maxZoom: 14 })
    }
  }, [visible])

  const selected = visible.find((v) => v.id === selectedId) || null

  const choose = (venue) => {
    setSelectedId(venue.id)
    if (venue.lat != null) {
      mapRef.current?.setView([venue.lat, venue.lng], 15)
    }
    mapEl.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <div>
      <h1 className="text-xl font-bold text-slate-800">球館地圖</h1>
      <p className="mt-0.5 text-sm text-slate-500">
        雙北、桃園的運動中心與民營羽球館。標有數字的球館有課程可以報名。
      </p>

      <div
        role="group"
        aria-label="上課日期"
        className="mt-4 inline-flex rounded-xl bg-slate-100 p-1"
      >
        {RANGES.map((r) => (
          <button
            key={r.key}
            type="button"
            aria-pressed={range === r.key}
            onClick={() => {
              setNow(taipeiNow()) // 頁面開著跨日時，「今天」才會正確
              setRange(r.key)
            }}
            className={
              'rounded-lg px-4 py-2 text-sm font-semibold transition ' +
              (range === r.key
                ? 'bg-white text-slate-800 shadow-sm'
                : 'text-slate-500 hover:text-slate-700')
            }
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className="mb-3 mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="搜尋球館"
          placeholder="搜尋球館、地址、課程或教練…"
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 sm:w-auto sm:flex-1"
        />
        <div className="flex gap-2">
          <select
            aria-label="縣市"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className={`${selectCls} flex-1`}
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
            className={`${selectCls} flex-1`}
          >
            <option value="">全部類型</option>
            {Object.entries(KINDS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={onlyCourses || Boolean(range)}
            disabled={Boolean(range)}
            onChange={(e) => setOnlyCourses(e.target.checked)}
            className="h-4 w-4 accent-brand-600"
          />
          只看有課程
        </label>
      </div>

      {error && (
        <div className="mb-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {courseError && (
        <div className="mb-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-700">
          目前讀不到課程，地圖先只顯示球館。
        </div>
      )}

      {range && undated > 0 && (
        <p className="mb-3 text-sm text-slate-500">
          另有 {undated} 堂課還沒填上課日期，選「全部日期」才看得到。
        </p>
      )}

      {/* isolate：避免 Leaflet 的圖層蓋住上方導覽列 */}
      <div
        ref={mapEl}
        className="isolate h-[55vh] min-h-[320px] w-full rounded-2xl border border-slate-200"
      />

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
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

      {selected && (
        <VenueDetail
          venue={selected}
          courses={byVenue.get(selected.id) || []}
          onClose={() => setSelectedId(null)}
        />
      )}

      <h2 className="mb-2 mt-6 text-base font-bold text-slate-800">
        {loading ? '載入球館中…' : `${visible.length} 個球館`}
      </h2>
      {!loading && !error && visible.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-sm text-slate-500">
          {range
            ? `${RANGES.find((r) => r.key === range).label}沒有符合條件的課程，可以改選「全部日期」。`
            : '找不到符合條件的球館，試試其他關鍵字或取消篩選。'}
        </div>
      )}
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {visible.map((v) => {
          const count = byVenue.get(v.id)?.length || 0
          return (
            <li key={v.id}>
              <button
                onClick={() => choose(v)}
                className={
                  'h-full w-full rounded-xl border bg-white px-4 py-3 text-left transition hover:border-brand-500 ' +
                  (v.id === selectedId ? 'border-brand-500' : 'border-slate-200')
                }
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

      {unmatched.length > 0 && (
        <p className="mt-4 text-sm text-slate-500">
          另有 {unmatched.length} 堂課的地點還沒對應到球館，可到
          <Link to="/courses" className="mx-1 font-semibold text-brand-700">
            課程報名
          </Link>
          查看。
        </p>
      )}

      <p className="mt-6 text-xs leading-relaxed text-slate-400">
        運動中心資料取自運動部「
        <a
          href="https://data.gov.tw/dataset/22849"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          全國運動場館資訊
        </a>
        」與臺北市資料大平臺（政府資料開放授權條款第 1 版），民營球館由本站整理
        {updated && `，整理日期 ${updated}`}。費用與開放時間可能已變動，請以球館公告為準。
      </p>
    </div>
  )
}

function VenueDetail({ venue, courses, onClose }) {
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
      className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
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
          關閉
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
                  <div className="text-slate-500">
                    {c.coach}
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
