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
}

// 球衣款式：body 底色、trim 配色、ink 印字顏色、pattern 圖案。
export const KITS = {
  red: { label: '紅白', body: '#d3202f', trim: '#ffffff', ink: '#ffffff', pattern: 'sash' },
  blue: { label: '藍', body: '#17479e', trim: '#6cc5f5', ink: '#ffffff', pattern: 'chevron' },
  yellow: { label: '黃黑', body: '#ffd02e', trim: '#1b1d22', ink: '#1b1d22', pattern: 'sides' },
  white: { label: '白紅', body: '#f8f8f5', trim: '#d3202f', ink: '#17233c', pattern: 'chevron' },
  black: { label: '黑螢光', body: '#1d2129', trim: '#c4f13a', ink: '#ffffff', pattern: 'sash' },
  violet: { label: '紫粉', body: '#61298a', trim: '#ff9ab8', ink: '#ffffff', pattern: 'sides' },
}

const CITY_EN = { 臺北市: 'TAIPEI', 新北市: 'NEW TAIPEI', 桃園市: 'TAOYUAN' }

// 球衣背後、名字下面那行；沒選主場就印 TAIWAN。
export function cityLine(venue) {
  return CITY_EN[venue?.city] || 'TAIWAN'
}

const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '')
const texts = (value, count, max) =>
  (Array.isArray(value) ? value : [])
    .map((x) => text(x, max))
    .filter(Boolean)
    .slice(0, count)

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
  }
}

// 「步法、殺球，雙打」→ ['步法', '殺球', '雙打']
export function splitSkills(value) {
  return texts((value || '').split(/[、，,;；\n]+/), LIMITS.skills, LIMITS.skill)
}

// 名字印在球衣上的字級：全形字算 1 個字寬，英數約 0.62。
export function printSize(name, width = 196, max = 66) {
  const units = [...name].reduce((n, c) => n + (/[\u0020-\u024f]/.test(c) ? 0.62 : 1), 0)
  return Math.min(max, width / Math.max(units, 1))
}

// 每天輪一位站上最前面，大家都有機會。day 是 'YYYY-MM-DD'。
export function starOfDay(stars, day) {
  if (stars.length === 0) return null
  const n = Math.floor(Date.parse(day) / 86400000)
  return stars[n % stars.length]
}

// 還沒有教練公開時用的版面範例，不是真人。
export const SAMPLE_STARS = [
  {
    id: 'sample-1',
    kit: 'red',
    name: '王小明',
    style: 'power',
    motto: '後場這塊地，是我的',
    cert: '中華羽協 A 級教練',
    years: 12,
    honors: ['全國排名賽 男雙冠軍', '全國團體錦標賽 冠軍', '帶隊拿下全國國小盃冠軍'],
    skills: ['殺球', '雙打輪轉', '步法'],
    bio: '從國小校隊打到甲組，退役後專心教球。最喜歡看學生第一次把球殺進底線的表情。',
    venueId: 'gov-9627',
    racket: 'yonex-astrox-100zz',
    racketColor: 'KURENAI',
  },
  {
    id: 'sample-2',
    kit: 'blue',
    name: '林大方',
    style: 'net',
    motto: '網前一公分，決定這一分',
    cert: '中華羽協 B 級教練',
    years: 8,
    honors: ['全大運 混雙第二', '市長盃 女雙冠軍'],
    skills: ['網前小球', '封網', '接發球'],
    bio: '擅長把複雜的手腕動作拆成三步，零基礎也學得會。',
    venueId: 'gov-17888',
    racket: 'lining-axforce-cannon',
    racketColor: 'DARK FOREST GREEN',
  },
  {
    id: 'sample-3',
    kit: 'yellow',
    name: '陳阿亮',
    style: 'speed',
    motto: '球還沒落地，就追得到',
    cert: '中華羽協 C 級教練',
    years: 5,
    honors: ['全國分級賽 男單第三', '縣市長盃 男單冠軍'],
    skills: ['單打', '步法', '體能'],
    bio: '帶過很多坐辦公室的學生，知道怎麼讓你跑得動又不受傷。',
    venueId: 'gov-24207',
    racket: 'yonex-arcsaber-11-pro',
    racketColor: 'GRAYISH PEARL',
  },
].map((s) => ({ ...normalizeStar(s), id: s.id, sample: true }))
