import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { KITS, LIMITS, REQUEST_KINDS, REQUEST_LIMITS, cityLine, dailyOrder, isPhotoUrl, mergeStars, normalizeListed, normalizeStar, parseIg, parsePhotoList, printSize, splitSkills, summarizeViews, weekNumber } from './stars.js'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')

test('空的或亂填的資料都會整理成固定欄位', () => {
  const empty = normalizeStar(null)
  assert.equal(empty.kit, 'red')
  assert.deepEqual(empty.honors, [])
  const s = normalizeStar({
    name: ' 很長很長很長很長很長很長的名字 ',
    kit: 'toString',
    style: 'constructor',
    years: 999,
    honors: ['冠軍', '', 3, 'a', 'b', 'c'],
    phone: '0912',
  })
  assert.equal(s.name.length, LIMITS.name)
  assert.equal(s.kit, 'red')
  assert.equal(s.style, '')
  assert.equal(s.years, 0)
  assert.deepEqual(s.honors, ['冠軍', 'a', 'b'])
  assert.equal('phone' in s, false)
})

test('專長可以用頓號、逗號分開', () => {
  assert.deepEqual(splitSkills('步法、殺球，雙打,  '), ['步法', '殺球', '雙打'])
  assert.deepEqual(splitSkills(undefined), [])
})

test('名字越長字越小，不會超出海報', () => {
  assert.equal(printSize('王'), 66)
  assert.ok(printSize('王小明') <= 66)
  assert.ok(printSize('歐陽小明') * 4 <= 196.01)
  assert.ok(printSize('Eason') > printSize('歐陽小明明'))
})

test('排列順序每天輪替：人數不變，每位都排得到第一排，本人公開的在前面', () => {
  const listed = Array.from({ length: 46 }, (_, i) => ({ id: `c${i}`, listed: true }))
  const own = { id: 'u1' }
  const firstRow = new Set()
  for (let i = 0; i < 46; i++) {
    const day = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10)
    const order = dailyOrder([...listed, own], day)
    assert.equal(order[0], own)
    assert.equal(new Set(order).size, 47)
    order.slice(1, 5).forEach((s) => firstRow.add(s.id))
  }
  assert.equal(firstRow.size, 46)
  assert.deepEqual(dailyOrder([], '2027-01-01'), [])
})

test('瀏覽人數以台灣時間的週一 00:00 換週', () => {
  const at = (t) => weekNumber(Date.parse(t))
  assert.equal(at('2026-12-21T00:00+08:00'), at('2026-12-27T23:59+08:00'))
  assert.equal(at('2026-12-28T00:00+08:00'), at('2026-12-27T23:59+08:00') + 1)
  const w = 100
  assert.deepEqual(summarizeViews([{ week: 98, count: 5 }, { week: 100, count: 3 }], w), { now: 3, last: 0, total: 8 })
  assert.ok(read('../../firestore.rules').includes(`toMillis() + ${(8 + 72) * 3600000}) / ${7 * 86400000}`))
})

test('公開網頁整理的教練：有來源、編號不重複、沒有聯絡方式、內容不會被截斷', () => {
  const raw = read('../../public/coaches.json')
  const { coaches } = JSON.parse(raw)
  const venues = JSON.parse(read('../../public/venues.json')).venues
  assert.equal(new Set(coaches.map((c) => c.id)).size, coaches.length)
  assert.doesNotMatch(raw, /09\d{2}|@|電話|LINE/)
  for (const c of coaches) {
    assert.match(c.id, /^c\d{3}$/)
    assert.match(c.source, /^https:\/\//, c.name)
    assert.ok(c.sourceName && c.place && c.bio, c.name)
    assert.ok(KITS[c.kit], c.name)
    assert.notEqual(cityLine(null, c.city), 'TAIWAN', c.name)
    if (c.venueId) assert.equal(venues.find((v) => v.id === c.venueId)?.city, c.city, c.name)
    const s = normalizeListed(c)
    assert.equal(s.listed, true)
    for (const k of Object.keys(c)) assert.deepEqual(s[k], c[k], `${c.name} ${k}`)
  }
  assert.equal(cityLine(null), 'TAIWAN')
})

test('IG 帳號、連結都整理成帳號名稱', () => {
  assert.equal(parseIg('@coach.lin_1'), 'coach.lin_1')
  assert.equal(parseIg('https://www.instagram.com/coach.lin/?hl=zh-tw'), 'coach.lin')
  assert.equal(parseIg('instagram.com/abc'), 'abc')
  for (const bad of ['', null, '林教練', 'https://facebook.com/abc', 'javascript:alert(1)']) {
    assert.equal(parseIg(bad), '', String(bad))
  }
})

test('批次貼上頭像連結：壞掉的行會被挑出來', () => {
  const known = (id) => id === 'c001' || id === 'c002'
  const { entries, bad } = parsePhotoList(
    'c001 https://a.tw/1.jpg\n\nc999 https://a.tw/2.jpg\nc002 http://a.tw/3.jpg\nc002\thttps://a.tw/4.jpg',
    known,
  )
  assert.deepEqual(entries, [
    { id: 'c001', url: 'https://a.tw/1.jpg' },
    { id: 'c002', url: 'https://a.tw/4.jpg' },
  ])
  assert.deepEqual(bad, [3, 4])
  assert.equal(isPhotoUrl('javascript:alert(1)'), false)
})

test('教練資料檔裡沒有頭像連結', () => {
  assert.doesNotMatch(read('../../public/coaches.json'), /\.(jpe?g|png|webp)|photo|avatar/i)
})

test('下架的不顯示；本人公開的排前面', () => {
  const own = { ...normalizeStar({ name: '甲' }), id: 'u1' }
  const a = normalizeListed({ id: 'c001', name: '乙', honors: ['x', 'y'] })
  const b = normalizeListed({ id: 'c002', name: '丙' })
  const ids = (list) => list.map((s) => s.id)
  assert.deepEqual(ids(mergeStars([own], [a, b], ['c001'])), ['u1', 'c002'])
})

test('firestore.rules 的上限和前端一致', () => {
  const rules = read('../../firestore.rules')
  for (const [field, max] of [['name', LIMITS.name], ['motto', LIMITS.motto], ['cert', LIMITS.cert], ['bio', LIMITS.bio]]) {
    assert.ok(rules.includes(`star.${field}.size() <= ${max}`), field)
  }
  assert.ok(rules.includes(`shortTexts(star.honors, ${LIMITS.honors}, ${LIMITS.honor})`))
  assert.ok(rules.includes(`shortTexts(star.skills, ${LIMITS.skills}, ${LIMITS.skill})`))
  assert.ok(rules.includes(`r.message.size() <= ${REQUEST_LIMITS.message}`))
  assert.ok(rules.includes(`r.contact.size() <= ${REQUEST_LIMITS.contact}`))
  assert.ok(rules.includes(`['${Object.keys(REQUEST_KINDS).join("', '")}']`))
  assert.ok(rules.includes(`star.years <= ${LIMITS.years}`))
})
