import { collection, getDocs } from 'firebase/firestore'
import { db } from '../firebase/config'
import { COURSES_CACHE_KEY, readCache, writeCache } from './cache'

// 讀取課程列表：優先用 LocalStorage 暫存（1 小時），過期才向 Firestore 單次讀取。
// 首頁與個人專區共用同一份暫存，避免重複消耗讀取額度。
export async function fetchCourses(forceRefresh = false) {
  if (!forceRefresh) {
    const cached = readCache(COURSES_CACHE_KEY)
    if (cached) return { list: cached, fromCache: true }
  }
  const snapshot = await getDocs(collection(db, 'courses'))
  const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
  writeCache(COURSES_CACHE_KEY, list)
  return { list, fromCache: false }
}
