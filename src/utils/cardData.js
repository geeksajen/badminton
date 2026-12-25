// 球友卡的資料格式，LocalStorage 和 Firestore 的 users/{uid}.player_card 共用。
// 欄位與長度限制必須和 firestore.rules 的 validPlayerCard() 一致。
import { QUESTIONS, QUIZ_VERSION, scoreCard } from './playstyle.js'

export const NAME_MAX = 16
export const EMPTY_CARD = { v: QUIZ_VERSION, answers: [], name: '', level: '', hand: '', venueId: '' }

const text = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '')

// 只留下認得的欄位；不是球友卡資料就回傳 null。
export function normalizeCard(data) {
  if (!data || !Array.isArray(data.answers)) return null
  // 舊版（沒有 v）只留已經做完的卡；做到一半的題目已經換了，從頭開始。
  const legacy = data.v !== QUIZ_VERSION && Boolean(scoreCard({ answers: data.answers }))
  return {
    ...(!legacy && { v: QUIZ_VERSION }),
    answers:
      legacy || data.v === QUIZ_VERSION ? data.answers.slice(0, QUESTIONS.length) : [],
    name: text(data.name, NAME_MAX),
    level: text(data.level, 10),
    hand: text(data.hand, 10),
    venueId: text(data.venueId, 64),
  }
}

export function isComplete(card) {
  return Boolean(scoreCard(card))
}

export function isSameCard(a, b) {
  return JSON.stringify(normalizeCard(a)) === JSON.stringify(normalizeCard(b))
}
