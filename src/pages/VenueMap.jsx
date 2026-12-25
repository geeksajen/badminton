import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchCourses } from '../utils/courses'
import { hasDates, isEnded, isInRange, taipeiNow } from '../utils/schedule'
import CourseSchedule from '../components/CourseSchedule'
import { mountMap } from '../utils/mapProvider'
import {
  directionsUrl,
  fetchVenues,
  matchVenue,
  navigateUrl,
  sortVenues,
  telUrl,
} from '../utils/venues'

const CITIES = ['臺北市', '新北市', '桃園市']
const KINDS = { public: '運動中心', private: '民營球館' }

const RANGES = [
  { key: '', label: '全部日期' },
  { key: 'today', label: '今天' },
  { key: 'weekend', label: '這週末' },
]

const PAGE_SIZE = 12 // 清單一次顯示幾間
const NEARBY = 8 // 打開地圖時，把最近的幾間帶進畫面
const AREA_KEY = 'venue_area' // 記住上次選的行政區；不記使用者的定位

const pillCls = (active) =>
  'h-10 shrink-0 rounded-full border px-3 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ' +
  (active
    ? 'border-brand-700 bg-brand-700 text-white'
    : 'border-slate-300 bg-white text-slate-700')

const actionCls =
  'flex h-11 items-center justify-center whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50'

function useWide() {
  const query = '(min-width: 768px)'
  const [wide, setWide] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const onChange = () => setWide(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return wide
}

function readArea() {
  try {
    return localStorage.getItem(AREA_KEY) || ''
  } catch {
    return ''
  }
}

function saveArea(value) {
  try {
    localStorage.setItem(AREA_KEY, value)
  } catch {
    /* 無痕模式不能存就算了 */
  }
}

const GEO_ERRORS = {
  1: '沒有取得定位權限，請改選行政區。',
  2: '目前找不到你的位置，請改選行政區。',
  3: '定位花太久了，請再試一次或改選行政區。',
}

export default function VenueMap() {
  const wide = useWide()
  const [venues, setVenues] = useState([])
  const [districts, setDistricts] = useState([])
  const [updated, setUpdated] = useState('')
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [courseError, setCourseError] = useState(false)

  const [area, setArea] = useState(readArea) // 「新北市板橋區」；用定位時為空字串
  const [here, setHere] = useState(null) // 使用者的定位
  const [locating, setLocating] = useState(false)
  const [geoError, setGeoError] = useState('')

  const [kind, setKind] = useState('')
  const [onlyCourses, setOnlyCourses] = useState(false)
  const [range, setRange] = useState('') // '' | 'today' | 'weekend'
  const [now, setNow] = useState(() => taipeiNow())
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(PAGE_SIZE)
  const [selectedId, setSelectedId] = useState(null)
  const [mapOpen, setMapOpen] = useState(false) // 手機版才用得到

  useEffect(() => {
    let alive = true
    fetchVenues()
      .then((data) => {
        if (!alive) return
        setVenues(data.venues)
        setDistricts(data.districts)
        setUpdated(data.updated)
      })
      .catch((err) => {
        console.error(err)
        if (alive) setError('載入球館資料失敗，請重新整理頁面。')
      })
      .finally(() => alive && setLoading(false))

    // 課程讀不到時，仍然可以看球館。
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

  const locate = useCallback(() => {
    setGeoError('')
    if (!navigator.geolocation) {
      setGeoError('這個瀏覽器不支援定位，請改選行政區。')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setHere({ lat: coords.latitude, lng: coords.longitude })
        setArea('')
        saveArea('')
        setLimit(PAGE_SIZE)
        setLocating(false)
      },
      (err) => {
        setGeoError(GEO_ERRORS[err.code] || GEO_ERRORS[2])
        setLocating(false)
      },
      { timeout: 10000, maximumAge: 5 * 60 * 1000 },
    )
  }, [])

  // 以前允許過定位的人，打開就直接看到附近的球館；沒允許過的不主動跳出詢問。
  useEffect(() => {
    if (readArea()) return
    navigator.permissions
      ?.query({ name: 'geolocation' })
      .then((p) => p.state === 'granted' && locate())
      .catch(() => {})
  }, [locate])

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

  const origin = useMemo(() => {
    if (!area) return here
    const d = districts.find((x) => x.city + x.name === area)
    return d ? { lat: d.lat, lng: d.lng } : null
  }, [area, here, districts])

  const rows = useMemo(() => {
    const kw = search.trim().toLowerCase().replace(/台/g, '臺')
    const matched = venues.filter((v) => {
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
    return sortVenues(matched, {
      origin,
      districts,
      countOf: (v) => byVenue.get(v.id)?.length || 0,
    })
  }, [venues, districts, origin, byVenue, kind, onlyCourses, range, search])

  const pickArea = (value) => {
    setArea(value)
    saveArea(value)
    setHere(null)
    setGeoError('')
    setLimit(PAGE_SIZE)
    setSelectedId(null)
  }

  // 改了條件就從第一頁開始看
  const filter = (setter) => (value) => {
    setter(value)
    setLimit(PAGE_SIZE)
    setSelectedId(null)
  }

  const showMap = wide || mapOpen
  const selectedIndex = rows.findIndex((r) => r.venue.id === selectedId)
  const selectedRow = rows[selectedIndex] || null
  const visibleRows = rows.slice(0, limit)

  // 從地圖點標記：電腦版把左側清單捲到那一間，需要時先多載入幾筆。
  const listRef = useRef(null)
  const scrollNext = useRef(false)
  const pickOnMap = useCallback((id) => {
    scrollNext.current = true
    setSelectedId(id)
  }, [])
  useEffect(() => {
    if (!wide || !scrollNext.current || selectedIndex < 0) return
    if (selectedIndex >= limit) {
      setLimit(selectedIndex + 1)
      return
    }
    scrollNext.current = false
    listRef.current
      ?.querySelector(`[data-venue="${selectedId}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [wide, selectedId, selectedIndex, limit])

  const card = (row, expanded, onToggle) => (
    <VenueCard
      row={row}
      courses={byVenue.get(row.venue.id) || []}
      expanded={expanded}
      onToggle={onToggle}
    />
  )

  return (
    <div className="venue-page">
      <div ref={listRef} className="venue-list px-4 py-6 md:py-5">
        <h1 className="text-2xl font-bold text-slate-800">找附近的球館</h1>

        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={locate}
            disabled={locating}
            className={
              'h-12 flex-1 whitespace-nowrap rounded-xl border px-3 text-[15px] font-bold disabled:opacity-60 ' +
              (here
                ? 'border-brand-700 bg-brand-50 text-brand-700'
                : 'border-brand-700 bg-brand-700 text-white hover:bg-brand-600')
            }
          >
            {locating ? '定位中…' : here ? '更新我的位置' : '用我的位置'}
          </button>
          <select
            aria-label="選擇行政區"
            value={area}
            onChange={(e) => pickArea(e.target.value)}
            className={
              'h-12 min-w-0 flex-1 rounded-xl border bg-white px-3 text-[15px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ' +
              (area ? 'border-brand-700 text-brand-700' : 'border-slate-300 text-slate-700')
            }
          >
            <option value="">選行政區</option>
            {CITIES.map((c) => (
              <optgroup key={c} label={c}>
                {districts
                  .filter((d) => d.city === c)
                  .map((d) => (
                    <option key={d.name} value={d.city + d.name}>
                      {d.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </div>
        {geoError && (
          <p role="alert" className="mt-2 text-sm text-rose-700">
            {geoError}
          </p>
        )}

        <input
          type="search"
          value={search}
          onChange={(e) => filter(setSearch)(e.target.value)}
          aria-label="搜尋球館"
          placeholder="搜尋球館、地址、課程或教練"
          className="mt-2 h-11 w-full rounded-xl border border-slate-300 bg-white px-4 text-base outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        />

        <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 py-1">
          <button
            type="button"
            aria-pressed={onlyCourses || Boolean(range)}
            disabled={Boolean(range)}
            onClick={() => filter(setOnlyCourses)(!onlyCourses)}
            className={pillCls(onlyCourses || Boolean(range))}
          >
            有課程
          </button>
          <select
            aria-label="上課日期"
            value={range}
            onChange={(e) => {
              setNow(taipeiNow()) // 頁面開著跨日時，「今天」才會正確
              filter(setRange)(e.target.value)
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
            aria-label="球館類型"
            value={kind}
            onChange={(e) => filter(setKind)(e.target.value)}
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

        {error && (
          <p className="mt-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
        )}
        {courseError && (
          <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-700">
            目前讀不到課程，先只顯示球館。
          </p>
        )}
        {range && undated > 0 && (
          <p className="mt-3 text-sm text-slate-500">
            另有 {undated} 堂課還沒填上課日期，選「全部日期」才看得到。
          </p>
        )}

        {!error && (
          <p className="mb-2 mt-4 text-sm text-slate-600" aria-live="polite">
            {loading
              ? '載入球館中…'
              : `${rows.length} 間球館` +
                (origin
                  ? `，離${area ? area.slice(3) : '你'}由近到遠`
                  : '，選個位置就會由近到遠排')}
          </p>
        )}
        {!loading && !error && rows.length === 0 && (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-sm text-slate-500">
            {range
              ? `${RANGES.find((r) => r.key === range).label}沒有符合條件的課程，可以改選「全部日期」。`
              : '找不到符合條件的球館，試試其他關鍵字或取消篩選。'}
          </p>
        )}

        <ul className="space-y-3">
          {visibleRows.map((row) => {
            const { id } = row.venue
            const expanded = id === selectedId
            return (
              <li
                key={id}
                data-venue={id}
                className={
                  'scroll-mt-4 rounded-2xl border bg-white ' +
                  (expanded ? 'border-brand-700' : 'border-slate-200')
                }
              >
                {card(row, expanded, () => setSelectedId(expanded ? null : id))}
              </li>
            )
          })}
        </ul>
        {rows.length > limit && (
          <button
            type="button"
            onClick={() => setLimit(limit + PAGE_SIZE)}
            className="mt-3 h-12 w-full rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            再看 {Math.min(PAGE_SIZE, rows.length - limit)} 間
          </button>
        )}

        <div className="mt-6 space-y-2 pb-16 text-xs leading-relaxed text-slate-500 md:pb-0">
          {unmatched.length > 0 && (
            <p>
              另有 {unmatched.length} 堂課的地點還沒對應到球館，可到
              <Link to="/courses" className="mx-1 font-semibold text-brand-700">
                課程報名
              </Link>
              查看。
            </p>
          )}
          <p>
            距離是直線距離。公立場館資料取自運動部「
            <a
              href="https://data.gov.tw/dataset/22849"
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              全國運動場館資訊
            </a>
            」、臺北市資料大平臺（政府資料開放授權條款第 1 版）與各運動中心網站，民營球館由本站整理，部分座標來自
            OpenStreetMap
            {updated && `，整理日期 ${updated}`}。費用與開放時間可能已變動，請以球館公告為準。
          </p>
        </div>
      </div>

      {showMap && (
        <div className="venue-map">
          <MapPane
            rows={rows}
            byVenue={byVenue}
            origin={origin}
            here={here}
            selectedId={selectedId}
            onSelect={pickOnMap}
            wide={wide}
          />
          {!wide && selectedRow && (
            <div className="absolute inset-x-3 bottom-3 max-h-[60%] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white shadow-xl">
              <button
                type="button"
                aria-label="關閉球館資訊"
                onClick={() => setSelectedId(null)}
                className="flex h-9 w-full items-center justify-center text-sm font-semibold text-slate-500"
              >
                關閉
              </button>
              <div className="-mt-3">{card(selectedRow, true, null)}</div>
            </div>
          )}
        </div>
      )}

      {!wide && !(mapOpen && selectedRow) && (
        <button
          type="button"
          onClick={() => {
            if (mapOpen) setSelectedId(null)
            setMapOpen(!mapOpen)
          }}
          className="venue-toggle rounded-full bg-slate-900 px-6 text-[15px] font-bold text-white shadow-lg"
        >
          {mapOpen ? '看清單' : '看地圖'}
        </button>
      )}
    </div>
  )
}

function MapPane({ rows, byVenue, origin, here, selectedId, onSelect, wide }) {
  const el = useRef(null)
  const [map, setMap] = useState(null)

  useEffect(() => mountMap(el.current, { onSelect, onReady: setMap }), [onSelect])

  useEffect(() => {
    map?.setMarkers(
      rows
        .filter(({ venue }) => venue.lat != null)
        .map(({ venue }) => ({
          id: venue.id,
          name: venue.name,
          lat: venue.lat,
          lng: venue.lng,
          kind: venue.kind,
          count: byVenue.get(venue.id)?.length || 0,
          selected: venue.id === selectedId,
        })),
    )
  }, [map, rows, byVenue, selectedId])

  useEffect(() => {
    map?.setHere(here)
  }, [map, here])

  // 有起點就只看最近的幾間，沒有才看全部。
  useEffect(() => {
    if (!map) return
    const pins = rows.filter((r) => r.venue.lat != null).map((r) => r.venue)
    const points = origin ? [origin, ...pins.slice(0, NEARBY)] : pins
    if (points.length === 0) return
    map.fit(
      points.map(({ lat, lng }) => ({ lat, lng })),
      { top: 40, right: 40, bottom: wide ? 40 : 80, left: 40 },
    )
  }, [map, rows, origin, wide])

  // 選了球館就移過去；課程或排序更新時不要拉走使用者的畫面。
  const selected = rows.find((r) => r.venue.id === selectedId)?.venue
  useEffect(() => {
    if (!map || selected?.lat == null) return
    map.focus(
      { lat: selected.lat, lng: selected.lng },
      wide ? 14 : null,
      { top: 0, right: 0, bottom: wide ? 0 : Math.round(window.innerHeight * 0.4), left: 0 },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, selected?.id, wide])

  return (
    <>
      <div ref={el} className="absolute inset-0 isolate bg-slate-200" />
      <div className="pointer-events-none absolute left-3 top-3 flex gap-3 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-md">
        <span className="flex items-center gap-1.5">
          <i className="venue-dot venue-pin--public" /> 運動中心
        </span>
        <span className="flex items-center gap-1.5">
          <i className="venue-dot venue-pin--private" /> 民營
        </span>
        <span className="flex items-center gap-1.5">
          <i className="venue-dot venue-pin--course" /> 有課程
        </span>
      </div>
    </>
  )
}

function VenueCard({ row, courses, expanded, onToggle }) {
  const { venue, km } = row
  const facts = [
    venue.price || '費用請洽球館',
    venue.hours && venue.hours.length <= 14 && venue.hours,
    venue.courts && `${venue.courts} 面場地`,
  ].filter(Boolean)

  const title = (
    <>
      <span className="flex items-start justify-between gap-3">
        <span className="text-[17px] font-bold leading-snug text-slate-800">{venue.name}</span>
        {km != null && (
          <span className="shrink-0 text-[15px] font-bold text-brand-700">
            {venue.approx && '約 '}
            {km < 10 ? km.toFixed(1) : Math.round(km)} 公里
          </span>
        )}
      </span>
      <span className="mt-0.5 block text-sm text-slate-500">
        {KINDS[venue.kind]}，{venue.city}
        {venue.district}
      </span>
      <span className="mt-1.5 block text-[15px] text-slate-700">{facts.join('　')}</span>
    </>
  )

  return (
    <div className="p-4">
      {onToggle ? (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={onToggle}
          className="block w-full text-left"
        >
          {title}
        </button>
      ) : (
        title
      )}

      {venue.notice && (
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {venue.notice}
        </p>
      )}

      <div className="mt-3 flex gap-2">
        <a
          href={navigateUrl(venue)}
          target="_blank"
          rel="noreferrer"
          className={actionCls + ' flex-1'}
        >
          導航
        </a>
        {venue.phone && (
          <a href={telUrl(venue.phone)} className={actionCls + ' flex-1'}>
            打電話
          </a>
        )}
        {venue.url && (
          <a
            href={venue.url}
            target="_blank"
            rel="noreferrer"
            className={actionCls + ' flex-1'}
          >
            {venue.official ? '官網' : '場館資料'}
          </a>
        )}
        {/* 還沒有電話和網站的球館，先帶去 Google 地圖看店家資訊 */}
        {!venue.phone && !venue.url && (
          <a
            href={directionsUrl(venue)}
            target="_blank"
            rel="noreferrer"
            className={actionCls + ' flex-1'}
          >
            Google 店家資訊
          </a>
        )}
        {onToggle && !expanded && courses.length > 0 && (
          <button
            type="button"
            onClick={onToggle}
            className="h-11 flex-1 whitespace-nowrap rounded-lg bg-brand-700 px-3 text-sm font-bold text-white hover:bg-brand-600"
          >
            {courses.length} 堂課
          </button>
        )}
      </div>

      {expanded && <VenueDetail venue={venue} courses={courses} />}
    </div>
  )
}

function VenueDetail({ venue, courses }) {
  const rows = [
    ['地址', venue.address],
    ['電話', venue.phone],
    ['時間', venue.hours],
    ['費用', venue.fee],
    ['訂場', venue.booking],
  ].filter(([, value]) => value)

  return (
    <div className="mt-4 border-t border-slate-200 pt-3">
      <dl className="space-y-1.5 text-sm text-slate-700">
        {rows.map(([label, value]) => (
          <div key={label} className="flex gap-2">
            <dt className="w-10 shrink-0 text-slate-500">{label}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {venue.kind === 'private' && !venue.verified && (
        <p className="mt-2 text-sm text-amber-800">
          這間球館的資料還沒向球館確認，出發前請先
          <a
            href={directionsUrl(venue)}
            target="_blank"
            rel="noreferrer"
            className="mx-1 font-semibold underline"
          >
            在 Google 地圖查詢
          </a>
          。
        </p>
      )}

      <h3 className="mt-4 text-sm font-bold text-slate-800">這裡的課程</h3>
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
    </div>
  )
}
