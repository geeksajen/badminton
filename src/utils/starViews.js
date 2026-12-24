import { collection, doc, getDocs, increment, query, setDoc, where } from 'firebase/firestore'
import { db } from '../firebase/config'
import { summarizeViews, weekNumber } from './stars'

// 球星頁瀏覽人數：star_views/{週次}_{教練編號} = { star, week, count }。
// 只存人數，不記錄是誰看的。同一台裝置每週對同一位教練只算一次，也只寫入一次。
const SEEN_KEY = 'badminton_star_views_seen_v1'
const pending = new Set()

function readSeen(week) {
  try {
    const seen = JSON.parse(localStorage.getItem(SEEN_KEY))
    if (seen?.week === week && Array.isArray(seen.ids)) return seen.ids
  } catch {
    /* 內容壞掉就當作沒看過 */
  }
  return []
}

export async function countView(id) {
  if (navigator.webdriver) return // 自動化瀏覽器不是真人
  const week = weekNumber()
  if (pending.has(id) || readSeen(week).includes(id)) return
  pending.add(id)
  try {
    await setDoc(
      doc(db, 'star_views', `${week}_${id}`),
      { star: id, week, count: increment(1) },
      { merge: true },
    )
    localStorage.setItem(SEEN_KEY, JSON.stringify({ week, ids: [...readSeen(week), id] }))
  } catch (err) {
    console.error('瀏覽數沒有記錄成功（請確認 firestore.rules 已發佈）', err)
  } finally {
    pending.delete(id)
  }
}

// 只有教練本人和系統管理員讀得到。
export async function fetchViews(id) {
  const snap = await getDocs(query(collection(db, 'star_views'), where('star', '==', id)))
  return summarizeViews(
    snap.docs.map((d) => d.data()),
    weekNumber(),
  )
}

// 系統管理員用：這週和上週有人看過的教練，這週人數多的在前面。
export async function fetchViewRanking() {
  const week = weekNumber()
  const snap = await getDocs(
    query(collection(db, 'star_views'), where('week', 'in', [week, week - 1])),
  )
  const byStar = new Map()
  for (const row of snap.docs.map((d) => d.data())) {
    byStar.set(row.star, [...(byStar.get(row.star) ?? []), row])
  }
  return [...byStar]
    .map(([id, rows]) => ({ id, ...summarizeViews(rows, week) }))
    .sort((a, b) => b.now - a.now || b.last - a.last)
}
