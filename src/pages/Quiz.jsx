import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import CourseSchedule from '../components/CourseSchedule'
import { useAuth } from '../contexts/AuthContext'
import { usePlayerCard } from '../contexts/PlayerCardContext'
import { NAME_MAX } from '../utils/cardData'
import { fetchCourses } from '../utils/courses'
import { shareUrl, useCardImage } from '../hooks/useCardImage'
import { THEMES, drawScene, loadCardFont } from '../utils/playerCard'
import {
  LEVELS,
  QUESTIONS,
  TYPES,
  TYPE_KEYS,
  adviceFor,
  questionAt,
  recommendCourses,
  scoreCard,
} from '../utils/playstyle'
import { taipeiNow } from '../utils/schedule'
import { fetchVenues, matchVenue } from '../utils/venues'

export default function Quiz() {
  // 目前步驟放在網址（?step=1…10、card），手機的返回鍵才會回到上一題。
  const [params, setParams] = useSearchParams()
  const { card, draft, loading, restart, answer } = usePlayerCard()
  const step = params.get('step')
  const palKey = params.get('pal')
  const pal = Object.hasOwn(TYPES, palKey ?? '') ? palKey : null
  const result = useMemo(() => scoreCard(card), [card])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [step])

  const go = (next) => {
    const p = new URLSearchParams(pal ? { pal } : {})
    if (next) p.set('step', String(next))
    setParams(p)
  }

  const start = () => {
    restart()
    go(1)
  }

  if (step === 'card' && result) {
    return <Result result={result} card={card} pal={pal} onRestart={start} />
  }
  // 還不知道是誰、或帳號裡的卡片還在讀取。
  if (step && loading) {
    return <div className="py-20 text-center text-slate-500">載入中…</div>
  }

  const wanted = Number(step)
  // 卡片存進帳號後作答就清空了；這時按返回鍵回到題目，改顯示測驗首頁。
  const answered = draft.answers.length
  const finished = Boolean(card) && answered === 0 && wanted > 1
  // 直接打開後面題目的網址時，從第一個還沒答的題目開始。
  if (step && !finished && (wanted >= 1 || step === 'card')) {
    const firstOpen = answered + 1
    const n = Math.min(Math.floor(wanted) || firstOpen, firstOpen, QUESTIONS.length)
    return (
      <Question
        key={n}
        n={n}
        question={questionAt(n - 1, draft.answers)}
        picked={draft.answers[n - 1]}
        onBack={() => go(n > 1 ? n - 1 : null)}
        onPick={(i) => {
          answer(n - 1, i)
          go(n < QUESTIONS.length ? n + 1 : 'card')
        }}
      />
    )
  }

  return <Intro pal={pal} result={result} onStart={start} onResume={() => go('card')} />
}

function Intro({ pal, result, onStart, onResume }) {
  const type = pal || 'power'
  const theme = THEMES[type]
  const canvasRef = useRef(null)

  useEffect(() => {
    let alive = true
    loadCardFont().then(() => {
      const canvas = canvasRef.current
      if (!alive || !canvas) return
      const ctx = canvas.getContext('2d')
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      drawScene(ctx, type, { cx: 500, cy: 400, scale: 1150 })
    })
    return () => {
      alive = false
    }
  }, [type])

  return (
    <div
      className="overflow-hidden rounded-3xl text-white sm:grid sm:grid-cols-2 sm:items-center"
      style={{ background: theme.edge }}
    >
      <canvas
        ref={canvasRef}
        width={1000}
        height={800}
        aria-hidden="true"
        className="block w-full sm:order-2"
      />
      <div className="px-6 pb-8 pt-2 sm:py-10 sm:pl-10">
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">羽球打法測驗</h1>
        {pal ? (
          <p className="mt-4 text-base leading-relaxed">
            你的球友測出「{TYPES[pal].name}」，最佳搭檔是「
            {TYPES[TYPES[pal].partner].name}」。看看是不是你？
          </p>
        ) : (
          <p className="mt-4 text-base leading-relaxed">
            你是後場重砲，還是網前刺客？回答 10 題，測出你的主、副打法，看對手會怎麼破你。
          </p>
        )}
        <button
          onClick={onStart}
          className="mt-6 w-full rounded-xl bg-white px-6 py-3.5 text-base font-bold text-slate-900 transition hover:bg-slate-100 sm:w-auto"
        >
          開始測驗
        </button>
        {result && (
          <button
            onClick={onResume}
            className="mt-3 block w-full rounded-xl px-2 py-2 text-center text-sm font-semibold text-white underline underline-offset-4 sm:w-auto"
          >
            看我的球友卡
          </button>
        )}
        <p className="mt-4 text-sm text-white/80">免登入，大約 90 秒。</p>
      </div>
    </div>
  )
}

function Question({ n, question, picked, onPick, onBack }) {
  const { title, hint, options } = question
  const headingRef = useRef(null)

  // 換題後把焦點移到題目，螢幕報讀和鍵盤操作才接得上。
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
  }, [])

  return (
    <div className="mx-auto max-w-xl">
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="-ml-2 rounded-lg px-2 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
        >
          {n > 1 ? '上一題' : '返回'}
        </button>
        <span className="text-sm font-semibold tabular-nums text-slate-500">
          {n} / {QUESTIONS.length}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
        <div
          className="h-full rounded-full bg-brand-600"
          style={{ width: `${(n / QUESTIONS.length) * 100}%` }}
        />
      </div>
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="mt-8 text-2xl font-bold leading-snug text-slate-800 outline-none sm:text-3xl"
      >
        {title}
      </h1>
      {hint && <p className="mt-2 text-sm leading-relaxed text-slate-600">{hint}</p>}
      <div className="mt-6 space-y-3">
        {options.map((option, i) => (
          <button
            key={option.text}
            onClick={() => onPick(i)}
            aria-pressed={picked === i}
            className={
              'block w-full rounded-2xl border-2 bg-white px-5 py-4 text-left text-base font-semibold text-slate-800 transition hover:border-brand-600 active:bg-brand-50 ' +
              (picked === i ? 'border-brand-600 bg-brand-50' : 'border-slate-200')
            }
          >
            {option.text}
          </button>
        ))}
      </div>
    </div>
  )
}

function Result({ result, card, pal, onRestart }) {
  const { editCard } = usePlayerCard()
  const { type } = result
  const info = TYPES[type]
  const { name, level, hand, venueId } = card
  const isLegacy = !result.sub
  const [venues, setVenues] = useState([])
  const [courses, setCourses] = useState(null) // null = 還在載入
  const [courseError, setCourseError] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let alive = true
    fetchVenues()
      .then((d) => alive && setVenues(d.venues))
      .catch((err) => console.error(err)) // 沒有球館清單就不顯示該欄位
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

  const venueName = venues.find((v) => v.id === venueId)?.name || ''

  const { image, error: imageError } = useCardImage(card, venueName)

  const canShare = Boolean(image && navigator.canShare?.({ files: [image.file] }))

  const share = async () => {
    try {
      await navigator.share({ files: [image.file] })
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error(err)
        setNotice('這個瀏覽器無法直接分享，請改用「存成圖片」。')
      }
    }
  }

  const copyLink = async () => {
    const url = shareUrl(type)
    try {
      await navigator.clipboard.writeText(url)
      setNotice('已複製連結，貼給球友看看你們搭不搭。')
    } catch {
      setNotice(`請手動複製這個連結：${url}`)
    }
  }

  const picks = useMemo(
    () =>
      recommendCourses(courses || [], {
        type,
        level,
        venueId,
        venueIdOf: (c) => matchVenue(c.location, venues)?.id,
        now: taipeiNow(),
      }),
    [courses, type, level, venueId, venues],
  )

  const secondaryBtn =
    'rounded-xl border border-slate-300 bg-white px-4 py-3 text-center text-sm font-semibold text-slate-700 transition hover:bg-slate-50'
  const primaryBtn =
    'rounded-xl bg-brand-700 px-4 py-3 text-center text-base font-bold text-white transition hover:bg-brand-600'
  const download = image && { href: image.url, download: image.file.name }

  return (
    <div>
      <div className="grid gap-6 md:grid-cols-[minmax(0,420px)_minmax(0,1fr)] md:gap-10">
        <div>
          <h1 className="sr-only">你的打法是{info.name}
            {!isLegacy && `，副打法是${TYPES[result.sub].name}`}
          </h1>
          <div
            className="aspect-[4/5] w-full overflow-hidden rounded-2xl"
            style={{ background: THEMES[type].edge }}
          >
            {image && (
              <img
                src={image.url}
                alt={`球友卡：${info.name}${isLegacy ? '' : `，副打法${TYPES[result.sub].name}`}`}
                className="block h-full w-full"
              />
            )}
          </div>
          {imageError && (
            <p className="mt-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
              圖片產生失敗，請重新整理頁面再試一次。
            </p>
          )}
          {image && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              {canShare ? (
                <>
                  <button onClick={share} className={`${primaryBtn} col-span-2`}>
                    分享球友卡
                  </button>
                  <a {...download} className={secondaryBtn}>
                    存成圖片
                  </a>
                </>
              ) : (
                <a {...download} className={`${primaryBtn} col-span-2`}>
                  存成圖片
                </a>
              )}
              <button
                onClick={copyLink}
                className={secondaryBtn + (canShare ? '' : ' col-span-2')}
              >
                複製測驗連結
              </button>
            </div>
          )}
          <p role="status" className="mt-2 break-all text-sm text-slate-600">
            {notice}
          </p>
          <SaveStatus pal={pal} />
        </div>

        <div>
          {pal && (
            <p className="mb-5 rounded-xl bg-brand-50 px-4 py-3 text-sm font-semibold leading-relaxed text-brand-700">
              {result.partner === pal
                ? `你就是球友在找的最佳搭檔！「${TYPES[pal].name}」配「${info.name}」，可以約一場雙打了。`
                : `你的球友是「${TYPES[pal].name}」，你是「${info.name}」。約一場雙打，看看合不合拍。`}
            </p>
          )}
          {isLegacy ? (
            <LegacyReport info={info} onRestart={onRestart} />
          ) : (
            <Report result={result} level={level} />
          )}

          <h2 className="mt-8 text-lg font-bold text-slate-800">把卡片變成你的</h2>
          <p className="mt-1 text-sm text-slate-500">
            都可以不填，改了會馬上更新卡片。
          </p>
          <label className="mt-4 block text-sm font-semibold text-slate-700">
            暱稱
            <input
              value={name}
              maxLength={NAME_MAX}
              autoComplete="nickname"
              onChange={(e) => editCard({ name: e.target.value })}
              className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base font-normal outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
          </label>
          <Choices
            label={isLegacy ? '程度' : '自評程度（由你的答案推算，可以改）'}
            options={LEVELS}
            value={level}
            onChange={(v) => editCard({ level: v })}
          />
          <Choices
            label="慣用手"
            options={['右手', '左手']}
            value={hand}
            onChange={(v) => editCard({ hand: v })}
          />
          {venues.length > 0 && (
            <label className="mt-4 block text-sm font-semibold text-slate-700">
              常去球館
              <select
                value={venueId}
                onChange={(e) => editCard({ venueId: e.target.value })}
                className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base font-normal outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              >
                <option value="">不顯示</option>
                {[...new Set(venues.map((v) => v.city))].map((city) => (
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
            </label>
          )}
          <button
            onClick={onRestart}
            className="mt-5 text-sm font-semibold text-slate-600 underline underline-offset-4 hover:text-slate-800"
          >
            重新測驗
          </button>
        </div>
      </div>

      <section className="mt-10">
        <h2 className="text-lg font-bold text-slate-800">
          {picks.some((p) => p.reasons.length > 0) ? '推薦給你的課程' : '現在可以報名的課程'}
        </h2>
        {!level && picks.length > 0 && (
          <p className="mt-1 text-sm text-slate-500">選了程度，推薦會更準。</p>
        )}
        {courseError ? (
          <p className="mt-3 text-sm text-slate-600">目前讀不到課程，請稍後再試。</p>
        ) : courses === null ? (
          <p className="mt-3 text-sm text-slate-500">載入課程中…</p>
        ) : picks.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">
            目前沒有適合{level || '你'}的課程可以報名，可以先
            <Link to="/map" className="mx-1 font-semibold text-brand-700 underline">
              看看附近的球館
            </Link>
            。
          </p>
        ) : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {picks.map(({ course, reasons }) => (
              <li
                key={course.id}
                className="flex items-end justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div className="min-w-0 text-sm text-slate-600">
                  {reasons.length > 0 && (
                    <p className="font-semibold text-brand-700">{reasons.join('、')}</p>
                  )}
                  <p className="text-base font-bold text-slate-800">{course.title}</p>
                  <p>{[course.coach, course.location].filter(Boolean).join(' · ')}</p>
                  <CourseSchedule course={course} />
                  <p>NT$ {Number(course.price ?? 0).toLocaleString()}</p>
                </div>
                <Link
                  to={`/courses?q=${encodeURIComponent(course.title || '')}`}
                  className="shrink-0 rounded-lg bg-brand-700 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-600"
                >
                  前往報名
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

// 改版前做的卡：照舊顯示，並邀請重測。
function LegacyReport({ info, onRestart }) {
  return (
    <>
      <div className="mb-5 rounded-xl border border-slate-300 bg-white p-4">
        <p className="text-sm leading-relaxed text-slate-800">
          這是改版前測的卡。新的測驗會測出主、副兩種打法，還會告訴你對手怎麼破你、這週可以練什麼。
        </p>
        <button
          onClick={onRestart}
          className="mt-3 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-600"
        >
          用新版重測
        </button>
      </div>
      <h2 className="text-lg font-bold text-slate-800">你的打法</h2>
      <p className="mt-2 leading-relaxed text-slate-700">{info.desc}</p>
    </>
  )
}

function Report({ result, level }) {
  const info = TYPES[result.type]
  const sub = TYPES[result.sub]
  const { beginner, pattern, weakness, drill } = adviceFor(result, level)
  const h2 = 'mt-7 text-lg font-bold text-slate-800'
  const body = 'mt-2 leading-relaxed text-slate-700'

  return (
    <>
      <h2 className="text-xl font-bold text-slate-800">
        {beginner && '潛力股：'}
        {info.name} × {sub.name}
      </h2>
      {!beginner && <p className="mt-2 text-lg font-semibold text-slate-800">{info.roast}</p>}
      <p className={body}>{info.desc}</p>

      {weakness && (
        <>
          <h2 className={h2}>對手會怎麼破你</h2>
          <p className={body}>{weakness}</p>
          <p className={body}>
            要小心的類型是<strong>{TYPES[result.rival].name}</strong>
            。這是打法上的相剋，實際輸贏還是看程度。
          </p>
        </>
      )}

      <h2 className={h2}>{beginner ? '新手三拍' : '你的得分套路'}</h2>
      <ol className="mt-2 list-decimal space-y-1 pl-5 leading-relaxed text-slate-700">
        {pattern.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>

      <h2 className={h2}>這週練一件事：{drill.name}</h2>
      <p className={body}>{drill.todo}</p>
      <p className={body}>
        <strong>達標：</strong>
        {drill.goal}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-slate-500">
        組數是參考值，先熱身再練。肩、膝、腰或跟腱會痛就停下來。
      </p>

      {!result.singles && (
        <>
          <h2 className={h2}>最佳搭檔：{TYPES[result.partner].name}</h2>
          <p className={body}>
            {info.match}
            {result.partner === result.rival && '他當隊友是救星，站到對面就是惡夢。'}
          </p>
        </>
      )}

      <h2 className={h2}>打法傾向</h2>
      <p className="mt-1 text-sm text-slate-500">跟你自己的主打法相比，不是能力高低。</p>
      <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2">
        {TYPE_KEYS.map((key) => (
          <div key={key} className="flex items-center justify-between gap-3">
            <dt className="text-sm font-semibold text-slate-700">{TYPES[key].trait}</dt>
            <dd className="flex gap-1">
              <span className="sr-only">5 格中的 {result.bars[key]} 格</span>
              {[1, 2, 3, 4, 5].map((n) => (
                <span
                  key={n}
                  aria-hidden="true"
                  className={
                    'h-3 w-4 rounded-sm ' +
                    (n <= result.bars[key] ? 'bg-brand-600' : 'bg-slate-200')
                  }
                />
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </>
  )
}

// 卡片存在哪裡：未登入提供登入，登入後說明已存進帳號；帳號已有另一張時讓使用者選。
function SaveStatus({ pal }) {
  const { user } = useAuth()
  const { accountCard, conflict, status, loading, saveDraft, discardDraft } = usePlayerCard()
  const search = `?${new URLSearchParams({ ...(pal && { pal }), step: 'card' })}`

  if (loading) return null

  if (!user) {
    return (
      <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-sm leading-relaxed text-slate-700">
          這張卡目前只在這台裝置。登入後會自動存進你的帳號，換手機也看得到。
        </p>
        <Link
          to="/login"
          state={{ from: { pathname: '/quiz', search } }}
          className="mt-3 block rounded-xl border border-brand-700 px-4 py-2.5 text-center text-sm font-bold text-brand-700 transition hover:bg-brand-50"
        >
          登入並存進帳號
        </Link>
      </div>
    )
  }

  if (conflict) {
    const oldName = TYPES[scoreCard(accountCard)?.type]?.name
    const btn = 'rounded-xl px-3 py-2.5 text-sm font-bold transition disabled:opacity-60 '
    return (
      <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-4">
        <p className="text-sm leading-relaxed text-slate-800">
          你的帳號裡已經有一張{oldName && `「${oldName}」`}球友卡。要換成現在這張嗎？
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            onClick={() => saveDraft({ replace: true })}
            disabled={status === 'saving'}
            className={`${btn} bg-brand-700 text-white hover:bg-brand-600`}
          >
            換成這張
          </button>
          <button
            onClick={discardDraft}
            disabled={status === 'saving'}
            className={`${btn} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}
          >
            保留原本的
          </button>
        </div>
        {status === 'error' && (
          <p className="mt-2 text-sm text-rose-700">沒有存成功，請稍後再試。</p>
        )}
      </div>
    )
  }

  if (status === 'error') {
    return (
      <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-800">
        {accountCard ? '剛剛的修改沒有存進帳號。' : '還沒存進帳號，卡片先留在這台裝置。'}
        {!accountCard && (
          <button onClick={() => saveDraft()} className="ml-1 font-bold underline">
            再試一次
          </button>
        )}
      </p>
    )
  }
  return (
    <p className="mt-3 text-sm font-semibold text-brand-700">
      {accountCard ? (
        <>
          已存進你的帳號，之後到
          <Link to="/dashboard" className="mx-1 underline underline-offset-4">
            個人專區
          </Link>
          就看得到。
        </>
      ) : (
        '正在存進你的帳號…'
      )}
    </p>
  )
}

// 單選按鈕列；再點一次已選的選項可以取消。
function Choices({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label} className="mt-4">
      <span className="text-sm font-semibold text-slate-700">{label}</span>
      <div className="mt-1.5 flex gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={value === o}
            onClick={() => onChange(value === o ? '' : o)}
            className={
              'flex-1 rounded-xl border px-2 py-2.5 text-sm font-semibold transition ' +
              (value === o
                ? 'border-brand-700 bg-brand-700 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:border-brand-600')
            }
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  )
}
