import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase/config'
import { clearCache, readCache, writeCache } from './cache'
import { normalizeGear } from './gear'

// 公開的軍火庫 arsenals/{uid}：{ name, style, gear, updated_at }。文件存在 = 本人已公開。
// style 是打法代號（TYPES 的 key），'' 代表本人選擇不顯示；較早公開的文件沒有這一欄。
// 規則見 firestore.rules。
export const NAME_MAX = 12
const TEN_MINUTES = 10 * 60 * 1000
const cacheKey = (uid) => `badminton_arsenal_v1_${uid}`
const publicRef = (uid) => doc(db, 'arsenals', uid)

// 訪客看公開頁。暫存 10 分鐘；沒有公開就回傳 null。
export async function fetchPublicArsenal(uid) {
  const cached = readCache(cacheKey(uid), TEN_MINUTES)
  if (cached) return cached
  const snap = await getDoc(publicRef(uid))
  if (!snap.exists()) return null
  const { name, style, gear } = snap.data()
  const data = { name: String(name || ''), style: style || '', gear: normalizeGear(gear) }
  writeCache(cacheKey(uid), data)
  return data
}

// 自己目前公開的 { name, style }，沒公開是 null。每次開站只讀一次。
let mine = { uid: null, promise: null }

export function loadMyPublic(uid) {
  if (mine.uid !== uid) {
    const promise = getDoc(publicRef(uid))
      .then((snap) => (snap.exists() ? { name: snap.data().name, style: snap.data().style } : null))
      .catch((err) => {
        if (err.code === 'permission-denied') return null // 規則還沒發佈，一定沒有公開頁
        mine = { uid: null, promise: null } // 失敗不要記住，下次可以重試
        throw err
      })
    mine = { uid, promise }
  }
  return mine.promise
}

const remember = (uid, info) => {
  mine = { uid, promise: Promise.resolve(info) }
  clearCache(cacheKey(uid))
}

export async function publishArsenal(uid, { name, style }, gear) {
  await setDoc(publicRef(uid), { name, style, gear, updated_at: serverTimestamp() })
  remember(uid, { name, style })
}

export async function unpublishArsenal(uid) {
  await deleteDoc(publicRef(uid))
  remember(uid, null)
}

// 存自己的軍火庫；已公開的話，公開頁在同一次寫入一起更新。
// currentStyle 是目前的打法：重新測驗過的話，公開頁跟著換成新的。
export async function saveGear(uid, gear, currentStyle) {
  const shown = await loadMyPublic(uid)
  const next = shown?.style && currentStyle ? { ...shown, style: currentStyle } : shown
  const batch = writeBatch(db)
  batch.update(doc(db, 'users', uid), { gear })
  if (next) {
    const { name, style } = next
    batch.set(publicRef(uid), {
      name,
      ...(style !== undefined && { style }),
      gear,
      updated_at: serverTimestamp(),
    })
  }
  await batch.commit()
  if (next) remember(uid, next)
}

const siteUrl = (path) => new URL(path, window.location.href.split('#')[0].split('?')[0]).href
export const arsenalUrl = () => siteUrl('#/arsenal')
export const publicUrl = (uid) => siteUrl(`#/arsenal/u/${uid}`)

// 貼到 LINE、FB 用的網址：先到有預覽圖文的靜態頁，再轉進網站。
// openExternalBrowser 讓 LINE 改用手機瀏覽器開啟，才能用 Google 登入。
export const publicShareUrl = (uid) => siteUrl(`arsenal.html?u=${uid}&openExternalBrowser=1`)
export const gearShareUrl = (id) => siteUrl(`gear/${id}.html?openExternalBrowser=1`)
