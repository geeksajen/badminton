import { useEffect, useState } from 'react'
import { scoreQuiz } from '../utils/playstyle'

// 分享用網址。openExternalBrowser 讓 LINE 改用手機瀏覽器開啟，才能存圖。
export function shareUrl(type) {
  const url = new URL('quiz.html', window.location.href.split('#')[0])
  url.search = ''
  if (type) url.searchParams.set('pal', type)
  url.searchParams.set('openExternalBrowser', '1')
  return url.href
}

// 把球友卡資料畫成圖片；資料一改就重畫。card 還沒完成時不畫。
export function useCardImage(card, venueName) {
  const [image, setImage] = useState(null) // { url, file }
  const [error, setError] = useState(false)
  const data = JSON.stringify(card)

  useEffect(() => {
    const current = JSON.parse(data)
    const result = scoreQuiz(current?.answers)
    if (!result) {
      setImage(null)
      return undefined
    }
    let alive = true
    // 稍等一下，避免每打一個字都重畫。
    const timer = setTimeout(async () => {
      try {
        const { renderCard } = await import('../utils/playerCard')
        const blob = await renderCard({
          ...result,
          name: current.name.trim(),
          level: current.level,
          hand: current.hand,
          venue: venueName,
          url: shareUrl(),
        })
        if (!alive) return
        const file = new File([blob], `badminton-card-${result.type}.png`, { type: 'image/png' })
        setImage({ url: URL.createObjectURL(blob), file })
        setError(false)
      } catch (err) {
        console.error(err)
        if (alive) setError(true)
      }
    }, 150)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [data, venueName])

  useEffect(() => {
    if (!image) return undefined
    return () => URL.revokeObjectURL(image.url)
  }, [image])

  return { image, error }
}
