// 課程日期的共用邏輯。一律以台灣時間計算，和使用者裝置的時區無關。
//
// 課程文件的日期欄位：
//   dates:      ['2027-01-02', '2027-01-09', …]（由早到晚）
//   start_time: '09:00'
//   end_time:   '11:00'
// 舊課程沒有這三個欄位，只有 time 文字：照舊顯示、可報名，也不會自動下架。
//
// 日期和時間都是固定長度的字串，可以直接比大小。

const DAY_MS = 24 * 60 * 60 * 1000
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

// 台灣現在時間，例如 '2027-01-02T09:30'（台灣沒有日光節約時間，固定 +8）。
export function taipeiNow(ms = Date.now()) {
  return new Date(ms + 8 * 60 * 60 * 1000).toISOString().slice(0, 16)
}

export function addDays(date, days) {
  return new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10)
}

function weekday(date) {
  return new Date(date).getUTCDay()
}

export function weeklyDates(first, weeks) {
  return Array.from({ length: weeks }, (_, i) => addDays(first, i * 7))
}

export function hasDates(course) {
  return Boolean(
    Array.isArray(course.dates) &&
      course.dates.length > 0 &&
      course.start_time &&
      course.end_time,
  )
}

// 還沒下課的日期；進行中的那一堂也算。
export function upcomingDates(course, now) {
  if (!hasDates(course)) return []
  return course.dates.filter((d) => `${d}T${course.end_time}` > now)
}

// 最後一堂下課後就算結束。沒填日期的舊課程無從判斷，視為未結束。
export function isEnded(course, now) {
  return hasDates(course) && upcomingDates(course, now).length === 0
}

// 篩選範圍對應的日期。週末當天選「這週末」，指的就是當下這個週末。
export function datesInRange(range, now) {
  const today = now.slice(0, 10)
  if (range === 'today') return [today]
  const day = weekday(today)
  const saturday = addDays(today, day === 0 ? -1 : 6 - day)
  return [saturday, addDays(saturday, 1)]
}

export function isInRange(course, range, now) {
  const wanted = datesInRange(range, now)
  return upcomingDates(course, now).some((d) => wanted.includes(d))
}

// '2027-01-02' → '1/2'；和今年不同年時加上年份。
function shortDate(date, now) {
  const [y, m, d] = date.split('-').map(Number)
  return y === Number(now.slice(0, 4)) ? `${m}/${d}` : `${y}/${m}/${d}`
}

export function formatDate(date, now) {
  return `${shortDate(date, now)}（${WEEKDAYS[weekday(date)]}）`
}

// 課程時間的一行摘要；沒填日期的舊課程沿用原本的文字。
export function scheduleText(course, now) {
  if (!hasDates(course)) return course.time || ''
  const { dates, start_time: start, end_time: end } = course
  const hours = `${start}–${end}`
  if (dates.length === 1) return `${formatDate(dates[0], now)}${hours}`
  const days = [...new Set(dates.map(weekday))]
    .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)) // 週一排最前、週日最後
    .map((d) => `週${WEEKDAYS[d]}`)
    .join('、')
  const first = shortDate(dates[0], now)
  const last = shortDate(dates[dates.length - 1], now)
  return `${days} ${hours}，${first}–${last} 共 ${dates.length} 堂`
}
