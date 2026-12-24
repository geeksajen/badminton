import { collection, deleteDoc, doc, getDocs, setDoc, writeBatch } from 'firebase/firestore'
import { db } from '../firebase/config'

// 教練頭像的外部網址（star_photos/{教練編號}），只存網址、不存圖片，
// 只有系統管理員能讀寫。暫存只放記憶體，不寫進 LocalStorage。
let promise = null
const listeners = new Set()

export function loadPhotos() {
  if (!promise) {
    promise = getDocs(collection(db, 'star_photos'))
      .then((snap) => new Map(snap.docs.map((d) => [d.id, d.data().url])))
      .catch((err) => {
        promise = null // 失敗不要記住，下次可以重試
        throw err
      })
  }
  return promise
}

export function onPhotosChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function changed() {
  promise = null
  listeners.forEach((fn) => fn())
}

export async function savePhoto(id, url) {
  const ref = doc(db, 'star_photos', id)
  await (url ? setDoc(ref, { url }) : deleteDoc(ref))
  changed()
}

export async function savePhotos(entries) {
  const batch = writeBatch(db)
  for (const { id, url } of entries) batch.set(doc(db, 'star_photos', id), { url })
  await batch.commit()
  changed()
}
