import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { usePlayerCard } from '../contexts/PlayerCardContext'
import { TYPES, scoreQuiz } from '../utils/playstyle'
import {
  NAME_MAX,
  arsenalUrl,
  loadMyPublic,
  publicShareUrl,
  publicUrl,
  publishArsenal,
  unpublishArsenal,
} from '../utils/publicArsenal'
import ShareLink from './ShareLink'

const mainBtn =
  'rounded-xl bg-brand-700 px-4 py-2.5 text-center text-sm font-bold text-white hover:bg-brand-600 disabled:opacity-50'
const subBtn =
  'rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-center text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50'

// 分享我的軍火庫：做成一張圖，或開一個公開頁。
export default function ArsenalShare({ gear, byId }) {
  const [open, setOpen] = useState(false)
  return (
    <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-slate-800">分享我的軍火庫</h2>
          <p className="mt-0.5 text-sm text-slate-600">存成一張圖，或開一個公開頁給球友看。</p>
        </div>
        <button
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className={'shrink-0 ' + (open ? subBtn : mainBtn)}
        >
          {open ? '收起' : '分享'}
        </button>
      </div>
      {open && <SharePanel gear={gear} byId={byId} />}
    </section>
  )
}

function SharePanel({ gear, byId }) {
  const { user } = useAuth()
  const { card } = usePlayerCard()
  const type = scoreQuiz(card?.answers)?.type || ''
  const [name, setName] = useState(() =>
    [...(card?.name || user.displayName || '')].slice(0, NAME_MAX).join(''),
  )
  const [withStyle, setWithStyle] = useState(true)
  const [shown, setShown] = useState(undefined) // undefined 讀取中；null 沒公開；{ name, style } 公開中
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const wanted = { name: name.trim(), style: withStyle ? type : '' }
  const changed =
    shown && (wanted.name !== shown.name || wanted.style !== (shown.style || ''))

  useEffect(() => {
    let alive = true
    loadMyPublic(user.uid)
      .then((current) => {
        if (!alive) return
        setShown(current)
        if (!current) return
        setName(current.name)
        if (current.style === '') setWithStyle(false)
      })
      .catch((err) => {
        console.error(err)
        if (alive) setNote('目前讀不到公開狀態，請重新整理後再試一次。')
      })
    return () => {
      alive = false
    }
  }, [user.uid])

  const run = async (task, next, message) => {
    setBusy(true)
    setNote('')
    try {
      await task()
      setShown(next)
      setNote(message)
    } catch (err) {
      console.error('公開軍火庫失敗（請確認 firestore.rules 已發佈）', err)
      setNote('沒有存成功，請稍後再試一次。')
    } finally {
      setBusy(false)
    }
  }
  const publish = (message) =>
    run(() => publishArsenal(user.uid, wanted, gear), wanted, message)

  return (
    <div className="mt-4 grid gap-6 border-t border-slate-200 pt-4 md:grid-cols-[300px_1fr]">
      <ShareImage
        name={wanted.name}
        style={wanted.style}
        gear={gear}
        byId={byId}
        url={shown ? publicUrl(user.uid) : arsenalUrl()}
        isPublic={Boolean(shown)}
      />
      <div>
        <label className="block text-sm font-semibold text-slate-700">
          顯示的名字
          <input
            type="text"
            value={name}
            maxLength={NAME_MAX}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：小明"
            className="mt-1.5 block w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base font-normal outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
        </label>
        <p className="mt-1.5 text-sm text-slate-600">會印在圖上，也會顯示在公開頁，可以用綽號。</p>

        {type ? (
          <Check
            checked={withStyle}
            onChange={setWithStyle}
            title={`加上我的打法：${TYPES[type].name}`}
            hint="印在圖上，也會顯示在公開頁。"
          />
        ) : (
          <p className="mt-5 text-sm text-slate-600">
            <Link to="/quiz" className="font-semibold text-brand-700 underline underline-offset-4">
              測出你的打法
            </Link>
            ，就能一起放進圖裡。
          </p>
        )}

        <Check
          checked={Boolean(shown)}
          disabled={busy || shown === undefined || (!shown && !wanted.name)}
          onChange={(on) =>
            on
              ? publish('已公開，有連結的人都看得到。')
              : run(
                  () => unpublishArsenal(user.uid),
                  null,
                  '已關閉公開頁。剛看過的人最多 10 分鐘後就看不到。',
                )
          }
          title="開啟公開頁"
          hint="有連結的人不用登入就能看到你的名字、打法、裝備、磅數和用途。之後改裝備會自動更新，隨時可以關閉。"
        />
        {shown === null && !wanted.name && (
          <p className="mt-2 text-sm text-slate-600">先填名字，才能開啟公開頁。</p>
        )}

        {shown && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {changed && wanted.name && (
              <button onClick={() => publish('公開頁已更新。')} disabled={busy} className={mainBtn}>
                更新公開頁
              </button>
            )}
            <ShareLink
              url={publicShareUrl(user.uid)}
              title={`${shown.name}的軍火庫`}
              className={changed ? subBtn : mainBtn}
            >
              分享連結
            </ShareLink>
            <Link to={`/arsenal/u/${user.uid}`} className={subBtn}>
              看公開頁
            </Link>
          </div>
        )}
        {changed && wanted.name && (
          <p className="mt-2 text-sm text-slate-600">名字或打法有改，按「更新公開頁」才會換掉。</p>
        )}
        {note && (
          <p role="status" className="mt-3 text-sm text-slate-700">
            {note}
          </p>
        )}
      </div>
    </div>
  )
}

function Check({ checked, disabled, onChange, title, hint }) {
  return (
    <label className="mt-5 flex items-start gap-3">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-5 w-5 shrink-0 accent-brand-700"
      />
      <span>
        <span className="block font-bold text-slate-800">{title}</span>
        <span className="mt-0.5 block text-sm text-slate-600">{hint}</span>
      </span>
    </label>
  )
}

function ShareImage({ name, style, gear, byId, url, isPublic }) {
  const [image, setImage] = useState(null) // { src, file }
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    // 稍等一下，避免每打一個字都重畫。
    const timer = setTimeout(async () => {
      try {
        const { renderArsenalCard } = await import('../utils/arsenalCard')
        const blob = await renderArsenalCard({ name, style, gear, byId, url, isPublic })
        if (!alive) return
        const file = new File([blob], 'my-badminton-arsenal.png', { type: 'image/png' })
        setImage({ src: URL.createObjectURL(blob), file })
        setError('')
      } catch (err) {
        console.error(err)
        if (alive) setError('圖片沒有做出來，請重新整理後再試一次。')
      }
    }, 200)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [name, style, gear, byId, url, isPublic])

  useEffect(() => {
    if (!image) return undefined
    return () => URL.revokeObjectURL(image.src)
  }, [image])

  const canShare = Boolean(image && navigator.canShare?.({ files: [image.file] }))
  const share = async () => {
    try {
      await navigator.share({ files: [image.file] })
    } catch (err) {
      if (err.name === 'AbortError') return
      console.error(err)
      setError('這個瀏覽器無法直接分享，請改用「存成圖片」。')
    }
  }

  return (
    <div className="mx-auto w-full max-w-[300px]">
      <div className="aspect-[4/5] overflow-hidden rounded-xl bg-[#0d5a45]">
        {image && <img src={image.src} alt="我的軍火庫分享圖預覽" className="h-full w-full" />}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-rose-700">
          {error}
        </p>
      )}
      {image && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {canShare && (
            <button onClick={share} className={mainBtn}>
              分享圖片
            </button>
          )}
          <a
            href={image.src}
            download={image.file.name}
            className={canShare ? subBtn : `${mainBtn} col-span-2`}
          >
            存成圖片
          </a>
        </div>
      )}
    </div>
  )
}
