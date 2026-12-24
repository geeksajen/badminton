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
