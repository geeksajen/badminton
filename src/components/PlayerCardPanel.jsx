import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePlayerCard } from '../contexts/PlayerCardContext'
import { useCardImage } from '../hooks/useCardImage'
import { TYPES, scoreCard } from '../utils/playstyle'
import { fetchVenues } from '../utils/venues'

// 個人專區最上方的「我的球友卡」：做過就直接顯示卡片，沒做過就邀請去測驗。
export default function PlayerCardPanel() {
  const { card, conflict, loading } = usePlayerCard()
  const [venueName, setVenueName] = useState('')
  const venueId = card?.venueId

  useEffect(() => {
    let alive = true
    setVenueName('')
    if (venueId) {
      fetchVenues()
        .then((d) => alive && setVenueName(d.venues.find((v) => v.id === venueId)?.name || ''))
        .catch((err) => console.error(err)) // 讀不到就不顯示球館
    }
    return () => {
      alive = false
    }
  }, [venueId])

  const { image } = useCardImage(card, venueName)
  if (loading) return null

  const result = scoreCard(card)
  const info = TYPES[result?.type]
  const buttonCls =
    'mt-3 inline-block rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-600'

  if (!info) {
    return (
      <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-bold text-slate-800">我的球友卡</h2>
        <p className="mt-1 text-sm text-slate-600">
          你還沒有球友卡。回答 10 題測出你的打法，就能拿到一張。
        </p>
        <Link to="/quiz" className={buttonCls}>
          開始測驗
        </Link>
      </section>
    )
  }

  return (
    <section className="mb-5 flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:gap-6 sm:p-5">
      <Link
        to="/quiz?step=card"
        aria-label="查看我的球友卡"
        className="aspect-[4/5] w-36 shrink-0 overflow-hidden rounded-xl bg-slate-200 sm:w-48"
      >
        {image && <img src={image.url} alt="" className="block h-full w-full" />}
      </Link>
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-slate-500">我的球友卡</h2>
        <p className="mt-0.5 text-xl font-bold text-slate-800">{info.name}</p>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          {conflict
            ? '這是你剛做好的新卡，請選擇要不要換掉原本那張。'
            : result.sub
              ? `副打法是${TYPES[result.sub].name}。`
              : '測驗改版了，重新測驗可以看到主、副兩種打法。'}
        </p>
        <Link to="/quiz?step=card" className={buttonCls}>
          {conflict ? '選擇要用哪張' : '編輯與分享'}
        </Link>
      </div>
    </section>
  )
}
