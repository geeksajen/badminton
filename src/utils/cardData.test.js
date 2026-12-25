import test from 'node:test'
import assert from 'node:assert/strict'
import { EMPTY_CARD, isComplete, isSameCard, normalizeCard } from './cardData.js'

const done = { ...EMPTY_CARD, answers: [0, 1, 2, 3, 0, 1, 2, 3, 0, 4], name: '小安' }

test('不是球友卡的資料一律回傳 null', () => {
  for (const bad of [null, undefined, 'x', {}, { answers: 'x' }]) {
    assert.equal(normalizeCard(bad), null)
  }
})

test('只留認得的欄位，長度不超過規則上限', () => {
  const card = normalizeCard({ ...done, name: '名'.repeat(50), level: 3, extra: 1 })
  assert.deepEqual(Object.keys(card).sort(), Object.keys(EMPTY_CARD).sort())
  assert.equal(card.name.length, 16)
  assert.equal(card.level, '')
})

test('舊版做完的卡原樣保留，做到一半的從頭開始', () => {
  const { v, ...old } = { ...done, answers: [0, 1, 2, 3, 0, 1, 2, 3] }
  assert.equal(v, 2)
  assert.deepEqual(normalizeCard(old), old)
  assert.equal(isComplete(old), true)
  assert.deepEqual(normalizeCard({ ...old, answers: [0, 1] }), { ...done, answers: [] })
})

test('新版答到第 8 題還不算完成', () => {
  assert.equal(isComplete({ ...done, answers: done.answers.slice(0, 8) }), false)
})

test('答完 10 題才算完成', () => {
  assert.equal(isComplete(done), true)
  assert.equal(isComplete({ ...done, answers: [0, 1] }), false)
  assert.equal(isComplete(null), false)
})

test('比較卡片時不受欄位順序影響', () => {
  assert.equal(isSameCard(done, Object.fromEntries(Object.entries(done).reverse())), true)
  assert.equal(isSameCard(done, { ...done, name: '阿明' }), false)
})
