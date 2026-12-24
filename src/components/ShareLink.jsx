import { useState } from 'react'

// 手機開系統分享選單，電腦複製連結。
export default function ShareLink({ url, title, children, className }) {
  const [note, setNote] = useState('')

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title, url })
      } else {
        await navigator.clipboard.writeText(url)
        setNote('已複製連結')
      }
    } catch (err) {
      if (err.name === 'AbortError') return // 使用者自己關掉分享選單不算錯
      console.error(err)
      setNote(`請手動複製：${url}`)
    }
  }

  return (
    <>
      <button type="button" onClick={share} className={className}>
        {children}
      </button>
      {note && (
        <span role="status" className="break-all text-sm text-slate-600">
          {note}
        </span>
      )}
    </>
  )
}
