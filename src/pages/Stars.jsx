import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import CourseSchedule from '../components/CourseSchedule'
import Jersey from '../components/Jersey'
import StarSpotlight, { StarTile } from '../components/StarSpotlight'
import { useAuth } from '../contexts/AuthContext'
import { useCatalog } from '../hooks/useGear'
import { fetchCourses } from '../utils/courses'
import { isEnded, taipeiNow } from '../utils/schedule'
import { SAMPLE_STARS, starOfDay } from '../utils/stars'
import { fetchStars } from '../utils/starsStore'
import { directionsUrl, fetchVenues } from '../utils/venues'

// /stars 是全部教練，/stars/:id 是單一教練的個人頁。
export default function Stars() {
  const { id } = useParams()
  const { byId } = useCatalog()
  const [stars, setStars] = useState(null)
  const [venues, setVenues] = useState([])
  const [error, setError] = useState(false)

  useEffect(() => {
    let alive = true
    fetchStars()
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

  let content
  if (error) {
    content = <Notice>目前讀不到教練資料，請重新整理頁面再試一次。</Notice>
  } else if (!stars) {
    content = <Notice>載入中…</Notice>
  } else if (id) {
    const star = [...stars, ...SAMPLE_STARS].find((s) => s.id === id)
    content = star ? (
      <Profile star={star} {...shared} />
    ) : (
      <Notice>
        找不到這位教練，可能已經取消公開。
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
  const isSample = stars.length === 0
  const list = isSample ? SAMPLE_STARS : stars
  const lead = starOfDay(list, taipeiNow().slice(0, 10))
  const others = list.filter((s) => s.id !== lead.id)

  return (
    <>
      <header className="mb-8 text-white">
        <h1 className="font-display text-5xl leading-none sm:text-7xl">主場球星</h1>
        <p className="mt-4 max-w-xl text-lg">
          每位教練都有一座主場，和一件印著自己名字的球衣。
        </p>
        {isSample && (
          <p className="mt-4 rounded-lg bg-white px-4 py-3 font-medium text-slate-800">
            下面是版面範例，不是真實教練。第一位教練公開個人頁後，範例就會消失。
          </p>
        )}
      </header>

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

      {others.length > 0 && (
        <section className="mt-14 border-t-2 border-white pt-6">
          <h2 className="text-2xl font-black text-white">更多球星</h2>
          <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3">
            {others.map((s) => (
              <li key={s.id}>
                <StarTile star={s} venue={venueById.get(s.venueId)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <Invite />
    </>
  )
}

function Invite() {
  const { isStaff } = useAuth()
  return (
    <section className="mt-14 flex items-center gap-5 border-t-2 border-white pt-8 text-white sm:gap-8">
      <Jersey name="你的名字" city="TAIWAN" kit="white" className="w-32 shrink-0 sm:w-44" />
      <div className="min-w-0">
        <h2 className="text-2xl font-black">你也是教練？</h2>
        <p className="mt-1">挑一件球衣，寫下你的戰績和主場，讓球友認識你。</p>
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

function Profile({ star, venueById, racketById }) {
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
          <h2 className="text-2xl font-black">上 {star.name} 的課</h2>
          <Courses star={star} />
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
          <section>
            <h2 className="text-2xl font-black">關於教練</h2>
            <p className="mt-3 whitespace-pre-line text-lg leading-relaxed">{star.bio}</p>
          </section>
        )}
      </div>
    </>
  )
}

function Courses({ star }) {
  const [courses, setCourses] = useState(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    if (star.sample) return undefined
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

  if (star.sample) return <p className="mt-3">教練開課後，課程會自動出現在這裡。</p>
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
                to={`/?q=${encodeURIComponent(c.title || '')}`}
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
