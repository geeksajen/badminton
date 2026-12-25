// 球館資料（public/venues.json）是靜態檔，不會消耗 Firestore 讀取額度。
let venuesPromise = null

export function fetchVenues() {
  if (!venuesPromise) {
    venuesPromise = fetch(`${import.meta.env.BASE_URL}venues.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`venues.json ${res.status}`)
        return res.json()
      })
      .catch((err) => {
        venuesPromise = null // 失敗不要記住，下次可以重試
        throw err
      })
  }
  return venuesPromise
}

// 統一寫法，讓「台北市中正運動中心」「臺北市 中正運動中心 3 樓」都對得起來。
function normalize(text) {
  return (text || '')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/台/g, '臺')
    .replace(/國民運動中心/g, '運動中心')
}

function coreName(name) {
  return normalize(name).replace(/^(臺北市|新北市|桃園市)/, '')
}

// 用課程的「地點」文字找出對應球館；多個符合時取名稱最長（最精確）的。
export function matchVenue(location, venues) {
  const text = normalize(location)
  if (!text) return null
  let best = null
  let bestLength = 0
  for (const venue of venues) {
    const core = coreName(venue.name)
    if (core && text.includes(core) && core.length > bestLength) {
      best = venue
      bestLength = core.length
    }
  }
  return best
}

export function directionsUrl(venue) {
  // 用店名＋地址搜尋，不用座標：部分民營球館的座標只有大約位置。
  const q = encodeURIComponent(`${venue.name} ${venue.address}`)
  return `https://www.google.com/maps/search/?api=1&query=${q}`
}

// 直接開始導航（由使用者目前位置出發）。
export function navigateUrl(venue) {
  const q = encodeURIComponent(`${venue.name} ${venue.address}`)
  return `https://www.google.com/maps/dir/?api=1&destination=${q}`
}

// 「02-29686911#384」→ 撥號後自動接分機。
export function telUrl(phone) {
  const [main, ext] = phone.split('#')
  return `tel:${main.replace(/[^\d+]/g, '')}${ext ? `,${ext.replace(/\D/g, '')}` : ''}`
}

// 兩點的直線距離（公里）
export function distanceKm(a, b) {
  const rad = Math.PI / 180
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad)
  const y = (b.lat - a.lat) * rad
  return Math.hypot(x, y) * 6371
}

// 由近到遠排序。整修中的排最後；還沒有座標的球館用所在行政區的位置估算，
// 只用來排序，km 會是 null，畫面上不顯示距離。
// 沒有起點時，有課程的排前面，其餘維持原本順序。
export function sortVenues(venues, { origin, districts, countOf }) {
  const centers = new Map(districts.map((d) => [d.city + d.name, d]))
  return venues
    .map((venue) => {
      const point = venue.lat != null ? venue : centers.get(venue.city + venue.district)
      const known = venue.lat != null
      // 只知道在哪一區的，多算 2 公里，不要排到位置確定的球館前面。
      const rank = origin && point ? distanceKm(origin, point) + (known ? 0 : 2) : Infinity
      return { venue, rank, km: known && origin ? rank : null }
    })
    .sort((a, b) => {
      const closed = Number(Boolean(a.venue.closed)) - Number(Boolean(b.venue.closed))
      if (closed) return closed
      if (!origin) return countOf(b.venue) - countOf(a.venue)
      return a.rank === b.rank ? 0 : a.rank - b.rank
    })
}
