import {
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

// 教練頭像的外部網址（star_photos/{教練編號}），只存網址、不存圖片，所有訪客都看得到。
// 總開關：site_flags/hide_star_photos 存在 = 全部關閉，規則也會擋下訪客讀取。
const CACHE_KEY = 'badminton_star_photos_cache_v1'
const TEN_MINUTES = 10 * 60 * 1000
const offRef = () => doc(db, 'site_flags', 'hide_star_photos')

let promise = null
const listeners = new Set()

async function read() {
  // 暫存只留 10 分鐘，拿掉照片或關掉總開關才會很快生效。
  const cached = readCache(CACHE_KEY, TEN_MINUTES)
  if (cached) return { off: cached.off, urls: new Map(cached.urls) }

  const off = (await getDoc(offRef())).exists()
  let urls = new Map()
  try {
    const snap = await getDocs(collection(db, 'star_photos'))
    urls = new Map(snap.docs.map((d) => [d.id, d.data().url]))
  } catch (err) {
    if (!off || err.code !== 'permission-denied') throw err // 關閉時訪客本來就讀不到
  }
  writeCache(CACHE_KEY, { off, urls: [...urls] })
  return { off, urls }
}

// { off, urls: Map(教練編號 → 網址) }；讀取失敗時是 null
export function loadPhotos() {
  if (!promise) {
    promise = read().catch((err) => {
      promise = null // 失敗不要記住，下次可以重試
      // 每張卡片共用同一次讀取，錯誤只在這裡記一次
      console.error('讀取頭像連結失敗（請確認 firestore.rules 已發佈）', err)
      return null
    })
  }
  return promise
}

export function onPhotosChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function photosChanged() {
  promise = null
  clearCache(CACHE_KEY)
  listeners.forEach((fn) => fn())
}

export async function savePhoto(id, url) {
  const ref = doc(db, 'star_photos', id)
  await (url ? setDoc(ref, { url }) : deleteDoc(ref))
  photosChanged()
}

export async function savePhotos(entries) {
  const batch = writeBatch(db)
  for (const { id, url } of entries) batch.set(doc(db, 'star_photos', id), { url })
  await batch.commit()
  photosChanged()
}

export async function setPhotosOff(off) {
  await (off ? setDoc(offRef(), { hidden_at: serverTimestamp() }) : deleteDoc(offRef()))
  photosChanged()
}
