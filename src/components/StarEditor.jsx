import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import StarPoster from './StarPoster'
import { ViewCount } from './StarViews'
import { useAuth } from '../contexts/AuthContext'
import { useCatalog } from '../hooks/useGear'
import { BRANDS, normalizeGear } from '../utils/gear'
import { TYPES } from '../utils/playstyle'
import { KITS, LIMITS, cityLine, normalizeStar, parseIg, splitSkills } from '../utils/stars'
import { fetchMyStar, publishStar, unpublishStar } from '../utils/starsStore'
import { fetchVenues } from '../utils/venues'

const inputCls =
  'mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base font-normal outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100'

const toForm = (star) => ({
  ...star,
  years: star.years || '',
  skills: star.skills.join('、'),
  honors: Array.from({ length: LIMITS.honors }, (_, i) => star.honors[i] || ''),
})
const toStar = (form) => normalizeStar({ ...form, skills: splitSkills(form.skills) })

// 教練後台「個人資料」裡的球星頁編輯。按下公開才會寫進公開的 stars/{uid}。
export default function StarEditor() {
  const { user, profile } = useAuth()
  const uid = user?.uid
  const { catalog } = useCatalog()
  const [form, setForm] = useState(null)
  const [isPublic, setIsPublic] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [venues, setVenues] = useState([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null) // { ok, text }

  const gear = useMemo(() => normalizeGear(profile?.gear), [profile])

  useEffect(() => {
    fetchVenues()
      .then((d) => setVenues(d.venues))
      .catch((err) => console.error(err))
  }, [])

  // 只在換人登入時載入一次，之後不會蓋掉正在填的內容。
  useEffect(() => {
    if (!uid) return undefined
    let alive = true
    setForm(null)
    fetchMyStar(uid)
      .catch((err) => {
        console.error('讀取球星頁失敗（請確認 firestore.rules 已發佈）', err)
        if (alive) {
          setMessage({ ok: false, text: '讀不到已公開的內容，請確認 firestore.rules 已發佈。' })
        }
        return null
      })
      .then((star) => {
        if (!alive) return
        const main = gear.rackets.find((r) => r.id === gear.main)
        setIsPublic(Boolean(star))
        setAgreed(Boolean(star))
        setForm(
          toForm(
            star ||
              normalizeStar({
                name: profile?.display_name || user.displayName,
                bio: profile?.bio,
                skills: splitSkills(profile?.specialty),
                racket: main?.id,
                racketColor: main?.color,
              }),
          ),
        )
      })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid])

  if (!form) return <p className="mt-6 text-slate-500">載入球星頁中…</p>

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const venue = venues.find((v) => v.id === form.venueId)
  const racket = catalog?.rackets.find((r) => r.id === form.racket)

  const run = async (task, ok) => {
    setBusy(true)
    setMessage(null)
    try {
      await task()
      setMessage({ ok: true, text: ok })
      return true
    } catch (err) {
      console.error(err)
      setMessage({ ok: false, text: '沒有存成功，請確認 firestore.rules 已發佈後再試。' })
      return false
    } finally {
      setBusy(false)
    }
  }

  const publish = async (e) => {
    e.preventDefault()
    const star = toStar(form)
    if (!star.name) {
      setMessage({ ok: false, text: '請填寫印在海報上的名字。' })
      return
    }
    if (form.ig.trim() && !parseIg(form.ig)) {
      setMessage({ ok: false, text: 'IG 帳號看起來不對，請填帳號名稱或個人頁連結。' })
      return
    }
    if (await run(() => publishStar(uid, star), '已公開，球友現在看得到你的球星頁。')) {
      setIsPublic(true)
      setForm(toForm(star))
    }
  }

  const unpublish = async () => {
    if (await run(() => unpublishStar(uid), '已取消公開，網站上看不到你的球星頁了。')) {
      setIsPublic(false)
      setAgreed(false)
    }
  }

  return (
    <form onSubmit={publish} className="mt-8 max-w-4xl">
      <h3 className="text-lg font-bold text-slate-800">我的球星頁</h3>
      <p className="mt-1 text-sm text-slate-600">
        公開後會出現在「主場球星」。電話和 Email 不會顯示。
      </p>
      {isPublic && <ViewCount id={uid} className="mt-4 max-w-md border border-slate-200" />}

      <div className="mt-4 grid gap-6 md:grid-cols-[17rem_minmax(0,1fr)]">
        <div className="self-start rounded-2xl bg-[#0d5a45] p-5 md:sticky md:top-24">
          <StarPoster
            id={uid}
            name={form.name.trim() || '你的名字'}
            city={cityLine(venue)}
            kit={form.kit}
            className="mx-auto w-full max-w-[14rem]"
          />
          <fieldset className="mt-4">
            <legend className="text-sm font-semibold text-white">海報配色</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {Object.entries(KITS).map(([key, k]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => set('kit', key)}
                  aria-pressed={form.kit === key}
                  aria-label={k.label}
                  title={k.label}
                  className={
                    'h-10 w-10 rounded-full border-2 border-white/60 ' +
                    (form.kit === key ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0d5a45]' : '')
                  }
                  style={{ background: `linear-gradient(135deg, ${k.body} 60%, ${k.trim} 60%)` }}
                />
              ))}
            </div>
          </fieldset>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="印在海報上的名字">
            <input
              value={form.name}
              maxLength={LIMITS.name}
              onChange={(e) => set('name', e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="打法">
            <select
              value={form.style}
              onChange={(e) => set('style', e.target.value)}
              className={inputCls}
            >
              <option value="">不顯示</option>
              {Object.entries(TYPES)
                .filter(([k, t]) => !t.legacy || k === form.style)
                .map(([k, t]) => (
                <option key={k} value={k}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="一句話" wide>
            <input
              value={form.motto}
              maxLength={LIMITS.motto}
              onChange={(e) => set('motto', e.target.value)}
              placeholder="例如：後場這塊地，是我的"
              className={inputCls}
            />
          </Field>
          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-semibold text-slate-700">代表戰績，最多三項</legend>
            {form.honors.map((h, i) => (
              <input
                key={i}
                value={h}
                maxLength={LIMITS.honor}
                aria-label={`代表戰績第 ${i + 1} 項`}
                onChange={(e) =>
                  set(
                    'honors',
                    form.honors.map((x, j) => (j === i ? e.target.value : x)),
                  )
                }
                placeholder={i === 0 ? '例如：2024 全國排名賽 男雙冠軍' : ''}
                className={inputCls}
              />
            ))}
          </fieldset>
          <Field label="主場球館">
            <select
              value={form.venueId}
              onChange={(e) => set('venueId', e.target.value)}
              className={inputCls}
            >
              <option value="">未選</option>
              {['臺北市', '新北市', '桃園市'].map((city) => (
                <optgroup key={city} label={city}>
                  {venues
                    .filter((v) => v.city === city)
                    .map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </Field>
          <Field label="主武器">
            <select
              value={form.racket}
              onChange={(e) => {
                const next = catalog?.rackets.find((r) => r.id === e.target.value)
                setForm((f) => ({
                  ...f,
                  racket: e.target.value,
                  racketColor: next?.colors?.[0] || '',
                }))
              }}
              className={inputCls}
            >
              <option value="">未選</option>
              {Object.entries(BRANDS).map(([b, label]) => {
                const items = (catalog?.rackets || []).filter((r) => r.brand === b)
                return (
                  items.length > 0 && (
                    <optgroup key={b} label={label}>
                      {items.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </optgroup>
                  )
                )
              })}
            </select>
          </Field>
          {racket?.colors?.length > 1 && (
            <Field label="球拍配色">
              <select
                value={form.racketColor}
                onChange={(e) => set('racketColor', e.target.value)}
                className={inputCls}
              >
                {racket.colors.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
          )}
          <Field label="證照">
            <input
              value={form.cert}
              maxLength={LIMITS.cert}
              onChange={(e) => set('cert', e.target.value)}
              placeholder="例如：中華羽協 A 級教練"
              className={inputCls}
            />
          </Field>
          <Field label="教學幾年">
            <input
              type="number"
              min="1"
              max={LIMITS.years}
              value={form.years}
              onChange={(e) => set('years', e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="IG 帳號或連結" wide>
            <input
              value={form.ig}
              maxLength={200}
              onChange={(e) => set('ig', e.target.value)}
              placeholder="@your.name"
              className={inputCls}
            />
          </Field>
          <Field label={`專長，用頓號分開，最多 ${LIMITS.skills} 項`} wide>
            <input
              value={form.skills}
              onChange={(e) => set('skills', e.target.value)}
              placeholder="步法、殺球、雙打輪轉"
              className={inputCls}
            />
          </Field>
          <Field label="關於你" wide>
            <textarea
              value={form.bio}
              rows={4}
              maxLength={LIMITS.bio}
              onChange={(e) => set('bio', e.target.value)}
              className={inputCls}
            />
          </Field>

          <div className="sm:col-span-2">
            <label className="flex items-start gap-3 text-slate-700">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-1 h-5 w-5 shrink-0 accent-brand-700"
              />
              以上內容屬實，我同意公開在網站上。我可以隨時取消公開。
            </label>
            {message && (
              <p
                role="status"
                className={
                  'mt-3 rounded-lg px-3 py-2 text-sm ' +
                  (message.ok ? 'bg-brand-50 text-brand-700' : 'bg-rose-50 text-rose-700')
                }
              >
                {message.text}
              </p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={busy || !agreed}
                className="rounded-xl bg-brand-700 px-5 py-2.5 font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
              >
                {isPublic ? '更新球星頁' : '公開球星頁'}
              </button>
              {isPublic && (
                <>
                  <Link to={`/stars/${uid}`} className="font-medium text-brand-700 underline">
                    查看我的球星頁
                  </Link>
                  <button
                    type="button"
                    onClick={unpublish}
                    disabled={busy}
                    className="ml-auto rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                  >
                    取消公開
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </form>
  )
}

function Field({ label, wide, children }) {
  return (
    <label
      className={'block text-sm font-semibold text-slate-700 ' + (wide ? 'sm:col-span-2' : '')}
    >
      {label}
      {children}
    </label>
  )
}
