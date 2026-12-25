import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import {
  BALANCES, BRANDS, EMPTY_GEAR, FLEXES, MAX_RACKETS, SHOE_FITS,
  addGear, filterCatalog, normalizeGear, removeGear, similarGear, updateGear,
} from './gear.js'
import { TYPES } from './playstyle.js'

const catalog = JSON.parse(readFileSync(new URL('../../public/gear.json', import.meta.url)))

test('裝備庫每筆格式一致、編號不重複、都有來源', () => {
  const items = [...catalog.rackets, ...catalog.shoes]
  assert.equal(new Set(items.map((x) => x.id)).size, items.length)
  for (const x of items) {
    assert.match(x.id, /^[a-z0-9-]{1,64}$/, x.id)
    assert.ok(BRANDS[x.brand], x.id)
    assert.ok(x.name, x.id)
    assert.match(x.source, /^https:\/\//, x.id)
  }
  for (const r of catalog.rackets) {
    assert.ok(!r.balance || BALANCES[r.balance], r.id)
    assert.ok(!r.flex || FLEXES[r.flex], r.id)
    for (const w of r.weights || []) assert.match(w, /^([2-8]U|[2-5]F)$/, r.id)
    for (const g of r.grips || []) assert.match(g, /^G[4-6]$/, r.id)
    if (r.tension) assert.match(r.tension, /^(≤)?\d{2}(–\d{2})?$/, r.id)
  }
  for (const s of catalog.shoes) for (const f of s.fits || []) assert.ok(SHOE_FITS[f], s.id)
})

test('照片只對應裝備庫裡的裝備與配色，而且都是網址', () => {
  const photos = JSON.parse(readFileSync(new URL('../../public/gear-photos.json', import.meta.url)))
  const byId = new Map([...catalog.rackets, ...catalog.shoes].map((x) => [x.id, x]))
  for (const [id, urls] of Object.entries(photos)) {
    assert.ok(byId.has(id), id)
    for (const [color, photo] of Object.entries(urls)) {
      assert.ok(color === '' || byId.get(id).colors.includes(color), `${id} ${color}`)
      assert.match(photo.src, /^https:\/\//, id)
      assert.equal(photo.box.length, 4, id)
      assert.ok(photo.box.every((n) => (photo.rot ? Math.abs(n) < 2 : n >= 0 && n <= 1)), id)
      assert.ok(photo.ratio > 0 && photo.bg > 200 && photo.bg <= 255, id)
    }
  }
})

test('不同寫法都搜尋得到同一支球拍', () => {
  for (const query of ['100zz', 'AX 100ZZ', 'astrox100zz', '天斧 100zz', 'yonex 100ZZ']) {
    const ids = filterCatalog(catalog.rackets, { query }).map((x) => x.id)
    assert.ok(ids.includes('yonex-astrox-100zz'), query)
  }
})

test('第一支球拍自動成為主武器，移除後換下一支', () => {
  const [a, b] = catalog.rackets
  let gear = addGear(addGear(EMPTY_GEAR, 'rackets', a), 'rackets', b)
  assert.equal(gear.main, a.id)
  gear = addGear(gear, 'rackets', a) // 重複加入不會多一支
  assert.equal(gear.rackets.length, 2)
  gear = removeGear(gear, 'rackets', a.id)
  assert.equal(gear.main, b.id)
  assert.equal(removeGear(gear, 'rackets', b.id).main, '')
})

test('只接受選單裡的值，數量不超過上限', () => {
  const [a] = catalog.rackets
  const gear = addGear(EMPTY_GEAR, 'rackets', a)
  const bad = updateGear(gear, 'rackets', a.id, { lbs: 99, role: '亂填', extra: 1 })
  assert.equal(bad.rackets[0].lbs, 0)
  assert.equal(bad.rackets[0].role, '')
  assert.ok(!('extra' in bad.rackets[0]))
  const many = Array.from({ length: 30 }, (_, i) => ({ id: `r${i}` }))
  assert.equal(normalizeGear({ rackets: many }).rackets.length, MAX_RACKETS)
  assert.deepEqual(normalizeGear(null), EMPTY_GEAR)
})

test('加入時可以指定配色', () => {
  const item = catalog.rackets.find((r) => r.colors?.length > 1)
  assert.equal(addGear(EMPTY_GEAR, 'rackets', item, item.colors[1]).rackets[0].color, item.colors[1])
})

test('每件裝備都找得到類似的，不含自己，規格相近時平衡必須相同', () => {
  for (const kind of ['rackets', 'shoes']) {
    for (const item of catalog[kind]) {
      const { reason, items } = similarGear(catalog[kind], item)
      assert.ok(items.length >= 2 && items.length <= 4, item.id)
      assert.ok(!items.includes(item), item.id)
      if (reason === 'spec') for (const x of items) assert.equal(x.balance, item.balance, item.id)
    }
  }
})

test('公開軍火庫的名字上限和 firestore.rules 一致', () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
  const max = read('./publicArsenal.js').match(/NAME_MAX = (\d+)/)[1]
  assert.ok(read('../../firestore.rules').includes(`data.name.size() <= ${max};`) ||
    read('../../firestore.rules').includes(`request.resource.data.name.size() <= ${max}\n`))
})

test('每件裝備都有連結預覽圖（缺的話執行 npm run previews）', () => {
  for (const { id } of [...catalog.rackets, ...catalog.shoes]) {
    assert.ok(existsSync(new URL(`../../public/gear/${id}.jpg`, import.meta.url)), id)
  }
})

test('firestore.rules 的打法代號和測驗一致', () => {
  const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8')
  assert.ok(rules.includes(`in ['', '${Object.keys(TYPES).join("', '")}']`))
})
