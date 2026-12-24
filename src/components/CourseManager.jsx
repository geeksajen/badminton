import { useCallback, useEffect, useState } from 'react'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  updateDoc,
} from 'firebase/firestore'
import { db } from '../firebase/config'
import { useAuth } from '../contexts/AuthContext'
import { COURSES_CACHE_KEY, clearCache } from '../utils/cache'
import {
  addDays,
  formatDate,
  hasDates,
  isEnded,
  scheduleText,
  taipeiNow,
  weeklyDates,
} from '../utils/schedule'
import { fetchVenues, matchVenue } from '../utils/venues'

const EMPTY_FORM = {
  title: '',
  coach: '',
  location: '',
  dates: [],
  start_time: '',
  end_time: '',
  price: '',
  max_capacity: '',
  payment_info: '',
}

const MAX_WEEKS = 52

// 舊課程只有文字時間，例如「每週六 12:00-14:00」；抓得到時段就先帶入表單。
function parseHours(text) {
  const m = (text || '').match(/(\d{1,2}:\d{2})\s*[-–—~～至到]\s*(\d{1,2}:\d{2})/)
  return m ? [m[1].padStart(5, '0'), m[2].padStart(5, '0')] : ['', '']
}

export default function CourseManager() {
  const { user, profile, isSystemAdmin } = useAuth()
  const uid = user?.uid
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState(null) // null = 新增模式
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [formError, setFormError] = useState('')
  const [venues, setVenues] = useState([])
  const [newDate, setNewDate] = useState('')
  const [newWeeks, setNewWeeks] = useState('1')

  const loadCourses = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const snap = await getDocs(collection(db, 'courses'))
      const now = taipeiNow()
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        // 教練只看得到自己的課程；系統管理員看全部。
        .filter((c) => isSystemAdmin || c.owner_uid === uid)
        // 已結束的排最後，其餘依名稱。
        .sort(
          (a, b) =>
            isEnded(a, now) - isEnded(b, now) ||
            (a.title || '').localeCompare(b.title || '', 'zh-Hant'),
        )
      setCourses(list)
    } catch (err) {
      console.error(err)
      setError('載入課程失敗，請稍後再試。')
    } finally {
      setLoading(false)
    }
  }, [isSystemAdmin, uid])

  useEffect(() => {
    loadCourses()
  }, [loadCourses])

  // 地點欄的球館建議清單；讀不到也不影響新增課程。
  useEffect(() => {
    fetchVenues()
      .then((data) => setVenues(data.venues))
      .catch((err) => console.error(err))
  }, [])

  const matchedVenue = matchVenue(form.location, venues)

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const now = taipeiNow()
  const today = now.slice(0, 10)
  const minDate = addDays(today, -365)
  const maxDate = addDays(today, 730)
  const editingCourse = courses.find((c) => c.id === editingId)

  // 把「日期 + 連續幾週」併入已選日期；填錯時回傳錯誤訊息。
  const mergeNewDates = () => {
    if (!newDate) return { dates: form.dates }
    const weeks = Number(newWeeks)
    if (newDate < minDate || newDate > maxDate)
      return { error: '上課日期的年份好像不對，請再確認。' }
    if (!Number.isInteger(weeks) || weeks < 1 || weeks > MAX_WEEKS)
      return { error: `連續週數請填 1 到 ${MAX_WEEKS}。` }
    const merged = new Set([...form.dates, ...weeklyDates(newDate, weeks)])
    return { dates: [...merged].sort() }
  }

  const resetNewDate = () => {
    setNewDate('')
    setNewWeeks('1')
  }

  const handleAddDates = () => {
    const { dates, error: dateError } = mergeNewDates()
    setFormError(dateError || '')
    if (dateError) return
    setField('dates', dates)
    resetNewDate()
  }

  const resetForm = () => {
    setForm(EMPTY_FORM)
    resetNewDate()
    setEditingId(null)
    setFormError('')
  }

  const startEdit = (course) => {
    setEditingId(course.id)
    setFormError('')
    resetNewDate()
    const [start, end] = parseHours(course.time)
    setForm({
      title: course.title ?? '',
      coach: course.coach ?? '',
      location: course.location ?? '',
      dates: hasDates(course) ? course.dates : [],
      start_time: course.start_time || start,
      end_time: course.end_time || end,
      price: String(course.price ?? ''),
      max_capacity: String(course.max_capacity ?? ''),
      payment_info: course.payment_info ?? '',
    })
    // 捲到表單方便編輯
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setFormError('')

    const title = form.title.trim()
    const price = Number(form.price)
    const maxCap = Number(form.max_capacity)
    if (!title) return setFormError('請輸入課程名稱。')
    if (!Number.isFinite(price) || price < 0)
      return setFormError('學費請填 0 以上的數字。')
    if (!Number.isInteger(maxCap) || maxCap <= 0)
      return setFormError('名額上限請填大於 0 的整數。')

    // 日期填了但忘記按「加入」時，一起算進去。
    const { dates, error: dateError } = mergeNewDates()
    if (dateError) return setFormError(dateError)
    const schedule = {
      dates,
      start_time: form.start_time,
      end_time: form.end_time,
    }
    // 還沒填日期的舊課程可以先改其他欄位，時間文字維持原樣。
    const keepOldTime =
      editingCourse && !hasDates(editingCourse) && dates.length === 0
    if (!keepOldTime) {
      if (dates.length === 0) return setFormError('請加入至少一個上課日期。')
      if (!form.start_time || !form.end_time)
        return setFormError('請填上課的開始和結束時間。')
      if (form.end_time <= form.start_time)
        return setFormError('結束時間要晚於開始時間。')
      if (!editingId && isEnded(schedule, taipeiNow()))
        return setFormError('上課日期都已經過了，請加入之後的日期。')
    }

    // 編輯時：名額上限不可低於目前已報名人數，避免出現「-N 個名額」。
    if (editingId) {
      const taken = editingCourse?.current_registrations ?? 0
      if (maxCap < taken)
        return setFormError(`名額上限不可小於目前已報名人數（${taken} 人）。`)
    }

    // 教練欄位留空時，自動帶入自己的顯示名稱。
    const myName = profile?.display_name || user.displayName || user.email || ''
    const payload = {
      title,
      coach: form.coach.trim() || (editingId ? '' : myName),
      location: form.location.trim(),
      // time 是給還開著舊版網頁的人看的文字，新版畫面都用日期欄位。
      ...(keepOldTime
        ? {}
        : { ...schedule, time: scheduleText(schedule, taipeiNow()) }),
      price,
      max_capacity: maxCap,
      payment_info: form.payment_info.trim(),
    }

    setSaving(true)
    try {
      if (editingId) {
        await updateDoc(doc(db, 'courses', editingId), payload)
      } else {
        // 新課程已報名人數從 0 開始（Firestore 規則也會強制檢查）。
        await addDoc(collection(db, 'courses'), {
          ...payload,
          current_registrations: 0,
          owner_uid: uid,
          owner_name: myName,
        })
      }
      clearCache(COURSES_CACHE_KEY) // 讓自己的首頁下次抓到最新課程
      resetForm()
      await loadCourses()
    } catch (err) {
      console.error(err)
      setFormError('儲存失敗，請確認這是你自己的課程，且 Firestore 規則已更新。')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (course) => {
    const taken = course.current_registrations ?? 0
    const warn =
      taken > 0
        ? `「${course.title}」目前已有 ${taken} 人報名，刪除後這些報名紀錄會變成孤兒（學員的個人專區仍看得到）。\n\n確定要刪除嗎？`
        : `確定要刪除「${course.title}」嗎？`
    if (!window.confirm(warn)) return

    setBusyId(course.id)
    try {
      await deleteDoc(doc(db, 'courses', course.id))
      clearCache(COURSES_CACHE_KEY)
      if (editingId === course.id) resetForm()
      setCourses((prev) => prev.filter((c) => c.id !== course.id))
    } catch (err) {
      console.error(err)
      alert('刪除失敗，請稍後再試。')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      {/* 新增 / 編輯表單 */}
      <form
        onSubmit={handleSave}
        className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h3 className="text-base font-bold text-slate-800">
          {editingId ? '編輯課程' : '新增課程'}
        </h3>
        <p className="mt-0.5 text-xs text-slate-400">
          {editingId
            ? '修改後按「儲存變更」即可更新。'
            : '填寫課程資訊後按「新增課程」，學員立刻就能報名。'}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="課程名稱" required>
            <input
              value={form.title}
              onChange={(e) => setField('title', e.target.value)}
              placeholder="週六初階班"
              className={inputCls}
            />
          </Field>
          <Field label="教練">
            <input
              value={form.coach}
              onChange={(e) => setField('coach', e.target.value)}
              placeholder="林教練"
              className={inputCls}
            />
          </Field>
          <Field label="地點">
            <input
              value={form.location}
              onChange={(e) => setField('location', e.target.value)}
              placeholder="中正運動中心 3 樓"
              list="venue-options"
              className={inputCls}
            />
            <datalist id="venue-options">
              {venues.map((v) => (
                <option key={v.id} value={v.name} />
              ))}
            </datalist>
            {form.location.trim() && venues.length > 0 && (
              <span className="mt-1 block text-xs text-slate-500">
                {matchedVenue
                  ? `會顯示在球館地圖：${matchedVenue.name}`
                  : '這個地點不在球館地圖上，學員仍可在「課程報名」報名。'}
              </span>
            )}
          </Field>
          <fieldset className="rounded-xl border border-slate-200 p-4 sm:col-span-2">
            <legend className="px-1 text-xs font-medium text-slate-600">
              上課日期與時間<span className="text-rose-500"> *</span>
            </legend>
            {editingCourse && !hasDates(editingCourse) && (
              <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700">
                這堂課還沒有上課日期
                {editingCourse.time && `，原本寫的是「${editingCourse.time}」`}
                。補上日期後，球友才能用「今天」「這週末」找到它。
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="開始時間">
                <input
                  type="time"
                  value={form.start_time}
                  onChange={(e) => setField('start_time', e.target.value)}
                  className={inputCls}
                />
              </Field>
              <Field label="結束時間">
                <input
                  type="time"
                  value={form.end_time}
                  onChange={(e) => setField('end_time', e.target.value)}
                  className={inputCls}
                />
              </Field>
            </div>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <div className="min-w-[9rem] flex-1">
                <Field label="第一堂日期">
                  <input
                    type="date"
                    min={minDate}
                    max={maxDate}
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className={inputCls}
                  />
                </Field>
              </div>
              <div className="w-24">
                <Field label="連續幾週">
                  <input
                    type="number"
                    min="1"
                    max={MAX_WEEKS}
                    value={newWeeks}
                    onChange={(e) => setNewWeeks(e.target.value)}
                    className={inputCls}
                  />
                </Field>
              </div>
              <button
                type="button"
                onClick={handleAddDates}
                disabled={!newDate}
                className="rounded-xl border border-brand-600 bg-white px-4 py-2 text-sm font-semibold text-brand-700 transition hover:bg-brand-50 disabled:opacity-50"
              >
                加入日期
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              單次課填 1 週。一週上兩天的課，兩天分別加入。
            </p>
            {form.dates.length > 0 && (
              <>
                <p className="mt-3 text-xs font-medium text-slate-600">
                  共 {form.dates.length} 堂，遇到停課可以按 ✕ 拿掉那天：
                </p>
                <ul className="mt-1.5 flex flex-wrap gap-2">
                  {form.dates.map((d) => (
                    <li key={d}>
                      <button
                        type="button"
                        onClick={() =>
                          setField(
                            'dates',
                            form.dates.filter((x) => x !== d),
                          )
                        }
                        aria-label={`移除 ${formatDate(d, now)}`}
                        className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-sm text-slate-700 transition hover:bg-rose-50 hover:text-rose-700"
                      >
                        {formatDate(d, now)} ✕
                      </button>
                    </li>
                  ))}
                </ul>
                {isEnded(form, now) && (
                  <p className="mt-2 text-xs text-amber-700">
                    這些日期都已經過了，課程不會出現在首頁和地圖。
                  </p>
                )}
              </>
            )}
          </fieldset>
          <Field label="學費 (NT$)" required>
            <input
              type="number"
              min="0"
              value={form.price}
              onChange={(e) => setField('price', e.target.value)}
              placeholder="1200"
              className={inputCls}
            />
          </Field>
          <Field label="名額上限" required>
            <input
              type="number"
              min="1"
              value={form.max_capacity}
              onChange={(e) => setField('max_capacity', e.target.value)}
              placeholder="12"
              className={inputCls}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="繳費資訊（報名後顯示在學員的個人專區）">
              <textarea
                value={form.payment_info}
                onChange={(e) => setField('payment_info', e.target.value)}
                rows={2}
                placeholder={
                  '例：台新銀行(812) 1234-5678-901234 戶名：林教練\n轉帳後請至個人專區按「通知已匯款」'
                }
                className={inputCls}
              />
            </Field>
          </div>
        </div>

        {formError && (
          <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {formError}
          </div>
        )}

        <div className="mt-4 flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
          >
            {saving ? '儲存中…' : editingId ? '儲存變更' : '新增課程'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              取消編輯
            </button>
          )}
        </div>
      </form>

      {/* 課程清單 */}
      {loading ? (
        <div className="flex h-32 items-center justify-center text-slate-400">
          載入課程中…
        </div>
      ) : error ? (
        <div className="rounded-xl bg-rose-50 px-4 py-6 text-center text-sm text-rose-700">
          {error}
        </div>
      ) : courses.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-slate-500">
          還沒有任何課程，用上面的表單新增第一堂吧！
        </div>
      ) : (
        <div className="space-y-3">
          {courses.map((c) => {
            const taken = c.current_registrations ?? 0
            const max = c.max_capacity ?? 0
            return (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-800">{c.title}</span>
                    {isEnded(c, now) && (
                      <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                        已結束，已下架
                      </span>
                    )}
                    {!hasDates(c) && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                        請補上課日期
                      </span>
                    )}
                    {isSystemAdmin && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                        {c.owner_uid === uid
                          ? '我的課程'
                          : c.owner_name || '未指定擁有者'}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {[c.coach, scheduleText(c, now), c.location]
                      .filter(Boolean)
                      .join(' · ') || '—'}
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    NT$ {Number(c.price ?? 0).toLocaleString()}　·　報名 {taken}/
                    {max}
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    onClick={() => startEdit(c)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                  >
                    編輯
                  </button>
                  <button
                    onClick={() => handleDelete(c)}
                    disabled={busyId === c.id}
                    className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                  >
                    刪除
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

const inputCls =
  'w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100'

function Field({ label, required, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-600">
        {label}
        {required && <span className="text-rose-500"> *</span>}
      </span>
      {children}
    </label>
  )
}
