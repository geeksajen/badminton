import { useState } from 'react'
import { useGearPhoto } from '../hooks/useGear'
import { RacketArt, ShoeArt } from './GearDrawing'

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
