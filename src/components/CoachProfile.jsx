import { useEffect, useState } from 'react'
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { db } from '../firebase/config'
import { useAuth } from '../contexts/AuthContext'
import { roleLabel } from '../config'

const EMPTY_FORM = { display_name: '', phone: '', specialty: '', bio: '' }

// 教練後台的「個人資料」分頁：維護自己 users/{uid} 文件上的基本資訊。
export default function CoachProfile() {
  const { user, profile, refreshProfile } = useAuth()
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(null) // { ok, text }

  useEffect(() => {
    if (!profile) return
    setForm({
      display_name: profile.display_name || user?.displayName || '',
      phone: profile.phone ?? '',
      specialty: profile.specialty ?? '',
      bio: profile.bio ?? '',
    })
  }, [profile, user])

  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const handleSave = async (e) => {
    e.preventDefault()
    setMessage(null)
    if (!form.display_name.trim()) {
      setMessage({ ok: false, text: '請至少填寫顯示名稱。' })
      return
    }
    setSaving(true)
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        display_name: form.display_name.trim(),
        phone: form.phone.trim(),
        specialty: form.specialty.trim(),
        bio: form.bio.trim(),
        updated_at: serverTimestamp(),
      })
      await refreshProfile()
      setMessage({ ok: true, text: '已儲存個人資料。' })
    } catch (err) {
      console.error(err)
      setMessage({ ok: false, text: '儲存失敗，請確認 firestore.rules 已發佈後再試。' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={handleSave}
      className="max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-bold text-slate-800">個人基本資訊</h3>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
          {roleLabel(user, profile)}
        </span>
      </div>
      <p className="mt-0.5 text-xs text-slate-400">
        新增課程時，教練欄位留空會自動帶入你的顯示名稱。Email 為登入帳號，無法在此修改。
      </p>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="顯示名稱 / 教練稱呼" required>
          <input
            value={form.display_name}
            onChange={(e) => setField('display_name', e.target.value)}
            placeholder="林教練"
            className={inputCls}
          />
        </Field>
        <Field label="聯絡電話">
          <input
            type="tel"
            value={form.phone}
            onChange={(e) => setField('phone', e.target.value)}
            placeholder="0912-345-678"
            className={inputCls}
          />
        </Field>
        <Field label="登入 Email（唯讀）">
          <input
            value={user?.email ?? ''}
            readOnly
            className={inputCls + ' cursor-not-allowed bg-slate-50 text-slate-400'}
          />
        </Field>
        <Field label="專長">
          <input
            value={form.specialty}
            onChange={(e) => setField('specialty', e.target.value)}
            placeholder="基本步法、殺球、雙打戰術"
            className={inputCls}
          />
        </Field>
        <div className="sm:col-span-2">
          <Field label="自我介紹">
            <textarea
              value={form.bio}
              onChange={(e) => setField('bio', e.target.value)}
              rows={4}
              placeholder="簡單介紹教學經歷、證照或風格。"
              className={inputCls}
            />
          </Field>
        </div>
      </div>

      {message && (
        <div
          className={
            'mt-3 rounded-lg px-3 py-2 text-sm ' +
            (message.ok ? 'bg-brand-50 text-brand-700' : 'bg-rose-50 text-rose-700')
          }
        >
          {message.text}
        </div>
      )}

      <button
        type="submit"
        disabled={saving}
        className="mt-4 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
      >
        {saving ? '儲存中…' : '儲存個人資料'}
      </button>
    </form>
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
