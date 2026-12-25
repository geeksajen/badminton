import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { distanceKm, sortVenues, telUrl } from './venues.js'

const data = JSON.parse(
  readFileSync(new URL('../../public/venues.json', import.meta.url), 'utf8'),
)

test('距離：台北車站到板橋車站約 7 公里', () => {
  const km = distanceKm({ lat: 25.0478, lng: 121.517 }, { lat: 25.0143, lng: 121.4637 })
  assert.ok(km > 6 && km < 7.5, String(km))
})

test('排序：近的在前、整修中的最後、沒座標的不顯示距離', () => {
  const districts = [{ city: 'A', name: 'x', lat: 25, lng: 121.01 }]
  const venues = [
    { id: 'far', lat: 25.2, lng: 121 },
    { id: 'closed', lat: 25, lng: 121, closed: true },
    { id: 'nopin', city: 'A', district: 'x' },
    { id: 'near', lat: 25.001, lng: 121 },
  ]
  const list = sortVenues(venues, {
    origin: { lat: 25, lng: 121 },
    districts,
    countOf: () => 0,
  })
  assert.deepEqual(list.map((r) => r.venue.id), ['near', 'nopin', 'far', 'closed'])
  assert.equal(list[1].km, null)
})

test('沒有起點時，有課程的球館在前', () => {
  const list = sortVenues([{ id: 'a' }, { id: 'b' }], {
    origin: null,
    districts: [],
    countOf: (v) => (v.id === 'b' ? 2 : 0),
  })
  assert.deepEqual(list.map((r) => r.venue.id), ['b', 'a'])
})

test('電話：分機會接在後面', () => {
  assert.equal(telUrl('02-29686911#384'), 'tel:0229686911,384')
})

test('每個球館都找得到所在行政區', () => {
  const keys = new Set(data.districts.map((d) => d.city + d.name))
  assert.deepEqual(data.venues.filter((v) => !keys.has(v.city + v.district)), [])
})
