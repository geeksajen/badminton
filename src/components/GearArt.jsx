import { useId, useState } from 'react'
import { useGearPhoto } from '../hooks/useGear'
import { colorPair } from '../utils/gearColors'

// 自己畫的裝備插圖，只依配色上色，不使用品牌官方照片。
export function RacketArt({ color }) {
  const [main, accent] = colorPair(color)
  const clip = useId()
  const head = 'M50 6C74 6 88 26 88 54C88 84 74 112 50 112C26 112 12 84 12 54C12 26 26 6 50 6Z'
  const lines = Array.from({ length: 13 }, (_, i) => i)
  return (
    <svg viewBox="8 2 84 316" className="h-full w-full" aria-hidden="true">
      <clipPath id={clip}>
        <path d={head} />
      </clipPath>
      <g clipPath={`url(#${clip})`} stroke="#94a3b8" strokeOpacity="0.7" strokeWidth="0.8">
        {lines.map((i) => (
          <path key={`v${i}`} d={`M${14 + i * 6} 0V120`} />
        ))}
        {[...lines, 13, 14, 15, 16, 17].map((i) => (
          <path key={`h${i}`} d={`M0 ${9 + i * 6}H100`} />
        ))}
      </g>
      <path d="M50 110V226" stroke="#64748b" strokeWidth="4.4" />
      <path d="M50 110V226" stroke={accent} strokeWidth="3.2" />
      <path d="M50 150V196" stroke={main} strokeWidth="3.2" />
      <path d="M44 106L50 124L56 106Z" fill={main} />
      {/* 細描邊，白色拍框放在淺色底上才看得清楚 */}
      <path d={head} fill="none" stroke="#64748b" strokeOpacity="0.5" strokeWidth="7.8" />
      <path d={head} fill="none" stroke={main} strokeWidth="6.5" />
      <path d="M17 34C22 18 34 7 50 6" fill="none" stroke={accent} strokeWidth="6.5" />
      <path d="M83 76C77 98 66 111 50 112" fill="none" stroke={accent} strokeWidth="6.5" />
      <path d="M47 214H53L57 232H43Z" fill={main} />
      <rect x="42.5" y="231" width="15" height="84" rx="3" fill="#f8fafc" stroke="#94a3b8" strokeWidth="0.8" />
      <path
        d="M42.5 246L57.5 238M42.5 260L57.5 252M42.5 274L57.5 266M42.5 288L57.5 280M42.5 302L57.5 294"
        stroke="#aab2bf"
        strokeWidth="1.4"
      />
      <rect x="41" y="309" width="18" height="8" rx="2.5" fill={accent} />
    </svg>
  )
}

export function ShoeArt({ color }) {
  const [main, accent] = colorPair(color)
  return (
    <svg viewBox="12 14 178 90" className="h-full w-full" aria-hidden="true">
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
      <path d="M14 82H188C190 92 184 97 174 97H24C16 97 13 91 14 82Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
      <path d="M18 95H180L174 102H26Z" fill="#c98a4b" />
    </svg>
  )
}

// 照片只露出裝備本身：box 是裝備在照片裡的位置（比例），藉此裁掉多餘留白，
// 每件裝備看起來就一樣大。底色先提亮成純白，再用 multiply 融進網頁背景。
function Photo({ photo, onError }) {
  const [x, y, w, h] = photo.box
  return (
    <div className="absolute inset-0 overflow-hidden">
      <img
        src={photo.src}
        alt=""
        loading="lazy"
        onError={onError}
        className="absolute max-w-none"
        style={{
          width: `${100 / w}%`,
          height: `${100 / h}%`,
          left: `${(-x / w) * 100}%`,
          top: `${(-y / h) * 100}%`,
          transform: photo.rot ? `rotate(${photo.rot}deg)` : undefined,
          filter: photo.bg < 255 ? `brightness(${255 / (photo.bg - 4)})` : undefined,
        }}
      />
    </div>
  )
}

const SHOE_STAGE = 1.6
const ART_RATIO = { rackets: 84 / 316, shoes: 178 / 90 }

// 有官網照片就顯示照片；沒有照片或載入失敗時顯示插圖。兩者大小一致。
// className 決定展示區大小；球拍撐滿高度，球鞋撐滿寬度。
export default function GearArt({ kind, id, color, className = '', tilt = false }) {
  const found = useGearPhoto(id, color)
  const [failed, setFailed] = useState('')
  const photo = found && found.src !== failed ? found : null
  const ratio = photo ? (photo.ratio * photo.box[2]) / photo.box[3] : ART_RATIO[kind]
  const size =
    kind === 'rackets'
      ? { height: '100%' }
      : { width: `${Math.min(1, ratio / SHOE_STAGE) * 100}%` }
  return (
    <div
      className={`flex items-center justify-center ${kind === 'shoes' ? 'aspect-[8/5]' : ''} ${className}`}
    >
      <div
        className={`relative shrink-0 ${photo ? 'mix-blend-multiply' : ''} ${tilt ? 'rotate-[25deg]' : ''}`}
        style={{ ...size, aspectRatio: ratio }}
      >
        {photo ? (
          <Photo photo={photo} onError={() => setFailed(photo.src)} />
        ) : kind === 'rackets' ? (
          <RacketArt color={color} />
        ) : (
          <ShoeArt color={color} />
        )}
      </div>
    </div>
  )
}
