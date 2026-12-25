import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  collection,
  doc,
  getDocs,
  increment,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore'
import { db } from '../firebase/config'
import { useAuth } from '../contexts/AuthContext'
import {
  COURSES_CACHE_KEY,
  clearCache,
  myRegsCacheKey,
  readCache,
  writeCache,
} from '../utils/cache'
import { fetchCourses } from '../utils/courses'
import { isEnded, taipeiNow } from '../utils/schedule'
import CourseCard from '../components/CourseCard'

// 首頁（/）和課程報名頁（/courses）共用同一份課程列表。
export default function Home({ coursesOnly = false }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { pathname, search: urlQuery } = useLocation()

  const [allCourses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [fromCache, setFromCache] = useState(false)
  const [registeringId, setRegisteringId] = useState(null)
  const [toast, setToast] = useState(null) // { type, msg }
  // 從球館地圖、球星頁或測驗點「前往報名」過來時，用網址的 ?q= 帶入關鍵字。
  const [searchParams] = useSearchParams()
  const keyword = searchParams.get('q') || ''
  const [search, setSearch] = useState(keyword)
  useEffect(() => setSearch(keyword), [keyword])
  const [onlyAvailable, setOnlyAvailable] = useState(false)
  const [registeredIds, setRegisteredIds] = useState([]) // 我已報名（有效）的 course_id

  // 抓課程列表：優先用 LocalStorage 暫存（1 小時），過期才向 Firestore 單次讀取。
  // forceRefresh = true 時略過暫存（例如使用者按「重新整理」按鈕）。
  const loadCourses = useCallback(async (forceRefresh = false) => {
    setLoading(true)
    setError('')

    try {
      const { list, fromCache: cached } = await fetchCourses(forceRefresh)
      setCourses(list)
      setFromCache(cached)
    } catch (err) {
      console.error(err)
      setError('載入課程失敗，請確認網路或 Firebase 設定。')
    } finally {
      setLoading(false)
    }
  }, [])

  // 依賴 loadCourses（已用 useCallback 穩定），只會在掛載時跑一次，不會無窮迴圈。
  useEffect(() => {
    loadCourses(false)
  }, [loadCourses])

  // 載入「我已報名（未取消）的課程 id」，用來在首頁標示哪些課已報名。
  // 比照課程列表：先讀 1 小時的 localStorage 快取，過期才向 Firestore 查一次，
  // 查詢量很小（只撈自己的報名）。依賴 user?.uid，登入者變動才重抓。
  const loadMyRegs = useCallback(async (forceRefresh = false) => {
    if (!user) {
      setRegisteredIds([])
      return
    }
    const cacheKey = myRegsCacheKey(user.uid)
    if (!forceRefresh) {
      const cached = readCache(cacheKey)
      if (cached) {
        setRegisteredIds(cached)
        return
      }
    }
    try {
      const q = query(
        collection(db, 'registrations'),
        where('user_id', '==', user.uid),
      )
      const snap = await getDocs(q)
      const ids = snap.docs
        .map((d) => d.data())
        .filter((r) => r.status !== 'cancelled')
        .map((r) => r.course_id)
      setRegisteredIds(ids)
      writeCache(cacheKey, ids)
    } catch (err) {
      // 失敗不擋畫面，最壞情況就是按鈕沒標示「已報名」，報名時 transaction 仍會把關。
      console.error(err)
    }
  }, [user])

  useEffect(() => {
    loadMyRegs(false)
  }, [loadMyRegs])

  // 最後一堂已下課的課程自動下架（資料仍保留，教練後台和個人專區看得到）。
  const courses = useMemo(() => {
    const now = taipeiNow()
    return allCourses.filter((c) => !isEnded(c, now))
  }, [allCourses])

  // 課程篩選：關鍵字（課名/教練/地點）+「只看尚有名額」。純前端，不額外讀 Firestore。
  const visibleCourses = useMemo(() => {
    const kw = search.trim().toLowerCase()
    return courses.filter((c) => {
      if (onlyAvailable) {
        const remaining =
          (c.max_capacity ?? 0) - (c.current_registrations ?? 0)
        if (remaining <= 0) return false
      }
      if (!kw) return true
      return (
        (c.title || '').toLowerCase().includes(kw) ||
        (c.coach || '').toLowerCase().includes(kw) ||
        (c.location || '').toLowerCase().includes(kw)
      )
    })
  }, [courses, search, onlyAvailable])

  const showToast = (type, msg) => {
    setToast({ type, msg })
    setTimeout(() => setToast(null), 3500)
  }

  const handleRegister = async (course) => {
    // 未登入 → 導向登入頁
    if (!user) {
      navigate('/login', { state: { from: { pathname, search: urlQuery } } })
      return
    }

    // 已報名（有效）→ 不重複報名，直接帶去個人專區查看 / 管理。
    if (registeredIds.includes(course.id)) {
      navigate('/dashboard')
      return
    }

    const regId = `${user.uid}_${course.id}`
    setRegisteringId(course.id)

    try {
      // 只有在按下報名的這一刻，才在交易中讀取「課程」與「報名紀錄」文件，
      // 確認名額與是否重複報名；用 transaction 保證原子性，避免超賣。
      await runTransaction(db, async (tx) => {
        const courseRef = doc(db, 'courses', course.id)
        const regRef = doc(db, 'registrations', regId)

        const [courseSnap, regSnap] = await Promise.all([
          tx.get(courseRef),
          tx.get(regRef),
        ])

        if (!courseSnap.exists()) {
          throw new Error('COURSE_NOT_FOUND')
        }

        const data = courseSnap.data()
        const current = data.current_registrations ?? 0
        const max = data.max_capacity ?? 0

        // 報名紀錄已存在：若仍有效就是重複報名；若先前已取消，則「重新啟用」。
        if (regSnap.exists() && regSnap.data().status !== 'cancelled') {
          throw new Error('ALREADY_REGISTERED')
        }
        // 頁面開著沒重整時，課程可能已經結束。
        if (isEnded(data, taipeiNow())) {
          throw new Error('ENDED')
        }
        if (current >= max) {
          throw new Error('FULL')
        }

        if (regSnap.exists()) {
          // 重新啟用先前取消的報名（文件已存在，用 update 而非 set）。
          tx.update(regRef, {
            status: 'pending',
            payment_notified: false,
            course_owner_uid: data.owner_uid || '',
            created_at: serverTimestamp(),
          })
        } else {
          tx.set(regRef, {
            registration_id: regId,
            user_id: user.uid,
            user_name: user.displayName || user.email,
            user_email: user.email,
            course_id: course.id,
            course_title: data.title || course.title || '',
            // 讓教練只查得到自己課程的報名（Firestore 規則會核對）。
            course_owner_uid: data.owner_uid || '',
            status: 'pending',
            payment_notified: false,
            created_at: serverTimestamp(),
          })
        }

        // 用 increment 而非寫死數字：多人同時報名時，規則才不會誤判人數不符。
        tx.update(courseRef, { current_registrations: increment(1) })
      })

      // 報名成功：本地更新名額與「已報名」清單 + 清掉暫存（下次進首頁會抓到最新數字）。
      setCourses((prev) =>
        prev.map((c) =>
          c.id === course.id
            ? { ...c, current_registrations: (c.current_registrations ?? 0) + 1 }
            : c,
        ),
      )
      setRegisteredIds((prev) =>
        prev.includes(course.id) ? prev : [...prev, course.id],
      )
      clearCache(COURSES_CACHE_KEY)
      clearCache(myRegsCacheKey(user.uid))
      showToast('success', `已報名「${course.title}」，請至個人專區完成繳費！`)
    } catch (err) {
      if (err.message === 'ALREADY_REGISTERED') {
        // 本地狀態落後（例如在別處報名過）→ 補進清單，按鈕立即變「已報名」。
        setRegisteredIds((prev) =>
          prev.includes(course.id) ? prev : [...prev, course.id],
        )
        clearCache(myRegsCacheKey(user.uid))
        showToast('error', '你已經報名過這堂課了，請至個人專區查看。')
      } else if (err.message === 'FULL') {
        showToast('error', '抱歉，這堂課剛剛已額滿。')
        clearCache(COURSES_CACHE_KEY)
        loadCourses(true)
      } else if (err.message === 'ENDED') {
        showToast('error', '這堂課已經結束，無法報名。')
        loadCourses(true)
      } else if (err.message === 'COURSE_NOT_FOUND') {
        showToast('error', '找不到這堂課程，可能已被移除。')
      } else if (err.code === 'permission-denied') {
        // 規則擋下：多半是同一瞬間被別人搶走最後名額，重抓最新名額。
        console.error(err)
        showToast('error', '報名未成功，名額可能剛好額滿，已更新最新名額。')
        loadCourses(true)
      } else {
        console.error(err)
        showToast('error', '報名失敗，請稍後再試。')
      }
    } finally {
      setRegisteringId(null)
    }
  }

  const totalRemaining = courses.reduce(
    (sum, c) =>
      sum + Math.max(0, (c.max_capacity ?? 0) - (c.current_registrations ?? 0)),
    0,
  )

  const Heading = coursesOnly ? 'h1' : 'h2'

  return (
    <div>
      {!coursesOnly && (
        <>
          <section className="relative mb-6 overflow-hidden rounded-3xl bg-[#0d5a45] px-6 py-9 text-white sm:px-10 sm:py-14">
            <CourtLines />
            <div className="relative max-w-sm">
              <h1 className="font-display text-4xl leading-tight sm:text-5xl">
                上場前，<br />
                先來主場。
              </h1>
              <p className="mt-4 text-balance leading-relaxed">
                找課程、查球館、認識教練，再測出你的打法。打羽球需要的，都在這裡。
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to="/courses"
                  className="rounded-lg bg-[#ffd02e] px-5 py-3 font-bold text-slate-900 hover:bg-[#ffdc5e]"
                >
                  線上報名課程
                </Link>
                <Link
                  to="/map"
                  className="rounded-lg border-2 border-white px-5 py-3 font-bold hover:bg-white hover:text-slate-900"
                >
                  找附近球館
                </Link>
              </div>
            </div>
          </section>

          <Link
            to="/quiz"
            className="mb-8 flex items-center justify-between gap-4 rounded-2xl bg-[#8f2412] px-5 py-4 text-white transition hover:bg-[#a52d18]"
          >
            <span>
              <span className="font-display block text-xl">羽球打法測驗</span>
              <span className="mt-1 block text-sm">
                你是後場重砲，還是網前刺客？回答 10 題，拿一張自己的球友卡。
              </span>
            </span>
            <span className="shrink-0 rounded-lg bg-white px-3 py-2 text-sm font-bold text-slate-900">
              開始
            </span>
          </Link>
        </>
      )}

      <div className="mb-4 flex items-start justify-between gap-3 sm:items-center">
        <div>
          <Heading className={(coursesOnly ? 'text-2xl' : 'text-xl') + ' font-bold text-slate-800'}>
            {coursesOnly ? '課程報名' : '近期課程'}
          </Heading>
          <p className="mt-0.5 text-sm text-slate-500">
            {courses.length > 0
              ? `目前 ${courses.length} 堂課、尚有 ${totalRemaining} 個名額。`
              : '從初階到進階，選一堂適合你的課。'}
            {user ? '報名後可以在個人專區追蹤繳費。' : '登入後就能線上報名、追蹤繳費。'}
            {fromCache && (
              <span className="ml-1 text-slate-400">（顯示暫存資料）</span>
            )}
          </p>
        </div>
        <button
          onClick={() => loadCourses(true)}
          className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          重新整理
        </button>
      </div>

      {/* 搜尋 + 篩選（純前端，不額外消耗 Firestore 讀取） */}
      {courses.length > 0 && (
        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋課程名稱、教練或地點…"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
          <label className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => setOnlyAvailable(e.target.checked)}
              className="h-4 w-4 accent-brand-600"
            />
            只看尚有名額
          </label>
        </div>
      )}

      {toast && (
        <div
          className={
            'mb-4 rounded-xl px-4 py-3 text-sm font-medium ' +
            (toast.type === 'success'
              ? 'bg-brand-50 text-brand-700'
              : 'bg-rose-50 text-rose-700')
          }
        >
          {toast.msg}
        </div>
      )}

      {loading ? (
        <div className="flex h-48 items-center justify-center text-slate-400">
          載入課程中…
        </div>
      ) : error ? (
        <div className="rounded-xl bg-rose-50 px-4 py-6 text-center text-sm text-rose-700">
          {error}
        </div>
      ) : courses.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-12 text-center text-slate-500">
          目前還沒有課程。教練可至「教練後台 → 課程管理」新增課程。
        </div>
      ) : visibleCourses.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-12 text-center text-slate-500">
          找不到符合條件的課程，試試其他關鍵字或取消篩選。
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCourses.map((course) => (
            <CourseCard
              key={course.id}
              course={course}
              onRegister={handleRegister}
              registering={registeringId === course.id}
              registered={registeredIds.includes(course.id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// 首頁橫幅右側的球場線（裝飾用）。
function CourtLines() {
  return (
    <svg
      viewBox="0 0 400 400"
      aria-hidden="true"
      className="absolute -right-48 top-0 h-full overflow-visible opacity-20 sm:-right-6 sm:opacity-100"
    >
      <g transform="translate(215 200) rotate(24)" fill="none" stroke="#fff" strokeWidth="4">
        <rect x="-122" y="-268" width="244" height="536" fill="#11694f" />
        <path d="M-104-268v536M104-268v536M-122-237h244M-122 237h244M-122-79h244M-122 79h244M0-268v189M0 79v189" />
        <path d="M-140 0h280" strokeWidth="8" />
      </g>
      <circle cx="262" cy="128" r="17" fill="#ffd02e" />
    </svg>
  )
}
