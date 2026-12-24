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

// 公開的軍火庫 arsenals/{uid}：{ name, gear, updated_at }。文件存在 = 本人已公開。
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
  const data = { name: String(snap.data().name || ''), gear: normalizeGear(snap.data().gear) }
  writeCache(cacheKey(uid), data)
  return data
}

// 自己目前公開的名字，沒公開是 ''。每次開站只讀一次。
let mine = { uid: null, promise: null }

export function loadPublicName(uid) {
  if (mine.uid !== uid) {
    const promise = getDoc(publicRef(uid))
      .then((snap) => (snap.exists() ? snap.data().name : ''))
      .catch((err) => {
        if (err.code === 'permission-denied') return '' // 規則還沒發佈，一定沒有公開頁
        mine = { uid: null, promise: null } // 失敗不要記住，下次可以重試
        throw err
      })
    mine = { uid, promise }
  }
  return mine.promise
}

const remember = (uid, name) => {
  mine = { uid, promise: Promise.resolve(name) }
  clearCache(cacheKey(uid))
}

export async function publishArsenal(uid, name, gear) {
  await setDoc(publicRef(uid), { name, gear, updated_at: serverTimestamp() })
  remember(uid, name)
}

export async function unpublishArsenal(uid) {
  await deleteDoc(publicRef(uid))
  remember(uid, '')
}

// 存自己的軍火庫；已公開的話，公開頁在同一次寫入一起更新。
export async function saveGear(uid, gear) {
  const name = await loadPublicName(uid)
  const batch = writeBatch(db)
  batch.update(doc(db, 'users', uid), { gear })
  if (name) batch.set(publicRef(uid), { name, gear, updated_at: serverTimestamp() })
  await batch.commit()
  if (name) clearCache(cacheKey(uid))
}

const siteUrl = (path) => `${window.location.href.split('#')[0].split('?')[0]}#${path}`
export const publicUrl = (uid) => siteUrl(`/arsenal/u/${uid}`)
export const arsenalUrl = () => siteUrl('/arsenal')
export const gearUrl = (id) => siteUrl(`/arsenal/gear/${id}`)
