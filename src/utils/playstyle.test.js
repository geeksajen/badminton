import test from 'node:test'
import assert from 'node:assert/strict'
import {
  LEGACY_KEYS,
  LEVELS,
  QUESTIONS,
  TYPES,
  TYPE_KEYS,
  adviceFor,
  levelFrom,
  questionAt,
  recommendCourses,
  scoreCard,
} from './playstyle.js'

const now = '2027-01-02T10:00'
const course = (title, extra = {}) => ({
  id: title,
  title,
  max_capacity: 10,
  current_registrations: 0,
  ...extra,
})

const v2 = (answers) => ({ v: 2, answers })
const PLAY = QUESTIONS.flatMap((q, i) => (q.kind === 'play' ? [i] : []))
// 六題情境的第 n 種作答組合，其他題固定
const combo = (n, rest = {}) =>
  v2(
    QUESTIONS.map((q, i) =>
      q.kind === 'play' ? (n >> (2 * PLAY.indexOf(i))) & 3 : (rest[i] ?? 2),
    ),
  )

test('最佳搭檔兩兩成對，剋星每種剛好一個', () => {
  for (const key of TYPE_KEYS) {
    assert.equal(TYPES[TYPES[key].partner].partner, key)
    assert.notEqual(TYPES[key].partner, key)
    assert.notEqual(TYPES[key].rival, key)
  }
  assert.equal(new Set(TYPE_KEYS.map((k) => TYPES[k].rival)).size, TYPE_KEYS.length)
})

test('六題情境中，每種打法當主、當副各 4 次', () => {
  const options = PLAY.flatMap((i) => QUESTIONS[i].options)
  for (const key of TYPE_KEYS) {
    assert.equal(options.filter((o) => o.main === key).length, 4)
    assert.equal(options.filter((o) => o.sub === key).length, 4)
  }
})

test('沒答完或答案不合法時沒有結果', () => {
  for (const bad of [null, {}, v2([]), v2(Array(10).fill(9)), v2(Array(8).fill(0))]) {
    assert.equal(scoreCard(bad), null)
  }
})

test('所有情境組合：機率平均、主副不同、主打法的格數最多', () => {
  const count = Object.fromEntries(TYPE_KEYS.map((k) => [k, 0]))
  const pairs = new Set()
  const total = 4 ** PLAY.length
  for (let n = 0; n < total; n++) {
    const { type, sub, bars } = scoreCard(combo(n))
    count[type]++
    pairs.add(`${type}-${sub}`)
    assert.notEqual(type, sub)
    assert.equal(bars[type], Math.max(...Object.values(bars)))
    assert.ok(Object.values(bars).every((b) => b >= 1 && b <= 5))
  }
  for (const key of TYPE_KEYS) {
    const share = count[key] / total
    assert.ok(share > 0.15 && share < 0.19, `${key} ${(share * 100).toFixed(1)}%`)
  }
  assert.equal(pairs.size, 30)
})

test('程度以高遠球為準，另一題最多降一級，不會因此變新手', () => {
  const level = (clear, support) => levelFrom([0, clear, support])
  assert.equal(level(0, 3), '新手')
  assert.equal(level(1, 0), '初階')
  assert.equal(level(2, 2), '中階')
  assert.equal(level(2, 0), '初階')
  assert.equal(level(3, 0), '中階')
  assert.equal(level(3, 3), '進階')
  assert.equal(levelFrom([0, 1]), '')
})

test('單打的人看到單打的題目與套路', () => {
  assert.notEqual(questionAt(2, [2]).title, questionAt(2, [0]).title)
  assert.equal(questionAt(2, [2]).options.length, LEVELS.length)
  const drive = { type: 'drive', drill: 'net' }
  assert.notDeepEqual(
    adviceFor({ ...drive, singles: true }, '中階').pattern,
    adviceFor({ ...drive, singles: false }, '中階').pattern,
  )
})

test('練習依弱點決定；新手一律先練高遠球，也不談怎麼被破解', () => {
  const names = QUESTIONS.at(-1).options.map(
    (_, i) => adviceFor(scoreCard(combo(0, { 9: i })), '初階').drill.name,
  )
  assert.equal(new Set(names).size, 5)
  const rookie = adviceFor(scoreCard(combo(0)), '新手')
  assert.equal(rookie.drill.name, '高遠球')
  assert.equal(rookie.weakness, '')
})

test('舊版 8 題的卡片照舊顯示', () => {
  const old = (answers) => scoreCard({ answers })
  // 改版前程式算出來的結果
  assert.deepEqual(
    [old([2, 1, 1, 1, 0, 1, 1, 3]), old([0, 0, 2, 0, 2, 0, 0, 3])].map((r) => [r.type, r.stats[r.type]]),
    [['net', 99], ['power', 99]],
  )
  const fun = old([3, 3, 0, 0, 3, 0, 3, 0])
  assert.equal(fun.type, 'fun')
  assert.equal(fun.partner, 'wall')
  assert.deepEqual(Object.keys(fun.stats), LEGACY_KEYS)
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
