import {
  FieldPath,
  arrayRemove,
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase/config'
import { clearCache, readCache, writeCache } from './cache'
import { bookableDates, normalizeGame } from './games'
import { taipeiNow } from './schedule'

// 揪團 games/{id}，欄位說明見 games.js，規則見 firestore.rules。
//   member_uids      團主和所有報名的人，用來查「我的揪團」
//   private/contact  聯絡方式，只有團主和報名的人讀得到
const LIST_KEY = 'badminton_games_cache_v1'
const TWO_MINUTES = 2 * 60 * 1000
const LIST_LIMIT = 100

const gameRef = (id) => doc(db, 'games', id)
const contactRef = (id) => doc(db, 'games', id, 'private', 'contact')
const toList = (snap) => snap.docs.map((d) => normalizeGame(d.id, d.data()))

// 公開列表，暫存 2 分鐘。兩個條件都是「等於」，不需要另外建複合索引。
export async function fetchGames(forceRefresh = false) {
  const cached = !forceRefresh && readCache(LIST_KEY, TWO_MINUTES)
  if (cached) return cached
  const list = toList(
    await getDocs(
      query(
        collection(db, 'games'),
        where('listed', '==', true),
        where('date', 'in', bookableDates(taipeiNow())),
        limit(LIST_LIMIT),
      ),
    ),
  )
  writeCache(LIST_KEY, list)
  return list
}

// 我開的和我報名的。
export async function fetchMyGames(uid) {
  return toList(
    await getDocs(query(collection(db, 'games'), where('member_uids', 'array-contains', uid))),
  )
}

export async function fetchGame(id) {
  const snap = await getDoc(gameRef(id))
  return snap.exists() ? normalizeGame(id, snap.data()) : null
}

// 揪團頁即時更新：別人按 +1，名單馬上就會變。找不到時給 null。
// 自己的操作等資料庫確認後才顯示，不會先看到成功又被退回。
export function watchGame(id, onData, onError) {
  return onSnapshot(
    gameRef(id),
    { includeMetadataChanges: true },
    (snap) => {
      if (snap.metadata.hasPendingWrites) return
      onData(snap.exists() ? normalizeGame(id, snap.data()) : null)
    },
    onError,
  )
}

export async function fetchContact(id) {
  const snap = await getDoc(contactRef(id))
  return snap.data()?.text || ''
}

export async function createGame(uid, fields, contact) {
  const ref = doc(collection(db, 'games'))
  const batch = writeBatch(db)
  batch.set(ref, {
    ...fields,
    host_uid: uid,
    status: 'open',
    players: {},
    member_uids: [uid],
    created_at: serverTimestamp(),
  })
  batch.set(contactRef(ref.id), { text: contact })
  await batch.commit()
  clearCache(LIST_KEY)
  return ref.id
}

export async function updateGame(id, fields, contact) {
  const batch = writeBatch(db)
  batch.update(gameRef(id), fields)
  batch.set(contactRef(id), { text: contact })
  await batch.commit()
  clearCache(LIST_KEY)
}

export async function cancelGame(id) {
  await updateDoc(gameRef(id), { status: 'cancelled' })
  clearCache(LIST_KEY)
}

// 系統管理員下架不當內容。
export async function deleteGame(id) {
  const batch = writeBatch(db)
  batch.delete(contactRef(id))
  batch.delete(gameRef(id))
  await batch.commit()
  clearCache(LIST_KEY)
}

// 每個人只動 players 裡自己那一格，很多人同時按也不會互相蓋掉。
export async function joinGame(id, uid, name, n) {
  await updateDoc(
    gameRef(id),
    new FieldPath('players', uid),
    { name, n, at: serverTimestamp() },
    'member_uids',
    arrayUnion(uid),
  )
  clearCache(LIST_KEY)
}

// 自己取消，或團主移除某個人。
export async function leaveGame(id, uid) {
  await updateDoc(
    gameRef(id),
    new FieldPath('players', uid),
    deleteField(),
    'member_uids',
    arrayRemove(uid),
  )
  clearCache(LIST_KEY)
}

// 朋友不來了：減少人數，保留原本的順位。
export async function reduceParty(id, uid, n) {
  await updateDoc(gameRef(id), new FieldPath('players', uid, 'n'), n)
  clearCache(LIST_KEY)
}
