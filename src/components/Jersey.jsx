import { useEffect, useId } from 'react'
import { KITS, printSize } from '../utils/stars'

const FONT_ID = 'star-font'
const FONT_URL = 'https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@900&display=swap'

// 教練的名字什麼字都有，沒辦法像標題那樣先做好子集。
// 用 Google Fonts 分段下載，只有出現球衣的頁面才載入。
function useJerseyFont() {
  useEffect(() => {
    if (document.getElementById(FONT_ID)) return
    const link = document.createElement('link')
    link.id = FONT_ID
    link.rel = 'stylesheet'
    link.href = FONT_URL
    document.head.append(link)
  }, [])
}

const SHAPE =
  'M150 34C168 50 232 50 250 34L316 58C330 63 340 72 347 84L390 158L332 194L308 160L312 424C240 436 160 436 88 424L92 160L68 194L10 158L53 84C60 72 70 63 84 58Z'

function Pattern({ kind, color }) {
  if (kind === 'sash') {
    return (
      <g fill={color}>
        <path d="M60 330L340 214V262L60 378Z" />
        <path d="M60 394L340 278V288L60 404Z" />
      </g>
    )
  }
  if (kind === 'chevron') {
    return (
      <g fill="none" stroke={color}>
        <path d="M60 250L200 316L340 250" strokeWidth="26" />
        <path d="M60 296L200 362L340 296" strokeWidth="8" />
      </g>
    )
  }
  return (
    <g fill={color}>
      <path d="M92 165H95C100 262 108 352 134 440H70Z" />
      <path d="M308 165H305C300 262 292 352 266 440H330Z" />
    </g>
  )
}

// 球衣背面：名字與所屬城市，和國際賽選手的球衣印法一樣。
export default function Jersey({ name, city, kit, className }) {
  useJerseyFont()
  const id = useId()
  const { body, trim, ink, pattern } = KITS[kit] || KITS.red
  const size = printSize(name || ' ')
  return (
    <svg
      viewBox="0 0 400 440"
      className={className}
      role="img"
      aria-label={`背後印著「${name}」的球衣`}
    >
      <clipPath id={`${id}c`}>
        <path d={SHAPE} />
      </clipPath>
      <linearGradient id={`${id}g`} x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stopColor="#000" stopOpacity="0.28" />
        <stop offset="0.3" stopColor="#fff" stopOpacity="0.1" />
        <stop offset="0.52" stopColor="#000" stopOpacity="0.05" />
        <stop offset="0.72" stopColor="#fff" stopOpacity="0.1" />
        <stop offset="1" stopColor="#000" stopOpacity="0.28" />
      </linearGradient>
      <g clipPath={`url(#${id}c)`}>
        <rect width="400" height="440" fill={body} />
        <Pattern kind={pattern} color={trim} />
        {/* 袖口 */}
        <path d="M10 158L68 194" stroke={trim} strokeWidth="20" />
        <path d="M390 158L332 194" stroke={trim} strokeWidth="20" />
        <rect width="400" height="440" fill={`url(#${id}g)`} />
        {/* 布料的摺痕 */}
        <g fill="none" stroke="#000" strokeOpacity="0.13" strokeWidth="3" strokeLinecap="round">
          <path d="M92 160C96 128 92 100 78 78" />
          <path d="M308 160C304 128 308 100 322 78" />
          <path d="M100 392C124 376 140 350 146 322" />
          <path d="M300 398C284 380 270 360 264 336" />
        </g>
      </g>
      <path d="M150 34C168 50 232 50 250 34" fill="none" stroke={trim} strokeWidth="9" />
      <path d={SHAPE} fill="none" stroke="#000" strokeOpacity="0.18" strokeWidth="1.5" />
      <g fill={ink} textAnchor="middle" fontWeight="900" fontFamily="'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif">
        <text x="200" y={134 + size * 0.36} fontSize={size}>
          {name}
        </text>
        <text x="200" y="200" fontSize="21" letterSpacing="3">
          {city}
        </text>
      </g>
    </svg>
  )
}
