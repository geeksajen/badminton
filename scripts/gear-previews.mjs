// 產生單品連結的預覽圖 public/gear/{id}.jpg（1200×630），貼到 LINE、FB 時顯示。
// 新增裝備、改名、改配色或改規格後執行：npm run previews（只補缺的；加 --all 全部重畫）
// 用的是自己畫的插圖，不放品牌官網照片。需要能連到 Google Fonts。
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync } from 'node:fs'
import { chromium } from 'playwright'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { BRANDS, specLine } from '../src/utils/gear.js'

const root = new URL('../', import.meta.url)
const out = new URL('public/gear/', root)
const catalog = JSON.parse(readFileSync(new URL('public/gear.json', root)))
const font = readFileSync(new URL('src/assets/fonts/dela-gothic-subset.woff2', root)).toString('base64')
const all = process.argv.includes('--all')
mkdirSync(out, { recursive: true })

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', optimizeDeps: { noDiscovery: true } })
const { RacketArt, ShoeArt } = await vite.ssrLoadModule('/src/components/GearDrawing.jsx')

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const css = `
@font-face { font-family: Dela; src: url(data:font/woff2;base64,${font}) }
* { margin: 0; box-sizing: border-box }
body { width: 1200px; height: 630px; overflow: hidden; position: relative; background: #0d5a45;
  color: #fff; font-family: 'Noto Sans TC', sans-serif }
.floor { position: absolute; inset: 0 0 118px; background: #11694f; border-bottom: 5px solid #ffffff8c }
.art { position: absolute; display: flex; justify-content: center }
.art svg { height: 100%; width: auto }
.racket { left: 170px; top: -6px; height: 700px; width: 186px; transform: rotate(32deg) }
.shoe { left: 56px; top: 126px; height: 262px; width: 518px }
.text { position: absolute; left: 610px; right: 56px; top: 0; height: 512px; display: flex;
  flex-direction: column; justify-content: center }
.brand { font-size: 34px; font-weight: 700; color: #ffd84a }
h1 { margin-top: 8px; line-height: 1.08; font-weight: 900; overflow-wrap: break-word; text-wrap: balance }
.spec { margin-top: 22px; font-size: 34px; font-weight: 500; line-height: 1.4 }
.site { position: absolute; left: 610px; bottom: 30px; font: 40px/1.4 Dela }
.more { position: absolute; right: 56px; bottom: 36px; font-size: 28px; font-weight: 500 }`

const items = [
  ...catalog.rackets.map((item) => ['rackets', item]),
  ...catalog.shoes.map((item) => ['shoes', item]),
]
const page_ = (kind, item) => {
  const isRacket = kind === 'rackets'
  const longest = Math.max(...item.name.split(' ').map((w) => w.length))
  const size = Math.min(84, Math.floor(534 / (longest * 0.72)), item.name.length > 24 ? 62 : 84)
  return `<div class="floor"></div>
<div class="art ${isRacket ? 'racket' : 'shoe'}">${renderToStaticMarkup(
    createElement(isRacket ? RacketArt : ShoeArt, { color: item.colors?.[0] }),
  )}</div>
<div class="text"><p class="brand">${BRANDS[item.brand]}</p>
<h1 style="font-size:${size}px">${esc(item.name)}</h1><p class="spec">${esc(specLine(item, kind))}</p></div>
<p class="site">羽球主場</p><p class="more">看規格和類似${isRacket ? '球拍' : '球鞋'}</p>`
}

// 公開軍火庫（arsenal.html）共用的預覽圖
const arsenalPage = `<div class="floor"></div>
${['KURENAI', 'BLACK/GOLD', 'WHITE/BLUE', 'LIGHTNING YELLOW', 'EMERALD/WHITE']
  .map(
    (color, i) =>
      `<div class="art" style="left:${40 + i * 104}px;top:34px;height:440px;width:117px">${renderToStaticMarkup(createElement(RacketArt, { color }))}</div>`,
  )
  .join('')}
<div class="text" style="left:630px;right:40px"><p class="brand">我的球拍，我的球鞋</p>
<h1 style="font:150px/1.2 Dela">軍火庫</h1><p class="spec">看看球友帶什麼上場</p></div>
<p class="site" style="left:630px">羽球主場</p>`

const ids = new Set(items.map(([, item]) => item.id))
for (const file of readdirSync(out)) if (!ids.has(file.replace(/\.jpg$/, ''))) unlinkSync(new URL(file, out))

const todo = items.filter(([, item]) => all || !existsSync(new URL(`${item.id}.jpg`, out)))
const proxy = process.env.HTTPS_PROXY && { server: process.env.HTTPS_PROXY }
const browser = await chromium.launch({
  proxy,
  executablePath: process.env.CHROMIUM_PATH, // 沒設就用 Playwright 自己的瀏覽器
})
const context = await browser.newContext({
  viewport: { width: 1200, height: 630 },
  ignoreHTTPSErrors: Boolean(proxy),
})
const queue = [...todo]
await Promise.all(
  Array.from({ length: 4 }, async () => {
    const page = await context.newPage()
    await page.setContent(
      `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@500;700;900&display=block">
<style>${css}</style><body></body>`,
      { waitUntil: 'networkidle' },
    )
    while (queue.length) {
      const [kind, item] = queue.shift()
      await page.evaluate(async (html) => {
        document.body.innerHTML = html
        document.body.offsetHeight
        await document.fonts.ready
      }, page_(kind, item))
      await page.screenshot({
        path: new URL(`${item.id}.jpg`, out).pathname,
        type: 'jpeg',
        quality: 60,
      })
    }
  }),
)
if (todo.length) {
  const page = context.pages()[0]
  await page.evaluate(async (html) => {
    document.body.innerHTML = html
    document.body.offsetHeight
    await document.fonts.ready
  }, arsenalPage)
  const path = new URL('public/arsenal-preview.jpg', root).pathname
  await page.screenshot({ path, type: 'jpeg', quality: 80 })
}
await browser.close()
await vite.close()
console.log(`畫了 ${todo.length} 張，共 ${items.length} 件`)
