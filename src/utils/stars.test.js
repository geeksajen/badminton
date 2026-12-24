import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { KITS, LIMITS, SAMPLE_STARS, cityLine, normalizeStar, printSize, splitSkills, starOfDay } from './stars.js'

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

test('名字越長字越小，不會超出球衣', () => {
  assert.equal(printSize('王'), 66)
  assert.ok(printSize('王小明') <= 66)
  assert.ok(printSize('歐陽小明') * 4 <= 196.01)
  assert.ok(printSize('Eason') > printSize('歐陽小明明'))
})

test('每天輪一位，每位都輪得到', () => {
  const stars = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  const ids = ['2027-01-01', '2027-01-02', '2027-01-03'].map((d) => starOfDay(stars, d).id)
  assert.equal(new Set(ids).size, 3)
  assert.equal(starOfDay([], '2027-01-01'), null)
})

test('範例教練的主場與球拍都存在，款式也對', () => {
  const venues = JSON.parse(read('../../public/venues.json')).venues
  const rackets = JSON.parse(read('../../public/gear.json')).rackets
  for (const s of SAMPLE_STARS) {
    assert.ok(s.sample)
    assert.ok(KITS[s.kit])
    const venue = venues.find((v) => v.id === s.venueId)
    assert.notEqual(cityLine(venue), 'TAIWAN')
    const racket = rackets.find((r) => r.id === s.racket)
    assert.ok(racket?.colors.includes(s.racketColor), s.racket)
  }
  assert.equal(cityLine(null), 'TAIWAN')
})

test('firestore.rules 的上限和前端一致', () => {
  const rules = read('../../firestore.rules')
  for (const [field, max] of [['name', LIMITS.name], ['motto', LIMITS.motto], ['cert', LIMITS.cert], ['bio', LIMITS.bio]]) {
    assert.ok(rules.includes(`star.${field}.size() <= ${max}`), field)
  }
  assert.ok(rules.includes(`shortTexts(star.honors, ${LIMITS.honors}, ${LIMITS.honor})`))
  assert.ok(rules.includes(`shortTexts(star.skills, ${LIMITS.skills}, ${LIMITS.skill})`))
  assert.ok(rules.includes(`star.years <= ${LIMITS.years}`))
})
