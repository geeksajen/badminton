import test from 'node:test'
import assert from 'node:assert/strict'
import { bookableDates, gameError, gameState, inviteText, normalizeGame, seating } from './games.js'

const at = (ms) => ({ toMillis: () => ms })
const make = (players, extra) =>
  normalizeGame('g1', {
    host_uid: 'h',
    host_name: '小明',
    place: '臺北市中山運動中心',
    date: '2026-12-27',
    start_time: '19:00',
    end_time: '21:00',
    levels: ['中階', '初階'],
    fee: 200,
    slots: 3,
    note: '',
    listed: true,
    status: 'open',
    players,
    ...extra,
  })
const now = '2026-12-25T09:00'

test('依報名先後排正取和候補，帶朋友時可以只補上一部分', () => {
  const game = make({
    c: { name: 'C', n: 1, at: at(3) },
    a: { name: 'A', n: 2, at: at(1) },
    b: { name: 'B', n: 2, at: at(2) },
  })
  const { rows, left, waiting } = seating(game)
  assert.deepEqual(rows.map((r) => [r.name, r.inside, r.waiting]), [
    ['A', 2, 0],
    ['B', 1, 1],
    ['C', 0, 1],
  ])
  assert.equal(left, 0)
  assert.equal(waiting, 2)
})

test('前面的人取消，候補自動遞補', () => {
  const game = make({ b: { name: 'B', n: 2, at: at(2) }, c: { name: 'C', n: 1, at: at(3) } })
  assert.deepEqual(seating(game).rows.map((r) => r.waiting), [0, 0])
})

test('揪團狀態', () => {
  assert.equal(gameState(make({}), now), 'open')
  assert.equal(gameState(make({ a: { name: 'A', n: 3, at: at(1) } }), now), 'full')
  assert.equal(gameState(make({}), '2026-12-27T19:00'), 'started')
  assert.equal(gameState(make({}), '2026-12-27T21:00'), 'ended')
  assert.equal(gameState(make({}, { status: 'cancelled' }), now), 'cancelled')
})

test('貼到 LINE 的文字', () => {
  assert.equal(
    inviteText(make({ a: { name: 'A', n: 1, at: at(1) } }), 'https://x.test/', now),
    '🏸 臨打揪團\n12/27（日）19:00–21:00\n地點：臺北市中山運動中心\n程度：初階、中階\n費用：每人 200 元\n還缺 2 位，點連結按 +1\nhttps://x.test/',
  )
})

test('表單檢查', () => {
  const ok = { ...make({}), fee: '0', slots: '4' }
  assert.equal(gameError(ok, now), '')
  assert.match(gameError({ ...ok, end_time: '18:00' }, now), /結束時間/)
  assert.match(gameError({ ...ok, date: '2026-12-24' }, now), /已經過了/)
  assert.match(gameError({ ...ok, date: '2027-02-01' }, now), /30 天/)
  assert.match(gameError({ ...ok, fee: '' }, now), /費用/)
  assert.match(gameError({ ...ok, slots: '1.5' }, now), /缺幾人/)
  assert.match(gameError({ ...ok, levels: [] }, now), /程度/)
  assert.equal(bookableDates(now).length, 30)
})
