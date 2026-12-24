// 建置時替每件裝備產生 gear/{id}.html。LINE、FB 讀這裡的預覽圖文，
// 人點進來則轉到單品介紹頁。預覽圖由 scripts/gear-previews.mjs 產生。
import { readFileSync } from 'node:fs'
import { BRANDS, specLine } from '../src/utils/gear.js'

const SITE = 'https://geeksajen.github.io/badminton/'
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

export function gearPage(item, kind) {
  const title = esc(`${BRANDS[item.brand]} ${item.name}`)
  const spec = specLine(item, kind)
  const desc = esc(
    `${spec ? `${spec}。` : ''}看配色、規格和類似的${kind === 'rackets' ? '球拍' : '球鞋'}，收進自己的軍火庫。`,
  )
  const path = `#/arsenal/gear/${item.id}`
  return `<!doctype html>
<html lang="zh-Hant">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}｜羽球主場</title>
    <meta name="description" content="${desc}" />
    <meta property="og:site_name" content="羽球主場" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${desc}" />
    <meta property="og:url" content="${SITE}gear/${item.id}.html" />
    <meta property="og:image" content="${SITE}gear/${item.id}.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" type="image/svg+xml" href="../favicon.svg" />
    <script>location.replace('../${path}')</script>
  </head>
  <body>
    <p><a href="../${path}">${title}</a></p>
  </body>
</html>
`
}

export default function gearPages() {
  return {
    name: 'gear-pages',
    apply: 'build',
    generateBundle() {
      const catalog = JSON.parse(readFileSync(new URL('../public/gear.json', import.meta.url)))
      for (const kind of ['rackets', 'shoes']) {
        for (const item of catalog[kind]) {
          this.emitFile({
            type: 'asset',
            fileName: `gear/${item.id}.html`,
            source: gearPage(item, kind),
          })
        }
      }
    },
  }
}
