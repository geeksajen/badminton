import { useEffect, useId, useState } from 'react'
import { usePhotoUrl } from '../hooks/useStarPhotos'
import { KITS, printSize } from '../utils/stars'

const FONT_ID = 'star-font'
const FONT_URL = 'https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@900&display=swap'

// 教練的名字什麼字都有，沒辦法像標題那樣先做好子集。
// 用 Google Fonts 分段下載，只有出現海報的頁面才載入。
function usePosterFont() {
  useEffect(() => {
    if (document.getElementById(FONT_ID)) return
    const link = document.createElement('link')
    link.id = FONT_ID
    link.rel = 'stylesheet'
    link.href = FONT_URL
    document.head.append(link)
  }, [])
}

// ── 虛擬頭像 ──
// 髮型、膚色、姿勢只由編號決定，和本人的長相、姓名、性別無關。
const SKINS = [
  ['#f3c9a5', '#d99f78'],
  ['#e8b48a', '#c78a60'],
  ['#d49b6e', '#ad7449'],
  ['#f7d7bb', '#e0ab87'],
]
const HAIRS = ['#1f1b1d', '#2d211d', '#3a2a22', '#171c28']
const HEAD =
  'M142 222C142 174 168 158 200 158C232 158 258 174 258 222C258 270 232 310 200 310C168 310 142 270 142 222Z'
const BODY = 'M34 520C36 392 84 346 164 326L236 326C316 346 364 392 366 520Z'
const NECK = 'M170 282H230V332C222 354 178 354 170 332Z'

const HAIR_STYLES = [
  // 側分短髮
  { front: 'M136 232C122 164 158 128 208 130C258 132 280 172 265 232C261 214 257 204 250 194C222 200 188 192 172 176C166 196 148 206 144 232Z' },
  // 抓高的短髮
  { front: 'M138 222L128 178L148 180L148 142L174 154L190 118L208 146L236 122L238 154L266 148L256 180L273 184L262 222C257 204 250 196 238 192C214 186 184 186 162 193C150 198 143 206 138 222Z', band: true },
  // 捲髮
  { front: 'M138 226C118 214 118 186 134 178C128 154 150 138 166 142C174 122 204 118 214 134C232 122 256 134 256 154C276 158 284 184 270 196C278 210 272 222 262 226C258 206 250 198 238 196C214 204 186 204 162 196C150 200 142 208 138 226Z', band: true },
  // 齊瀏海
  { front: 'M134 246C116 160 156 126 200 126C244 126 284 160 266 246C260 240 258 226 256 206C222 214 178 214 144 206C142 226 140 240 134 246Z' },
  // 紮起來的頭髮
  { front: 'M138 220C132 164 164 140 200 140C236 140 268 164 262 220C252 190 230 176 200 176C170 176 148 190 138 220Z', back: 'M178 146C166 120 176 98 202 98C228 98 236 122 222 146Z', band: true },
  // 中分及頸
  { front: 'M136 246C122 160 160 128 200 128C240 128 278 160 264 246C262 214 240 188 204 164C166 188 140 212 136 246Z', back: 'M130 214C126 150 160 126 200 126C240 126 274 150 270 214C274 262 272 296 258 322H142C128 296 126 262 130 214Z' },
]

// 同一個編號每次都得到同一張臉；相鄰編號差很多。
function hash(id) {
  let h = 2166136261
  for (const c of id) h = Math.imul(h ^ c.codePointAt(0), 16777619)
  h ^= h >>> 15
  h = Math.imul(h, 2246822507)
  return (h ^ (h >>> 13)) >>> 0
}

function Player({ id, shirt, trim, clip }) {
  const h = hash(id)
  const hair = HAIR_STYLES[h % HAIR_STYLES.length]
  const [skin, shade] = SKINS[(h >>> 4) % SKINS.length]
  const hairColor = HAIRS[(h >>> 7) % HAIRS.length]
  const band = hair.band && ((h >>> 10) & 1) === 1
  const flip = ((h >>> 12) & 1) === 1
  const grin = ((h >>> 14) & 1) === 1
  const outline = [BODY, NECK, HEAD, hair.front, hair.back].filter(Boolean)

  return (
    <g transform={flip ? 'translate(400 0) scale(-1 1)' : undefined}>
      {/* 扛在肩上的球拍 */}
      <g transform="translate(318 128) rotate(28)">
        <path d="M0 62V330" stroke="#fff" strokeWidth="15" strokeLinecap="round" />
        <ellipse rx="54" ry="68" fill="none" stroke="#fff" strokeWidth="19" />
        <g stroke="#fff" strokeOpacity="0.75" strokeWidth="1.6">
          {[-36, -24, -12, 0, 12, 24, 36].map((x) => (
            <path key={x} d={`M${x} ${-68 * Math.sqrt(1 - (x / 54) ** 2)}V${68 * Math.sqrt(1 - (x / 54) ** 2)}`} />
          ))}
          {[-48, -36, -24, -12, 0, 12, 24, 36, 48].map((y) => (
            <path key={y} d={`M${-54 * Math.sqrt(1 - (y / 68) ** 2)} ${y}H${54 * Math.sqrt(1 - (y / 68) ** 2)}`} />
          ))}
        </g>
        <ellipse rx="54" ry="68" fill="none" stroke="#20242c" strokeWidth="8" />
        <path d="M0 68V330" stroke="#20242c" strokeWidth="5" />
      </g>

      {/* 貼紙般的白邊 */}
      <g fill="#fff" stroke="#fff" strokeWidth="14" strokeLinejoin="round">
        {outline.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>

      {hair.back && <path d={hair.back} fill={hairColor} />}
      <path d={BODY} fill={shirt} />
      <path d="M34 520C36 392 84 346 164 326L150 520Z" fill="#000" opacity="0.12" />
      <path d="M98 362C108 410 108 470 104 520M302 362C292 410 292 470 296 520" fill="none" stroke={trim} strokeWidth="7" />
      <path d={NECK} fill={shade} />
      <path d="M162 325C172 368 228 368 238 325" fill="none" stroke={trim} strokeWidth="11" />
      <ellipse cx="141" cy="234" rx="11" ry="17" fill={shade} />
      <ellipse cx="259" cy="234" rx="11" ry="17" fill={skin} />
      <clipPath id={clip}>
        <path d={HEAD} />
      </clipPath>
      <path d={HEAD} fill={skin} />
      {/* 側光：半邊臉落在陰影裡 */}
      <path d="M130 150H186C168 196 170 250 192 320H130Z" fill={shade} opacity="0.75" clipPath={`url(#${clip})`} />
      <g fill="none" stroke={hairColor} strokeWidth="7" strokeLinecap="round">
        <path d="M160 219L186 222" />
        <path d="M240 219L214 222" />
      </g>
      <g fill="#1b1d22">
        <ellipse cx="175" cy="238" rx="6" ry="7.5" />
        <ellipse cx="225" cy="238" rx="6" ry="7.5" />
      </g>
      <g fill="#fff">
        <circle cx="177.5" cy="235" r="2.2" />
        <circle cx="227.5" cy="235" r="2.2" />
      </g>
      <path d="M201 244L206 260L198 262" fill="none" stroke={shade} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      {grin ? (
        <path d="M181 277C192 283 210 283 221 275C218 293 186 295 181 277Z" fill="#fff" stroke="#7a3b2c" strokeWidth="3" strokeLinejoin="round" />
      ) : (
        <path d="M184 281C196 287 210 285 220 276" fill="none" stroke="#7a3b2c" strokeWidth="5" strokeLinecap="round" />
      )}
      <path d={hair.front} fill={hairColor} />
      {band && <path d="M137 212C160 198 240 198 263 212L261 190C240 176 160 176 139 190Z" fill={shirt} stroke="#fff" strokeWidth="2" />}
    </g>
  )
}

// 球星海報：有頭像連結就放照片，沒有或連結失效就放虛擬頭像。
export default function StarPoster({ id, name, city, kit, className = '' }) {
  usePosterFont()
  const uid = useId()
  const url = usePhotoUrl(id)
  const [failed, setFailed] = useState('')
  const photo = url && url !== failed ? url : ''
  const { body, trim, ink } = KITS[kit] || KITS.red
  const size = printSize(name || ' ', 352, 82)

  return (
    <div className={`relative aspect-[4/5] overflow-hidden rounded-xl ${className}`} style={{ background: body }}>
      <svg viewBox="0 0 400 500" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <rect width="400" height="500" fill={body} />
        <g fill={trim}>
          <path d="M-20 330L420 90V190L-20 430Z" />
          <path d="M-20 452L420 212V228L-20 468Z" />
        </g>
        {!photo && <Player id={id} shirt={body} trim={trim} clip={`${uid}h`} />}
      </svg>
      {photo && (
        <img
          src={photo}
          alt={`${name}的照片`}
          loading="lazy"
          onError={() => setFailed(photo)}
          className="absolute inset-0 h-full w-full object-cover object-top"
        />
      )}
      <svg viewBox="0 0 400 500" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <path d="M-5 402L405 372V505H-5Z" fill={body} />
        <path d="M0 402L400 372" stroke={trim} strokeWidth="7" />
        <g fill={ink} fontWeight="900" fontFamily="'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif">
          <text x="22" y={478 - (82 - size) * 0.3} fontSize={size}>
            {name}
          </text>
          <text x="22" y="34" fontSize="19" letterSpacing="3">
            {city}
          </text>
        </g>
      </svg>
    </div>
  )
}
