import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { doc, runTransaction, updateDoc } from 'firebase/firestore'
import { db } from '../firebase/config'
import { useAuth } from './AuthContext'
import { EMPTY_CARD, isComplete, isSameCard, normalizeCard } from '../utils/cardData'
import { QUESTIONS, QUIZ_VERSION, levelFrom } from '../utils/playstyle'

// 球友卡有兩個地方：
//   draft       還沒存進帳號的作答，放在這台裝置的 LocalStorage
//   accountCard 已存進帳號的卡片（users/{uid}.player_card，隨登入一起讀，不多花讀取）
//
// draft 依身分分開存（未登入一份、每個帳號各一份），同一台裝置換人登入時
// 才不會看到、也不會存到別人的卡片。未登入時做的卡，由接著登入的帳號接收。
// 帳號還沒有卡片就自動存進去；已經有另一張就保留兩張，等使用者選。
const GUEST = 'guest'
const EDIT_DELAY_MS = 800
const slotKey = (owner) => `badminton_player_card_v2_${owner}`

const PlayerCardContext = createContext(null)

function readSlot(owner) {
  try {
    return normalizeCard(JSON.parse(localStorage.getItem(slotKey(owner)))) || EMPTY_CARD
  } catch {
    return EMPTY_CARD
  }
}

function writeSlot(owner, card) {
  try {
    if (card === EMPTY_CARD) localStorage.removeItem(slotKey(owner))
    else localStorage.setItem(slotKey(owner), JSON.stringify(card))
  } catch {
    // 隱私模式存不了就算了，這次照樣能玩完
  }
}

// 最初的版本不分帳號共用一份，無法判斷是誰的，直接清掉。
try {
  localStorage.removeItem('badminton_player_card_v1')
} catch {
  // 隱私模式讀不到，略過
}

// 登入後接收未登入時的作答；只做到一半的，不蓋掉帳號自己已完成的。
function openSlot(owner) {
  const own = readSlot(owner)
  if (owner === GUEST) return own
  const guest = readSlot(GUEST)
  if (guest.answers.length === 0 || (isComplete(own) && !isComplete(guest))) return own
  writeSlot(owner, guest)
  writeSlot(GUEST, EMPTY_CARD)
  return guest
}

export function PlayerCardProvider({ children }) {
  const { user, loading: authLoading, profile, profileLoading, patchProfile } = useAuth()
  const uid = user?.uid ?? null
  const owner = authLoading ? null : uid || GUEST
  const [slot, setSlot] = useState({ owner: null, card: EMPTY_CARD })
  // 剛換人、新的還沒讀進來之前一律當作空白，不顯示前一個人的卡片。
  const draft = slot.owner === owner ? slot.card : EMPTY_CARD
  const [status, setStatus] = useState('idle') // idle | saving | error
  const draftRef = useRef(draft)
  draftRef.current = draft
  const ownerRef = useRef(owner)
  ownerRef.current = owner
  const editTimer = useRef(null)

  // profile 讀取失敗時是 null：不確定帳號裡有沒有卡片，就不自動存。
  const ready = Boolean(uid) && !profileLoading && profile?.id === uid
  const accountCard = useMemo(
    () => (ready ? normalizeCard(profile.player_card) : null),
    [ready, profile],
  )

  useEffect(() => {
    if (owner) setSlot({ owner, card: openSlot(owner) })
  }, [owner])

  const setDraft = useCallback((next) => {
    const current = ownerRef.current
    if (!current) return
    const card = typeof next === 'function' ? next(draftRef.current) : next
    draftRef.current = card
    writeSlot(current, card)
    setSlot({ owner: current, card })
  }, [])

  // 換人登入或登出時，取消前一位還沒送出的修改。
  useEffect(() => {
    setStatus('idle')
    return () => clearTimeout(editTimer.current)
  }, [uid])

  const writeEdit = useCallback(
    (card) => {
      clearTimeout(editTimer.current)
      editTimer.current = setTimeout(async () => {
        try {
          await updateDoc(doc(db, 'users', uid), { player_card: card })
          setStatus('idle')
        } catch (err) {
          console.error('球友卡儲存失敗', err)
          setStatus('error')
        }
      }, EDIT_DELAY_MS)
    },
    [uid],
  )

  // 把 draft 存進帳號。沒有指定 replace 時，帳號裡已有卡片就不寫入。
  const saveDraft = useCallback(
    async ({ replace = false } = {}) => {
      const card = draftRef.current
      if (!uid || !isComplete(card)) return
      setStatus('saving')
      try {
        const existing = await runTransaction(db, async (tx) => {
          const ref = doc(db, 'users', uid)
          const current = normalizeCard((await tx.get(ref)).data()?.player_card)
          if (current && !replace && !isSameCard(current, card)) return current
          tx.update(ref, { player_card: card })
          return null
        })
        if (ownerRef.current !== uid) return // 儲存期間登出或換人了
        if (existing) {
          // 剛剛在別的裝置存過了，讓使用者自己選。
          patchProfile(uid, { player_card: existing })
        } else {
          // 儲存期間使用者可能又改了暱稱等欄位，以最新的為準。
          const latest = isComplete(draftRef.current) ? draftRef.current : card
          patchProfile(uid, { player_card: latest })
          setDraft(EMPTY_CARD)
          if (latest !== card) writeEdit(latest)
        }
        setStatus('idle')
      } catch (err) {
        // 沒存成功時 draft 還在這台裝置，不會不見。
        console.error('球友卡儲存失敗（請確認 firestore.rules 已發佈）', err)
        if (ownerRef.current === uid) setStatus('error')
      }
    },
    [uid, patchProfile, writeEdit, setDraft],
  )

  const draftDone = isComplete(draft)
  const conflict = Boolean(draftDone && accountCard && !isSameCard(draft, accountCard))

  useEffect(() => {
    if (!ready || !draftDone) return
    if (!accountCard) saveDraft()
    else if (isSameCard(draftRef.current, accountCard)) setDraft(EMPTY_CARD)
  }, [ready, draftDone, accountCard, saveDraft, setDraft])

  // 目前要顯示的卡片：剛做完的優先，其次是帳號裡的。
  const card = draftDone ? draft : accountCard

  // 修改暱稱、程度等欄位。
  const editCard = (patch) => {
    if (draftDone || !accountCard) {
      setDraft((d) => ({ ...d, ...patch }))
      return
    }
    const next = { ...accountCard, ...patch }
    patchProfile(uid, { player_card: next })
    writeEdit(next)
  }

  const value = {
    card,
    draft,
    accountCard,
    conflict,
    status,
    loading: profileLoading,
    editCard,
    saveDraft,
    // 重新測驗：保留暱稱等資料，只清掉作答；帳號裡的卡片不動。
    restart: () => setDraft((d) => ({ ...(card || d), v: QUIZ_VERSION, answers: [] })),
    answer: (index, option) =>
      setDraft((d) => {
        const answers = [...d.answers]
        answers[index] = option
        // 答完最後一題時填上自評程度，之後可以在結果頁修改。
        const done = index === QUESTIONS.length - 1
        return { ...d, answers, ...(done && { level: levelFrom(answers) }) }
      }),
    discardDraft: () => setDraft(EMPTY_CARD),
  }

  return <PlayerCardContext.Provider value={value}>{children}</PlayerCardContext.Provider>
}

export function usePlayerCard() {
  const ctx = useContext(PlayerCardContext)
  if (!ctx) throw new Error('usePlayerCard 必須在 <PlayerCardProvider> 內使用')
  return ctx
}
