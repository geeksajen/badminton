import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  collection,
  doc,
  getDocs,
  increment,
  query,
  runTransaction,
  updateDoc,
  where,
} from 'firebase/firestore'
import { db } from '../firebase/config'
import { useAuth } from '../contexts/AuthContext'
import { COURSES_CACHE_KEY, clearCache, myRegsCacheKey } from '../utils/cache'
import { fetchCourses } from '../utils/courses'
import { isEnded, taipeiNow } from '../utils/schedule'
import CourseSchedule from '../components/CourseSchedule'
import CoachApplyCard from '../components/CoachApplyCard'
import ArsenalPanel from '../components/ArsenalPanel'
import PlayerCardPanel from '../components/PlayerCardPanel'

const STATUS_META = {
  pending: { label: '待繳費', cls: 'bg-amber-100 text-amber-700' },
  confirmed: { label: '已確認', cls: 'bg-brand-100 text-brand-700' },
  cancelled: { label: '已取消', cls: 'bg-slate-200 text-slate-500' },
}

export default function Dashboard() {
  const { user } = useAuth()
  const [registrations, setRegistrations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [coursesById, setCoursesById] = useState({}) // 用來顯示時間、學費與匯款資訊

  // 查詢「我的」報名紀錄：用 where(user_id == 我) 一次撈出，client 端排序，
  // 避免需要建立 Firestore 複合索引。依賴 user.uid，登入者變動才重抓，不會無窮迴圈。
  const loadMyRegistrations = useCallback(async () => {
    if (!user) return
    setLoading(true)
    setError('')
    try {
      const q = query(
        collection(db, 'registrations'),
        where('user_id', '==', user.uid),
      )
      const snap = await getDocs(q)
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.created_at?.seconds ?? 0) - (a.created_at?.seconds ?? 0))
      setRegistrations(list)
    } catch (err) {
      console.error(err)
      setError('載入報名紀錄失敗，請稍後再試。')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    loadMyRegistrations()
  }, [loadMyRegistrations])

  // 課程資料沿用首頁的 1 小時暫存，只在掛載時讀一次。
  useEffect(() => {
    let ignore = false
    fetchCourses()
      .then(({ list }) => {
        if (!ignore) setCoursesById(Object.fromEntries(list.map((c) => [c.id, c])))
      })
      .catch((err) => console.error(err)) // 失敗不擋畫面，只是看不到課程細節
    return () => {
      ignore = true
    }
  }, [])

  const handleNotifyPaid = async (reg) => {
    setBusyId(reg.id)
    try {
      await updateDoc(doc(db, 'registrations', reg.id), {
        payment_notified: true,
      })
      setRegistrations((prev) =>
        prev.map((r) =>
          r.id === reg.id ? { ...r, payment_notified: true } : r,
        ),
      )
    } catch (err) {
      console.error(err)
      alert('操作失敗，請稍後再試。')
    } finally {
      setBusyId(null)
    }
  }

  const handleCancel = async (reg) => {
    if (!window.confirm(`確定要取消「${reg.course_title}」的報名嗎？`)) return
    setBusyId(reg.id)
    try {
      // 用交易把報名標記為取消，同時把課程的已報名人數 -1（釋出名額）。
      await runTransaction(db, async (tx) => {
        const regRef = doc(db, 'registrations', reg.id)
        const courseRef = doc(db, 'courses', reg.course_id)

        const [regSnap, courseSnap] = await Promise.all([
          tx.get(regRef),
          tx.get(courseRef),
        ])

        if (!regSnap.exists() || regSnap.data().status === 'cancelled') {
          throw new Error('ALREADY_CANCELLED')
        }

        tx.update(regRef, { status: 'cancelled', payment_notified: false })

        if (courseSnap.exists()) {
          const current = courseSnap.data().current_registrations ?? 0
          if (current > 0) {
            tx.update(courseRef, { current_registrations: increment(-1) })
          }
        }
      })

      setRegistrations((prev) =>
        prev.map((r) =>
          r.id === reg.id
            ? { ...r, status: 'cancelled', payment_notified: false }
            : r,
        ),
      )
      // 名額有變動，清掉首頁課程暫存；同時清掉「我的報名」暫存，
      // 讓首頁的按鈕從「已報名」恢復成「我要報名」。
      clearCache(COURSES_CACHE_KEY)
      if (user) clearCache(myRegsCacheKey(user.uid))
    } catch (err) {
      if (err.message === 'ALREADY_CANCELLED') {
        await loadMyRegistrations()
      } else {
        console.error(err)
        alert('取消失敗，請稍後再試。')
      }
    } finally {
      setBusyId(null)
    }
  }

  // 個人統計摘要：進行中（待繳費+已確認，不含已結束的課程）、待繳費、已確認。
  const summary = useMemo(() => {
    const active = registrations.filter((r) => r.status !== 'cancelled')
    const now = taipeiNow()
    return {
      active: active.filter((r) => {
        const course = coursesById[r.course_id]
        return !course || !isEnded(course, now)
      }).length,
      pending: active.filter((r) => r.status === 'pending').length,
      confirmed: active.filter((r) => r.status === 'confirmed').length,
    }
  }, [registrations, coursesById])

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-slate-800">個人專區</h1>
        <p className="mt-1 text-sm text-slate-500">
          嗨，{user?.displayName || user?.email}！這裡有你的球友卡、軍火庫和報名的課程。
        </p>
      </div>

      <PlayerCardPanel />
      <ArsenalPanel />

      {/* 成為教練：申請 / 審核狀態（系統管理員不顯示） */}
      <CoachApplyCard />

      <h2 className="mb-3 mt-8 text-lg font-bold text-slate-800">我報名的課程</h2>
      {!loading && !error && registrations.length > 0 && (
        <div className="mb-5 grid grid-cols-3 gap-3">
          <SummaryChip label="進行中" value={summary.active} tone="slate" />
          <SummaryChip label="待繳費" value={summary.pending} tone="amber" />
          <SummaryChip label="已確認" value={summary.confirmed} tone="brand" />
        </div>
      )}

      {loading ? (
        <div className="flex h-48 items-center justify-center text-slate-400">
          載入中…
        </div>
      ) : error ? (
        <div className="rounded-xl bg-rose-50 px-4 py-6 text-center text-sm text-rose-700">
          {error}
        </div>
      ) : registrations.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-12 text-center text-slate-500">
          你還沒有報名任何課程，
          <Link to="/courses" className="font-semibold text-brand-700 underline">
            挑一堂課
          </Link>
          吧！
        </div>
      ) : (
        <div className="space-y-3">
          {registrations.map((reg) => {
            const meta = STATUS_META[reg.status] || STATUS_META.pending
            const isCancelled = reg.status === 'cancelled'
            const isConfirmed = reg.status === 'confirmed'
            const busy = busyId === reg.id
            const course = coursesById[reg.course_id]
            const ended = course ? isEnded(course, taipeiNow()) : false
            return (
              <div
                key={reg.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-slate-800">
                      {reg.course_title}
                    </h3>
                    {course && (
                      <div className="mt-0.5 text-sm text-slate-500">
                        <CourseSchedule course={course} />
                        {course.location && <div>{course.location}</div>}
                      </div>
                    )}
                    <p className="mt-0.5 text-xs text-slate-400">
                      報名人：{reg.user_name}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {ended && !isCancelled && (
                      <span className="rounded-full bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-500">
                        課程已結束
                      </span>
                    )}
                    <span
                      className={
                        'rounded-full px-2.5 py-1 text-xs font-semibold ' +
                        meta.cls
                      }
                    >
                      {meta.label}
                    </span>
                    {reg.payment_notified && !isCancelled && !isConfirmed && (
                      <span className="rounded-full bg-sky-100 px-2.5 py-1 text-xs font-semibold text-sky-700">
                        已通知匯款
                      </span>
                    )}
                  </div>
                </div>

                {reg.status === 'pending' && (
                  <PaymentInfo course={course} notified={reg.payment_notified} />
                )}

                {!isCancelled && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {!isConfirmed && (
                      <button
                        onClick={() => handleNotifyPaid(reg)}
                        disabled={busy || reg.payment_notified}
                        className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
                      >
                        {reg.payment_notified ? '已通知匯款' : '通知已匯款'}
                      </button>
                    )}
                    <button
                      onClick={() => handleCancel(reg)}
                      disabled={busy}
                      className="rounded-xl border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                    >
                      取消報名
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// 待繳費時顯示應繳學費與教練提供的匯款資訊。
function PaymentInfo({ course, notified }) {
  return (
    <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-semibold text-amber-800">應繳學費</span>
        <span className="text-base font-bold text-amber-800">
          {course ? `NT$ ${Number(course.price ?? 0).toLocaleString()}` : '請洽教練'}
        </span>
      </div>
      <p className="mt-1.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-amber-700">
        {course?.payment_info || '教練尚未提供匯款資訊，請直接與教練聯繫。'}
      </p>
      {!notified && (
        <p className="mt-1.5 text-xs text-amber-600">
          匯款完成後請按「通知已匯款」，教練確認收款後即完成報名。
        </p>
      )}
    </div>
  )
}

function SummaryChip({ label, value, tone }) {
  const tones = {
    slate: 'text-slate-800',
    amber: 'text-amber-600',
    brand: 'text-brand-600',
  }
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-sm">
      <div className={'text-2xl font-bold ' + (tones[tone] || tones.slate)}>
        {value}
      </div>
      <div className="mt-0.5 text-xs font-medium text-slate-400">{label}</div>
    </div>
  )
}
