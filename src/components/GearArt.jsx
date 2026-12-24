import { useId, useState } from 'react'
import { useGearPhoto } from '../hooks/useGear'
import { colorPair } from '../utils/gearColors'

// 自己畫的裝備插圖，只依配色上色，不使用品牌官方照片。
export function RacketArt({ color, className }) {
  const [main, accent] = colorPair(color)
  const clip = useId()
  const head = 'M50 6C74 6 88 26 88 54C88 84 74 112 50 112C26 112 12 84 12 54C12 26 26 6 50 6Z'
  const lines = Array.from({ length: 13 }, (_, i) => i)
  return (
    <svg viewBox="0 0 100 320" className={className} aria-hidden="true">
      <clipPath id={clip}>
        <path d={head} />
      </clipPath>
      <g clipPath={`url(#${clip})`} stroke="#fff" strokeOpacity="0.6" strokeWidth="0.8">
        {lines.map((i) => (
          <path key={`v${i}`} d={`M${14 + i * 6} 0V120`} />
        ))}
        {[...lines, 13, 14, 15, 16, 17].map((i) => (
          <path key={`h${i}`} d={`M0 ${9 + i * 6}H100`} />
        ))}
      </g>
      <path d="M50 110V226" stroke={accent} strokeWidth="3.6" />
      <path d="M50 150V196" stroke={main} strokeWidth="3.6" />
      <path d="M44 106L50 124L56 106Z" fill={main} />
      {/* 淺色描邊，深色拍框掛在深色牆上才看得清楚 */}
      <path d={head} fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="8.5" />
      <path d={head} fill="none" stroke={main} strokeWidth="6.5" />
      <path d="M17 34C22 18 34 7 50 6" fill="none" stroke={accent} strokeWidth="6.5" />
      <path d="M83 76C77 98 66 111 50 112" fill="none" stroke={accent} strokeWidth="6.5" />
      <path d="M47 214H53L57 232H43Z" fill={main} />
      <rect x="42.5" y="231" width="15" height="84" rx="3" fill="#f1f3f6" />
      <path
        d="M42.5 246L57.5 238M42.5 260L57.5 252M42.5 274L57.5 266M42.5 288L57.5 280M42.5 302L57.5 294"
        stroke="#aab2bf"
        strokeWidth="1.4"
      />
      <rect x="41" y="309" width="18" height="8" rx="2.5" fill={accent} />
    </svg>
  )
}

export function ShoeArt({ color, className }) {
  const [main, accent] = colorPair(color)
  return (
    <svg viewBox="0 0 200 110" className={className} aria-hidden="true">
      <path
        d="M22 22C32 30 50 30 62 16C72 34 92 50 122 56C156 62 184 66 186 84H18C14 62 16 40 22 22Z"
        fill={main}
        stroke="#94a3b8"
        strokeWidth="1.5"
      />
      <path d="M18 84C16 66 17 52 19 38C34 46 40 64 38 84Z" fill={accent} />
      <path d="M66 84C76 70 88 60 104 52L118 56C104 64 94 74 88 84Z" fill={accent} />
      <path
        d="M70 27L82 21M80 37L92 30M92 45L104 38"
        stroke="#f8fafc"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d="M14 82H188C190 92 184 97 174 97H24C16 97 13 91 14 82Z" fill="#f8fafc" />
      <path d="M18 95H180L174 102H26Z" fill="#c98a4b" />
    </svg>
  )
}

// 有官網照片就顯示照片；沒有照片或載入失敗時顯示插圖。
export default function GearArt({ kind, id, ...props }) {
  const photo = useGearPhoto(id, props.color)
  const [failed, setFailed] = useState('')
  if (photo && photo !== failed) {
    return (
      <img
        src={photo}
        alt=""
        loading="lazy"
        onError={() => setFailed(photo)}
        // 官網球鞋照上下留白很多，裁成橫的才看得清楚
        className={`max-w-full rounded-lg bg-white ${
          kind === 'shoes' ? 'aspect-[3/2] object-cover object-[50%_65%]' : 'object-contain'
        } ${props.className}`}
      />
    )
  }
  return kind === 'rackets' ? <RacketArt {...props} /> : <ShoeArt {...props} />
}
