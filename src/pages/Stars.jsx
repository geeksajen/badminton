import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import CourseSchedule from '../components/CourseSchedule'
import { PhotoField } from '../components/PhotoLinks'
import StarPoster from '../components/StarPoster'
import StarRequest from '../components/StarRequest'
import StarSpotlight, { StarTile } from '../components/StarSpotlight'
import { useAuth } from '../contexts/AuthContext'
import { useCatalog } from '../hooks/useGear'
import { setPageTitle } from '../site'
import { fetchCourses } from '../utils/courses'
import { isEnded, taipeiNow } from '../utils/schedule'
import { leadPool, starOfDay } from '../utils/stars'
import { fetchAllStars, hideCoach } from '../utils/starsStore'
import { directionsUrl, fetchVenues } from '../utils/venues'

const CITIES = ['臺北市', '新北市', '桃園市']

// /stars 是全部教練，/stars/:id 是單一教練的個人頁。
export default function Stars() {
  const { id } = useParams()
  const { byId } = useCatalog()
  const [stars, setStars] = useState(null)
  const [venues, setVenues] = useState([])
  const [error, setError] = useState(false)

  useEffect(() => {
    let alive = true
    fetchAllStars()
      .then((list) => alive && setStars(list))
      .catch((err) => {
        console.error(err)
        if (alive) setError(true)
      })
    fetchVenues()
      .then((d) => alive && setVenues(d.venues))
      .catch((err) => console.error(err)) // 讀不到就不顯示主場
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [id])

  const venueById = useMemo(() => new Map(venues.map((v) => [v.id, v])), [venues])
  const shared = { venueById, racketById: byId }

  const starName = stars?.find((s) => s.id === id)?.name
  useEffect(() => {
    setPageTitle(starName ? `${starName}・主場球星` : '主場球星')
  }, [starName])

  let content
  if (error) {
    content = <Notice>目前讀不到教練資料，請重新整理頁面再試一次。</Notice>
  } else if (!stars) {
    content = <Notice>載入中…</Notice>
  } else if (id) {
    const star = stars.find((s) => s.id === id)
    content = star ? (
      <Profile
        star={star}
        onHidden={() => setStars((list) => list.filter((s) => s.id !== star.id))}
        {...shared}
      />
    ) : (
      <Notice>
        找不到這位教練，可能已經下架。
        <Link to="/stars" className="ml-1 font-bold underline">
          看全部教練
        </Link>
      </Notice>
    )
  } else {
    content = <Lineup stars={stars} {...shared} />
  }

  return (
    <div className="star-court -my-6">
      <div className="mx-auto max-w-5xl px-4 pb-14 pt-8 sm:pt-10">{content}</div>
    </div>
  )
}

function Notice({ children }) {
  return <p className="py-32 text-center text-white">{children}</p>
}

function Lineup({ stars, venueById, racketById }) {
  const [city, setCity] = useState('')
  const [query, setQuery] = useState('')
  const lead = starOfDay(leadPool(stars), taipeiNow().slice(0, 10))
  const cityOf = (s) => venueById.get(s.venueId)?.city || s.city || ''
  const hasListed = stars.some((s) => s.listed)

  const q = query.trim().toLowerCase()
  const shown = stars.filter((s) => {
    if (city && cityOf(s) !== city) return false
    const place = venueById.get(s.venueId)?.name || s.place || ''
    return `${s.name} ${place} ${s.bio}`.toLowerCase().includes(q)
  })

  return (
    <>
      <header className="mb-8 text-white">
        <h1 className="font-display text-5xl leading-none sm:text-7xl">主場球星</h1>
        <p className="mt-4 max-w-xl text-lg">
          每位教練都有一座主場，和一張自己的球星海報。
        </p>
      </header>

      {lead && (
        <StarSpotlight
          star={lead}
          venue={venueById.get(lead.venueId)}
          racket={racketById.get(lead.racket)}
        >
          <Link
            to={`/stars/${lead.id}`}
            className="mt-6 inline-block rounded-lg bg-white px-5 py-3 font-bold text-slate-900 hover:bg-emerald-50"
          >
            看 {lead.name} 的個人頁
          </Link>
        </StarSpotlight>
      )}

      <section className="mt-14 border-t-2 border-white pt-6 text-white">
        <h2 className="text-2xl font-black">全部球星</h2>
        {hasListed && (
          <p className="mt-2 max-w-2xl">
            部分教練的資料整理自公開網頁，尚未由本人認領，也不代表已在本站開課。教練可以在自己的頁面認領，或要求修改、下架。
          </p>
        )}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {['', ...CITIES].map((c) => (
            <button
              key={c}
              onClick={() => setCity(c)}
              aria-pressed={city === c}
              className={
                'rounded-lg border-2 border-white px-3.5 py-2 font-bold ' +
                (city === c ? 'bg-white text-slate-900' : 'hover:bg-white/10')
              }
            >
              {c || '全部'} {c ? stars.filter((s) => cityOf(s) === c).length : stars.length}
            </button>
          ))}
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="搜尋教練或球館"
            placeholder="搜尋教練或球館"
            className="w-full rounded-lg bg-white px-3.5 py-2.5 text-base text-slate-900 outline-none focus:ring-2 focus:ring-[#ffd02e] sm:ml-auto sm:w-56"
          />
        </div>
        {shown.length === 0 ? (
          <p className="py-14 text-center">沒有符合的教練，換個關鍵字試試。</p>
        ) : (
          <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4">
            {shown.map((s) => (
              <li key={s.id}>
                <StarTile star={s} venue={venueById.get(s.venueId)} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <Invite />
    </>
  )
}

function Invite() {
  const { isStaff } = useAuth()
  return (
    <section className="mt-14 flex items-center gap-5 border-t-2 border-white pt-8 text-white sm:gap-8">
      <StarPoster id="you" name="你的名字" city="TAIWAN" kit="white" className="w-32 shrink-0 sm:w-44" />
      <div className="min-w-0">
        <h2 className="text-2xl font-black">你也是教練？</h2>
        <p className="mt-1">挑一個配色，寫下你的戰績和主場，讓球友認識你。</p>
        <Link
          to={isStaff ? '/admin?tab=profile' : '/dashboard'}
          className="mt-4 inline-block rounded-lg border-2 border-white px-4 py-2.5 font-bold hover:bg-white hover:text-slate-900"
        >
          {isStaff ? '製作我的球星頁' : '申請成為教練'}
        </Link>
      </div>
    </section>
  )
}

function Profile({ star, onHidden, venueById, racketById }) {
  const venue = venueById.get(star.venueId)
  return (
    <>
      <Link to="/stars" className="font-medium text-white underline underline-offset-4">
        主場球星
      </Link>
      <div className="mt-6">
        <StarSpotlight
          star={star}
          venue={venue}
          racket={racketById.get(star.racket)}
          headingLevel="h1"
        >
          <ShareButton name={star.name} />
        </StarSpotlight>
      </div>

      <div className="mt-12 grid gap-10 border-t-2 border-white pt-8 text-white md:grid-cols-2">
        <section>
          {star.listed ? (
            <Source star={star} onHidden={onHidden} />
          ) : (
            <>
              <h2 className="text-2xl font-black">上 {star.name} 的課</h2>
              <Courses star={star} />
            </>
          )}
          {venue && (
            <a
              href={directionsUrl(venue)}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-block font-medium underline underline-offset-4"
            >
              怎麼去{venue.name}
            </a>
          )}
        </section>
        {star.bio && (
          <section className={star.listed ? 'md:order-first' : ''}>
            <h2 className="text-2xl font-black">關於教練</h2>
            <p className="mt-3 whitespace-pre-line text-lg leading-relaxed">{star.bio}</p>
          </section>
        )}
      </div>
    </>
  )
}

// 還沒認領的頁面：交代資料來源，並提供認領、修改、下架的管道。
function Source({ star, onHidden }) {
  const { isSystemAdmin } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState(false)

  const hide = async () => {
    if (!window.confirm(`要下架「${star.name}」的頁面嗎？照片會一起拿掉，頁面之後可以在教練後台恢復。`)) return
    try {
      await hideCoach(star.id)
      onHidden()
      navigate('/stars')
    } catch (err) {
      console.error(err)
      setError(true)
    }
  }

  return (
    <>
      <h2 className="text-2xl font-black">資料來源</h2>
      <p className="mt-3">
        {star.name} 尚未認領這一頁，也沒有在本站開課。內容整理自
        <a
          href={star.source}
          target="_blank"
          rel="noreferrer"
          className="mx-1 font-bold underline underline-offset-4"
        >
          {star.sourceName}
        </a>
        ，可能不是最新的。
      </p>
      <StarRequest key={star.id} star={star} />
      {isSystemAdmin && (
        <div className="mt-6">
          <PhotoField key={star.id} id={star.id} />
          <button
            onClick={hide}
            className="mt-4 rounded-lg bg-white px-4 py-2.5 font-bold text-rose-700 hover:bg-rose-50"
          >
            下架這一頁（管理員）
          </button>
          {error && (
            <p role="alert" className="mt-2">
              沒有下架成功，請確認 firestore.rules 已發佈後再試。
            </p>
          )}
        </div>
      )}
    </>
  )
}

function Courses({ star }) {
  const [courses, setCourses] = useState(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    let alive = true
    fetchCourses()
      .then(({ list }) => alive && setCourses(list))
      .catch((err) => {
        console.error(err)
        if (alive) setError(true)
      })
    return () => {
      alive = false
    }
  }, [star])

  if (error) return <p className="mt-3">目前讀不到課程，請稍後再試。</p>
  if (!courses) return <p className="mt-3">載入課程中…</p>
  const now = taipeiNow()
  const open = courses.filter((c) => c.owner_uid === star.id && !isEnded(c, now))
  if (open.length === 0) return <p className="mt-3">目前沒有開放報名的課程。</p>

  return (
    <ul className="mt-3 space-y-3">
      {open.map((c) => {
        const left = Math.max(0, (c.max_capacity ?? 0) - (c.current_registrations ?? 0))
        return (
          <li key={c.id} className="rounded-xl bg-white p-4 text-slate-800">
            <p className="text-lg font-bold">{c.title}</p>
            <div className="mt-1 text-sm text-slate-600">
              <CourseSchedule course={c} />
              <p>{c.location}</p>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-sm">
                NT$ {Number(c.price ?? 0).toLocaleString()}，
                {left > 0 ? `剩 ${left} 位` : '已額滿'}
              </span>
              <Link
                to={`/courses?q=${encodeURIComponent(c.title || '')}`}
                className="shrink-0 rounded-lg bg-brand-700 px-4 py-2 text-sm font-bold text-white hover:bg-brand-600"
              >
                {left > 0 ? '前往報名' : '查看課程'}
              </Link>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function ShareButton({ name }) {
  const [copied, setCopied] = useState(false)
  const share = async () => {
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({ title: `${name}｜主場球星`, url })
      } else {
        await navigator.clipboard.writeText(url)
        setCopied(true)
      }
    } catch (err) {
      if (err.name !== 'AbortError') console.error(err) // 使用者自己關掉分享選單不算錯
    }
  }
  return (
    <button
      onClick={share}
      className="mt-6 rounded-lg bg-white px-5 py-3 font-bold text-slate-900 hover:bg-emerald-50"
    >
      {copied ? '已複製連結' : '分享這一頁'}
    </button>
  )
}
