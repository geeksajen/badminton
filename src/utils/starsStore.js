import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore'
import { db } from '../firebase/config'
import { clearCache, readCache, writeCache } from './cache'
import { normalizeStar } from './stars'

const CACHE_KEY = 'badminton_stars_cache_v1'

// 公開的教練：和課程一樣，先用 1 小時的 LocalStorage 暫存，過期才單次讀取。
export async function fetchStars() {
  const cached = readCache(CACHE_KEY)
  if (cached) return cached
  let snap
  try {
    snap = await getDocs(collection(db, 'stars'))
  } catch (err) {
    // 規則還沒發佈時會被拒絕，等同還沒有教練公開。
    if (err.code === 'permission-denied') return []
    throw err
  }
  const list = snap.docs
    .map((d) => ({ ...normalizeStar(d.data()), id: d.id }))
    .filter((s) => s.name)
  writeCache(CACHE_KEY, list)
  return list
}

// 自己目前公開的內容；沒公開就回傳 null。
export async function fetchMyStar(uid) {
  const snap = await getDoc(doc(db, 'stars', uid))
  return snap.exists() ? normalizeStar(snap.data()) : null
}

export async function publishStar(uid, data) {
  await setDoc(doc(db, 'stars', uid), {
    ...normalizeStar(data),
    updated_at: serverTimestamp(),
  })
  clearCache(CACHE_KEY)
}

export async function unpublishStar(uid) {
  await deleteDoc(doc(db, 'stars', uid))
  clearCache(CACHE_KEY)
}
