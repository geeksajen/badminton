// 軍火庫：裝備資料庫（public/gear.json）與使用者的裝備清單（users/{uid}.gear）。
// 使用者只能從資料庫挑選，不開放自己輸入，資料格式才會統一。
export const BRANDS = {
  yonex: 'YONEX',
  victor: 'VICTOR',
  lining: 'LI-NING',
  mizuno: 'MIZUNO',
  asics: 'ASICS',
}

export const BALANCES = { heavy: '頭重', even: '平均', light: '頭輕' }

// 由硬到軟。各品牌的分級方式不同，跨品牌只能當參考。
export const FLEXES = {
  xs: '特硬',
  s: '硬',
  ms: '偏硬',
  m: '中等',
  mf: '偏軟',
  f: '軟',
}

export const SHOE_FITS = { standard: '標準楦', wide: '寬楦', slim: '窄楦' }

export const ROLES = [
  '殺球專用',
  '雙打用',
  '單打用',
  '練習用',
  '借球友用',
  '貴到捨不得用',
  '退役老將',
]

export const LBS_MIN = 16
export const LBS_MAX = 35
// 數量上限必須和 firestore.rules 的 validGear() 一致。
export const MAX_RACKETS = 12
export const MAX_SHOES = 8
export const EMPTY_GEAR = { rackets: [], shoes: [], main: '' }

const LIMITS = { rackets: MAX_RACKETS, shoes: MAX_SHOES }

let catalogPromise = null

// 靜態檔，不消耗 Firestore 讀取額度。
export function fetchCatalog() {
  if (!catalogPromise) {
    catalogPromise = fetch(`${import.meta.env.BASE_URL}gear.json?v=${__BUILD_ID__}`)
      .then((res) => {
        if (!res.ok) throw new Error(`gear.json ${res.status}`)
        return res.json()
      })
      .catch((err) => {
        catalogPromise = null // 失敗不要記住，下次可以重試
        throw err
      })
  }
  return catalogPromise
}

let photosPromise = null

// 官網商品照：{ 裝備 id: { '': 預設圖, 配色名稱: 該配色的圖 } }
// 每張圖是 { src, box, ratio, bg }，box 是裝備在照片裡的位置 [左, 上, 寬, 高]（比例）。
// 斜著拍的照片另有 rot：以照片中心轉幾度才會直立，這時 box 是轉正之後的位置，可能超出 0–1。
export function fetchPhotos() {
  if (!photosPromise) {
    photosPromise = fetch(`${import.meta.env.BASE_URL}gear-photos.json?v=${__BUILD_ID__}`)
      .then((res) => {
        if (!res.ok) throw new Error(`gear-photos.json ${res.status}`)
        return res.json()
      })
      .catch((err) => {
        photosPromise = null
        throw err
      })
  }
  return photosPromise
}

const text = (value) => (typeof value === 'string' ? value.slice(0, 64) : '')

function uniqueById(list, max) {
  if (!Array.isArray(list)) return []
  const seen = new Set()
  return list
    .filter((x) => typeof x?.id === 'string' && x.id && !seen.has(x.id) && seen.add(x.id))
    .slice(0, max)
}

// 只留下認得的欄位；沒有資料就回傳空的軍火庫。
export function normalizeGear(data) {
  const rackets = uniqueById(data?.rackets, MAX_RACKETS).map((r) => ({
    id: text(r.id),
    color: text(r.color),
    weight: text(r.weight),
    lbs: Number.isInteger(r.lbs) && r.lbs >= LBS_MIN && r.lbs <= LBS_MAX ? r.lbs : 0,
    role: ROLES.includes(r.role) ? r.role : '',
  }))
  const shoes = uniqueById(data?.shoes, MAX_SHOES).map((s) => ({
    id: text(s.id),
    color: text(s.color),
  }))
  const main = rackets.some((r) => r.id === data?.main) ? data.main : rackets[0]?.id || ''
  return { rackets, shoes, main }
}

// kind 是 'rackets' 或 'shoes'。只有一種重量時直接帶入。
export function addGear(gear, kind, item, color = item.colors?.[0]) {
  if (gear[kind].length >= LIMITS[kind]) return gear
  const entry = { id: item.id, color: color || '' }
  if (kind === 'rackets') entry.weight = item.weights?.length === 1 ? item.weights[0] : ''
  return normalizeGear({ ...gear, [kind]: [...gear[kind], entry] })
}

export function removeGear(gear, kind, id) {
  return normalizeGear({ ...gear, [kind]: gear[kind].filter((x) => x.id !== id) })
}

export function updateGear(gear, kind, id, patch) {
  return normalizeGear({
    ...gear,
    [kind]: gear[kind].map((x) => (x.id === id ? { ...x, ...patch } : x)),
  })
}

export function isFull(gear, kind) {
  return gear[kind].length >= LIMITS[kind]
}

// 「ax100zz」「AX 100」「100zz」「天斧100」都找得到 ASTROX 100ZZ。
const squash = (s) => s.toLowerCase().replace(/[\s\-_.]+/g, '')

export function filterCatalog(items, { query = '', brand = '', balance = '', flex = '' } = {}) {
  const words = query.trim().split(/\s+/).filter(Boolean).map(squash)
  return items.filter((item) => {
    if (brand && item.brand !== brand) return false
    if (balance && item.balance !== balance) return false
    if (flex && item.flex !== flex) return false
    const haystack = squash(
      [BRANDS[item.brand], item.name, item.code, ...(item.aliases || [])].filter(Boolean).join('|'),
    )
    return words.every((w) => haystack.includes(w))
  })
}

// 一行規格摘要；資料庫裡查不到的欄位就不顯示。
export function specLine(item, kind) {
  const parts =
    kind === 'rackets'
      ? [
          item.weights?.join('/'),
          BALANCES[item.balance],
          FLEXES[item.flex] && `中桿${FLEXES[item.flex]}`,
        ]
      : [item.fits?.map((f) => SHOE_FITS[f]).join('、'), item.type]
  return parts.filter(Boolean).join(' · ')
}

// '20–28' 是建議範圍，'≤32' 是品牌標示的上限。
export function tensionText({ tension }) {
  if (!tension) return ''
  return tension.startsWith('≤') ? `最高 ${tension.slice(1)} 磅` : `建議 ${tension} 磅`
}

// 'DARK NAVY/GOLD' → 'Dark Navy/Gold'
export const titleCase = (s) =>
  s.toLowerCase().replace(/(^|[\s/])\S/g, (c) => c.toUpperCase())

const FLEX_ORDER = Object.keys(FLEXES)

// 規格接近的球拍：平衡相同、中桿硬度差一級以內，兩項都要有資料才比。
// 同品牌最多兩支，才看得到其他品牌的選擇。資料不夠時改列同品牌的其他型號。
export function similarGear(items, item, count = 4) {
  const others = items.filter((x) => x.id !== item.id)
  if (item.balance && item.flex) {
    const gap = (x) => Math.abs(FLEX_ORDER.indexOf(x.flex) - FLEX_ORDER.indexOf(item.flex))
    const sameWeight = (x) => (x.weights || []).some((w) => item.weights?.includes(w))
    const perBrand = {}
    const close = others
      .filter((x) => x.balance === item.balance && x.flex && gap(x) <= 1)
      .sort((a, b) => gap(a) - gap(b) || sameWeight(b) - sameWeight(a))
      .filter((x) => (perBrand[x.brand] = (perBrand[x.brand] || 0) + 1) <= 2)
      .slice(0, count)
    if (close.length >= 2) return { reason: 'spec', items: close }
  }
  const series = item.name.split(' ')[0]
  const sameBrand = others
    .filter((x) => x.brand === item.brand)
    .sort((a, b) => b.name.startsWith(series) - a.name.startsWith(series))
    .slice(0, count)
  return { reason: 'brand', items: sameBrand }
}
