import test from 'node:test'
import assert from 'node:assert/strict'
import { QUESTIONS, TYPES, TYPE_KEYS, recommendCourses, scoreQuiz } from './playstyle.js'

const now = '2027-01-02T10:00'
const course = (title, extra = {}) => ({
  id: title,
  title,
  max_capacity: 10,
  current_registrations: 0,
  ...extra,
})

test('最佳搭檔兩兩成對', () => {
  for (const key of TYPE_KEYS) {
    assert.equal(TYPES[TYPES[key].partner].partner, key)
    assert.notEqual(TYPES[key].partner, key)
  }
})

test('沒答完或答案不合法時沒有結果', () => {
  assert.equal(scoreQuiz([]), null)
  assert.equal(scoreQuiz(null), null)
  assert.equal(scoreQuiz(Array(8).fill(9)), null)
})

test('一直選某種打法，結果就是那種打法', () => {
  for (const key of TYPE_KEYS) {
    const answers = QUESTIONS.map((q) =>
      Math.max(0, q.options.findIndex((o) => o.main === key)),
    )
    assert.equal(scoreQuiz(answers).type, key)
  }
})

test('所有作答組合中，六種打法的機率不會差太多', () => {
  const count = Object.fromEntries(TYPE_KEYS.map((k) => [k, 0]))
  const total = 4 ** QUESTIONS.length
  for (let n = 0; n < total; n++) {
    const { type, stats } = scoreQuiz(QUESTIONS.map((_, i) => (n >> (2 * i)) & 3))
    count[type]++
    assert.ok(stats[type] === Math.max(...Object.values(stats)))
    assert.ok(stats[type] <= 99)
  }
  for (const key of TYPE_KEYS) {
    const share = count[key] / total
    assert.ok(share > 0.1 && share < 0.25, `${key} ${(share * 100).toFixed(1)}%`)
  }
})

test('課程推薦：程度相符優先，不推薦別的程度、額滿或已結束的課', () => {
  const picks = recommendCourses(
    [
      course('中正館練球'),
      course('進階戰術班'),
      course('週六初階班'),
      course('初階額滿班', { current_registrations: 10 }),
      course('初階舊班', { dates: ['2026-12-01'], start_time: '09:00', end_time: '11:00' }),
    ],
    { type: 'power', level: '新手', now },
  )
  assert.deepEqual(picks.map((p) => p.course.title), ['週六初階班', '中正館練球'])
  assert.deepEqual(picks[0].reasons, ['適合新手'])
})

test('課程推薦：常去的球館會加分並寫出理由', () => {
  const picks = recommendCourses([course('A'), course('B', { location: 'x' })], {
    type: 'net',
    venueId: 'v1',
    venueIdOf: (c) => (c.location ? 'v1' : null),
    now,
  })
  assert.equal(picks[0].course.title, 'B')
  assert.deepEqual(picks[0].reasons, ['在你常去的球館'])
})
