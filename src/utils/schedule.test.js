import test from 'node:test'
import assert from 'node:assert/strict'
import {
  datesInRange,
  isEnded,
  isInRange,
  scheduleText,
  taipeiNow,
  upcomingDates,
  weeklyDates,
} from './schedule.js'

const course = {
  dates: ['2026-12-26', '2027-01-02'],
  start_time: '09:00',
  end_time: '11:00',
}
const legacy = { time: '每週六 12:00-14:00' }

test('台灣時間：UTC 傍晚已是台灣隔天', () => {
  assert.equal(taipeiNow(Date.parse('2026-12-24T16:30:00Z')), '2026-12-25T00:30')
})

test('每週日期會正確跨年', () => {
  assert.deepEqual(weeklyDates('2026-12-26', 3), [
    '2026-12-26',
    '2027-01-02',
    '2027-01-09',
  ])
})

test('最後一堂下課才算結束', () => {
  assert.equal(isEnded(course, '2027-01-02T10:59'), false)
  assert.equal(isEnded(course, '2027-01-02T11:00'), true)
  assert.deepEqual(upcomingDates(course, '2026-12-26T11:00'), ['2027-01-02'])
})

test('沒填日期的舊課程不下架、不進日期篩選、保留原文字', () => {
  assert.equal(isEnded(legacy, '2030-01-01T00:00'), false)
  assert.equal(isInRange(legacy, 'weekend', '2026-12-24T09:00'), false)
  assert.equal(scheduleText(legacy, '2026-12-24T09:00'), '每週六 12:00-14:00')
})

test('這週末：平日、週六、週日都指同一個週末', () => {
  const weekend = ['2026-12-26', '2026-12-27']
  for (const day of ['21', '25', '26', '27']) {
    assert.deepEqual(datesInRange('weekend', `2026-12-${day}T09:00`), weekend)
  }
  assert.deepEqual(datesInRange('weekend', '2026-12-28T00:00')[0], '2027-01-02')
})

test('今天已下課的不算今天的課', () => {
  assert.equal(isInRange(course, 'today', '2026-12-26T10:00'), true)
  assert.equal(isInRange(course, 'today', '2026-12-26T11:00'), false)
  assert.equal(isInRange(course, 'today', '2026-12-25T10:00'), false)
})

test('時間摘要', () => {
  const now = '2026-12-24T09:00'
  assert.equal(
    scheduleText(course, now),
    '週六 09:00–11:00，12/26–2027/1/2 共 2 堂',
  )
  assert.equal(
    scheduleText({ ...course, dates: ['2026-12-26'] }, now),
    '12/26（六）09:00–11:00',
  )
})
