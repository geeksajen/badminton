import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from '../firebase/config'
import { clearCache, readCache, writeCache } from './cache'

// 軍火庫官網照片的總開關：site_flags/hide_gear_photos 存在 = 所有人都看預設圖。
const CACHE_KEY = 'badminton_gear_photos_hidden_v1'
const TEN_MINUTES = 10 * 60 * 1000
const flagRef = () => doc(db, 'site_flags', 'hide_gear_photos')

let promise = null
const listeners = new Set()

async function read() {
  // 暫存只留 10 分鐘，後台一改很快就生效，又不用每次進頁面都讀 Firestore。
  const cached = readCache(CACHE_KEY, TEN_MINUTES)
  if (cached) return cached.hidden
  const hidden = (await getDoc(flagRef())).exists()
  writeCache(CACHE_KEY, { hidden })
  return hidden
}

// true = 顯示預設圖。讀取失敗會丟出錯誤，由呼叫端決定（畫面維持預設圖）。
export function loadGearPhotosHidden() {
  if (!promise) {
    promise = read().catch((err) => {
      promise = null // 失敗不要記住，下次可以重試
      throw err
    })
  }
  return promise
}

export function onGearPhotosHiddenChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export async function setGearPhotosHidden(hidden) {
  await (hidden ? setDoc(flagRef(), { hidden_at: serverTimestamp() }) : deleteDoc(flagRef()))
  promise = null
  clearCache(CACHE_KEY)
  listeners.forEach((fn) => fn())
}
