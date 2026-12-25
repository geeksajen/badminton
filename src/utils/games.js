// 臨打揪團的共用邏輯（不碰資料庫）。欄位與長度限制必須和 firestore.rules 的 validGame() 一致。
//
// 名單放在揪團文件的 players：{ [uid]: { name, n, at } }，n 是連同朋友共幾位。
// 正取和候補不另外存，一律依報名先後和名額算出來，所以不會超收，有人取消時候補也會自動遞補。
import { addDays, scheduleText } from './schedule.js'
import { LEVELS } from './playstyle.js'

export const NAME_MAX = 16
export const PLACE_MAX = 40
export const NOTE_MAX = 200
export const CONTACT_MAX = 60
export const SLOTS_MAX = 30
export const FEE_MAX = 5000
export const PARTY_MAX = 4 // 一次最多報幾位（含自己）
export const SIGNUPS_MAX = 60 // 一場最多幾筆報名（含候補）
export const DAYS_AHEAD = 30 // 列表用 in 查詢日期，Firestore 一次最多 30 個值

export function bookableDates(now) {
  const today = now.slice(0, 10)
  return Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i))
}

const text = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '')

// Firestore 文件 → 畫面用的資料。at 轉成毫秒，才能存進 LocalStorage 暫存。
export function normalizeGame(id, data) {
  const players = Object.entries(data.players || {})
    .map(([uid, p]) => ({
      uid,
      name: text(p.name, NAME_MAX),
      n: p.n,
      at: p.at?.toMillis?.() ?? 0,
    }))
    .sort((a, b) => a.at - b.at || (a.uid < b.uid ? -1 : 1))
  return {
    id,
    host_uid: data.host_uid,
    host_name: text(data.host_name, NAME_MAX),
    place: text(data.place, PLACE_MAX),
    date: data.date,
    start_time: data.start_time,
    end_time: data.end_time,
    levels: LEVELS.filter((l) => data.levels?.includes(l)),
    fee: data.fee,
    slots: data.slots,
    note: text(data.note, NOTE_MAX),
    listed: Boolean(data.listed),
    status: data.status,
    players,
  }
}

// 依報名先後分配名額。一筆報名可能只有一部分補得上：inside 是正取、waiting 是候補。
export function seating(game) {
  let left = game.slots
  let waiting = 0
  const rows = game.players.map((p) => {
    const inside = Math.min(p.n, left)
    left -= inside
    waiting += p.n - inside
    return { ...p, inside, waiting: p.n - inside }
  })
  return { rows, left, waiting }
}

export function gameState(game, now) {
  if (game.status === 'cancelled') return 'cancelled'
  if (`${game.date}T${game.end_time}` <= now) return 'ended'
  if (`${game.date}T${game.start_time}` <= now) return 'started'
  return seating(game).left > 0 ? 'open' : 'full'
}

export function gameTime(game, now) {
  return scheduleText({ ...game, dates: [game.date] }, now)
}

export function levelText(levels) {
  return levels.length === LEVELS.length ? '不限程度' : levels.join('、')
}

export function feeText(fee) {
  return fee > 0 ? `每人 ${fee.toLocaleString('en-US')} 元` : '免費'
}

export function byTime(a, b) {
  const key = (g) => `${g.date}T${g.start_time}`
  return key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0
}

// 貼到 LINE 群的文字。連結放最後一行，LINE 才會接著顯示預覽圖。
export function inviteText(game, url, now) {
  const { left, waiting } = seating(game)
  const lines = [
    '🏸 臨打揪團',
    gameTime(game, now),
    `地點：${game.place}`,
    `程度：${levelText(game.levels)}`,
    `費用：${feeText(game.fee)}`,
    left > 0
      ? `還缺 ${left} 位，點連結按 +1`
      : `已額滿${waiting > 0 ? `（候補 ${waiting} 位）` : ''}，點連結排候補`,
    url,
  ]
  return lines.join('\n')
}

// 表單檢查，回傳要顯示的錯誤；沒問題是空字串。
export function gameError(f, now) {
  if (!f.host_name.trim()) return '請填團主暱稱。'
  if (!f.place.trim()) return '請填球館。'
  if (!f.date || !f.start_time || !f.end_time) return '請填日期和時間。'
  if (f.end_time <= f.start_time) return '結束時間要比開始時間晚。'
  if (`${f.date}T${f.start_time}` <= now) return '開始時間已經過了，請選之後的時間。'
  if (!bookableDates(now).includes(f.date)) return `只能開 ${DAYS_AHEAD} 天內的場次。`
  if (f.levels.length === 0) return '請至少選一種程度。'
  if (!isWhole(f.fee, 0, FEE_MAX)) return `費用請填 0 到 ${FEE_MAX} 的整數。`
  if (!isWhole(f.slots, 1, SLOTS_MAX)) return `缺幾人請填 1 到 ${SLOTS_MAX}。`
  return ''
}

function isWhole(value, min, max) {
  const n = Number(value)
  return String(value).trim() !== '' && Number.isInteger(n) && n >= min && n <= max
}
