import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase/config'
import { clearCache, readCache, writeCache } from './cache'
import { photosChanged } from './starPhotos'
import { mergeStars, normalizeListed, normalizeStar } from './stars'

const CACHE_KEY = 'badminton_stars_cache_v1'
const HIDDEN_KEY = 'badminton_hidden_stars_cache_v1'
const TEN_MINUTES = 10 * 60 * 1000

let listedPromise = null

// 整理自公開網頁的教練，靜態檔，不消耗 Firestore 讀取額度。
export function fetchListed() {
  if (!listedPromise) {
    listedPromise = fetch(`${import.meta.env.BASE_URL}coaches.json?v=${__BUILD_ID__}`)
      .then((res) => {
        if (!res.ok) throw new Error(`coaches.json ${res.status}`)
        return res.json()
      })
      .then((d) => d.coaches.map(normalizeListed))
      .catch((err) => {
        listedPromise = null // 失敗不要記住，下次可以重試
        throw err
      })
  }
  return listedPromise
}

// 管理員下架的教練編號。暫存只留 10 分鐘，下架才會很快生效。
export async function fetchHidden() {
  const cached = readCache(HIDDEN_KEY, TEN_MINUTES)
  if (cached) return cached
  try {
    const snap = await getDocs(collection(db, 'hidden_stars'))
    const ids = snap.docs.map((d) => d.id)
    writeCache(HIDDEN_KEY, ids)
    return ids
  } catch (err) {
    if (err.code === 'permission-denied') return [] // 規則還沒發佈，不可能有人被下架
    throw err
  }
}

export async function hideCoach(id) {
  // 頁面和照片連結一起拿掉，不會只下架一半。恢復頁面後，照片要重新貼上。
  const batch = writeBatch(db)
  batch.set(doc(db, 'hidden_stars', id), { hidden_at: serverTimestamp() })
  batch.delete(doc(db, 'star_photos', id))
  await batch.commit()
  clearCache(HIDDEN_KEY)
  photosChanged()
}

export async function unhideCoach(id) {
  await deleteDoc(doc(db, 'hidden_stars', id))
  clearCache(HIDDEN_KEY)
}

export async function fetchAllStars() {
  const [published, listed, hidden] = await Promise.all([fetchStars(), fetchListed(), fetchHidden()])
  return mergeStars(published, listed, hidden)
}

// 認領、修改、下架申請：不用登入就能送出，只有系統管理員讀得到。
export function sendRequest({ coachId, kind, message, contact }) {
  return addDoc(collection(db, 'star_requests'), {
    coach_id: coachId,
    kind,
    message: message.trim(),
    contact: contact.trim(),
    created_at: serverTimestamp(),
  })
}

export async function fetchRequests() {
  const snap = await getDocs(collection(db, 'star_requests'))
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.created_at?.seconds ?? 0) - (a.created_at?.seconds ?? 0))
}

export function deleteRequest(id) {
  return deleteDoc(doc(db, 'star_requests', id))
}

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
