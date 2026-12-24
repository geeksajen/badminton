// 主場球星：教練自己公開的個人頁（Firestore 的 stars/{uid}）。
// users/{uid} 有電話與 Email，不能公開，所以另外存一份只放公開欄位的文件。
// 教練按下公開才會有這份文件，取消公開就整份刪除。
import { TYPES } from './playstyle.js'

// 長度與數量上限必須和 firestore.rules 的 validStar() 一致。
export const LIMITS = {
  name: 12,
  motto: 30,
  cert: 40,
  bio: 200,
  honor: 40,
  honors: 3,
  skill: 12,
  skills: 4,
  years: 60,
  ig: 30,
}

// 海報配色：body 底色、trim 斜紋與滾邊、ink 印字顏色。
export const KITS = {
  red: { label: '紅白', body: '#d3202f', trim: '#ffffff', ink: '#ffffff' },
  blue: { label: '藍', body: '#17479e', trim: '#6cc5f5', ink: '#ffffff' },
  yellow: { label: '黃黑', body: '#ffd02e', trim: '#1b1d22', ink: '#1b1d22' },
  white: { label: '白紅', body: '#f8f8f5', trim: '#d3202f', ink: '#17233c' },
  black: { label: '黑螢光', body: '#1d2129', trim: '#c4f13a', ink: '#ffffff' },
  violet: { label: '紫粉', body: '#61298a', trim: '#ff9ab8', ink: '#ffffff' },
}

const CITY_EN = { 臺北市: 'TAIPEI', 新北市: 'NEW TAIPEI', 桃園市: 'TAOYUAN' }

// 海報左上角的城市；沒選主場就印 TAIWAN。
export function cityLine(venue, city) {
  return CITY_EN[venue?.city || city] || 'TAIWAN'
}

const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '')
const texts = (value, count, max) =>
  (Array.isArray(value) ? value : [])
    .map((x) => text(x, max))
    .filter(Boolean)
    .slice(0, count)

// 「@abc」「https://www.instagram.com/abc/?hl=zh」都整理成 abc；不是 IG 帳號就回傳空字串。
export function parseIg(value) {
  const raw = typeof value === 'string' ? value.trim() : ''
  const handle = raw
    .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '')
    .replace(/^@/, '')
    .replace(/[/?#].*$/, '')
  return /^[A-Za-z0-9._]{1,30}$/.test(handle) ? handle : ''
}

// 只留下認得的欄位，缺的補成空值；讀取和寫入都經過這裡。
export function normalizeStar(data) {
  const years = Number(data?.years)
  return {
    name: text(data?.name, LIMITS.name),
    kit: Object.hasOwn(KITS, data?.kit ?? '') ? data.kit : 'red',
    style: Object.hasOwn(TYPES, data?.style ?? '') ? data.style : '',
    motto: text(data?.motto, LIMITS.motto),
    cert: text(data?.cert, LIMITS.cert),
    bio: text(data?.bio, LIMITS.bio),
    years: Number.isInteger(years) && years > 0 && years <= LIMITS.years ? years : 0,
    honors: texts(data?.honors, LIMITS.honors, LIMITS.honor),
    skills: texts(data?.skills, LIMITS.skills, LIMITS.skill),
    venueId: text(data?.venueId, 64),
    racket: text(data?.racket, 64),
    racketColor: text(data?.racketColor, 64),
    ig: parseIg(data?.ig),
  }
}

// 「步法、殺球，雙打」→ ['步法', '殺球', '雙打']
export function splitSkills(value) {
  return texts((value || '').split(/[、，,;；\n]+/), LIMITS.skills, LIMITS.skill)
}

// 名字印在海報上的字級：全形字算 1 個字寬，英數約 0.62。
export function printSize(name, width = 196, max = 66) {
  const units = [...name].reduce((n, c) => n + (/[\u0020-\u024f]/.test(c) ? 0.62 : 1), 0)
  return Math.min(max, width / Math.max(units, 1))
}

// 每天往後輪 4 位（電腦版一排的人數），大家都有機會排在第一排。day 是 'YYYY-MM-DD'。
// 本人公開的教練固定在前面，兩群各自輪替。
export function dailyOrder(stars, day) {
  const n = Math.floor(Date.parse(day) / 86400000)
  const rotate = (list) => {
    const start = list.length ? (n * 4) % list.length : 0
    return [...list.slice(start), ...list.slice(0, start)]
  }
  return [...rotate(stars.filter((s) => !s.listed)), ...rotate(stars.filter((s) => s.listed))]
}

// 台灣時間的週次，每週一 00:00 加 1。算法和 firestore.rules 的 weekNow() 一致。
const WEEK_MS = 7 * 86400000
export function weekNumber(ms = Date.now()) {
  // 1970-01-01 是週四，往前補 3 天就是週一；台灣時間固定 +8 小時
  return Math.floor((ms + 8 * 3600000 + 3 * 86400000) / WEEK_MS)
}

// 某位教練每週的瀏覽紀錄 [{ week, count }] → 這週、上週、累計
export function summarizeViews(rows, week) {
  const of = (w) => rows.find((r) => r.week === w)?.count ?? 0
  return {
    now: of(week),
    last: of(week - 1),
    total: rows.reduce((n, r) => n + r.count, 0),
  }
}

// 整理自公開網頁的教練（public/coaches.json），本人還沒認領。
// listed 為 true 的頁面一定要標示來源與「尚未認領」。
export function normalizeListed(data) {
  return {
    ...normalizeStar(data),
    id: text(data.id, 20),
    city: text(data.city, 10),
    place: text(data.place, 40),
    source: text(data.source, 300),
    sourceName: text(data.sourceName, 60),
    // IG 是球隊或教室的帳號時，寫明是誰的；空字串代表本人。
    igOwner: text(data.igOwner, 20),
    listed: true,
  }
}

// 自己公開的教練排前面；管理員下架的不顯示。
export function mergeStars(published, listed, hiddenIds) {
  const hidden = new Set(hiddenIds)
  return [...published, ...listed.filter((s) => !hidden.has(s.id))]
}

export const REQUEST_KINDS = {
  claim: '我是本人，想認領這一頁',
  fix: '資料有誤，請修改',
  remove: '請下架這一頁',
}
export const REQUEST_LIMITS = { message: 300, contact: 80 }

// 頭像連結：只接受 https 圖片網址。長度上限和 firestore.rules 一致。
export function isPhotoUrl(url) {
  return url.length <= 1500 && /^https:\/\/[^\s/]+\/\S+$/.test(url)
}

// 每行「教練編號 連結」。bad 是格式不對的行號（從 1 開始）。
export function parsePhotoList(value, isKnown) {
  const entries = []
  const bad = []
  value.split('\n').forEach((line, i) => {
    if (!line.trim()) return
    const [id, url = '', ...rest] = line.trim().split(/\s+/)
    if (rest.length === 0 && isKnown(id) && isPhotoUrl(url)) entries.push({ id, url })
    else bad.push(i + 1)
  })
  return { entries, bad }
}
