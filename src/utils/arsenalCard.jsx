// 用 canvas 畫「我的軍火庫」分享圖（1080×1350，IG 4:5 貼文尺寸）。
// 圖片存出去就收不回來，所以一律用自己畫的插圖，不放品牌官網照片。
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import qrcode from 'qrcode-generator'
import { RacketArt, ShoeArt } from '../components/GearDrawing'
import { BRANDS } from './gear'
import { TYPES } from './playstyle'

const W = 1080
const H = 1350
const M = 64
const DISPLAY = '"Dela Gothic One"'
const SANS = '"PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif'
const RACKET = { ratio: 84 / 316, Art: RacketArt }
const SHOE = { ratio: 178 / 90, Art: ShoeArt }

// 把 React 插圖轉成可以畫進 canvas 的圖。
async function toImage({ Art, ratio }, color) {
  const box = document.createElement('div')
  const root = createRoot(box)
  flushSync(() => root.render(<Art color={color} />))
  const svg = box.querySelector('svg')
  const height = ratio < 1 ? 1000 : 400
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  svg.setAttribute('width', Math.round(height * ratio))
  svg.setAttribute('height', height)
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.outerHTML)}`
  root.unmount()
  const img = new Image()
  img.src = src
  await img.decode()
  return img
}

function fit(ctx, text, maxWidth, size, min, font) {
  let s = size
  ctx.font = font(s)
  while (ctx.measureText(text).width > maxWidth && s > min) ctx.font = font((s -= 2))
  let out = text
  while (ctx.measureText(out).width > maxWidth && out.length > 1) {
    out = `${[...out.replace(/…$/, '')].slice(0, -1).join('')}…`
  }
  return out
}

const sans = (weight) => (s) => `${weight} ${s}px ${SANS}`

// 型號依空格折成最多兩行。
function twoLines(ctx, text, maxWidth) {
  const words = text.split(' ')
  let first = words.shift()
  while (words.length && ctx.measureText(`${first} ${words[0]}`).width <= maxWidth) {
    first += ` ${words.shift()}`
  }
  return [first, words.join(' ')].filter(Boolean)
}

function drawQr(ctx, text, x, y, size) {
  const qr = qrcode(0, 'L')
  qr.addData(text)
  qr.make()
  const n = qr.getModuleCount()
  const cell = Math.floor(size / (n + 6))
  const offset = Math.round((size - cell * n) / 2)
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.roundRect(x, y, size, size, 14)
  ctx.fill()
  ctx.fillStyle = '#0f172a'
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) ctx.fillRect(x + offset + c * cell, y + offset + r * cell, cell, cell)
    }
  }
}

// 場地墊：球場綠加白線，裝備像擺在場上。
function drawFloor(ctx) {
  ctx.fillStyle = '#0d5a45'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#11694f'
  ctx.fillRect(0, 300, W, 830)
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.fillRect(0, 300, W, 6)
  ctx.fillRect(0, 1124, W, 6)
}

// data：{ name, style, gear, byId, url, isPublic }；style 是打法代號，可留空；沒開公開頁時，QR 碼連到裝備庫
export async function renderArsenalCard({ name, style, gear, byId, url, isPublic }) {
  const main = gear.rackets.find((r) => r.id === gear.main)
  const others = gear.rackets.filter((r) => r !== main)
  const [mainImg, otherImgs, shoeImgs] = await Promise.all([
    main && toImage(RACKET, main.color),
    Promise.all(others.map((r) => toImage(RACKET, r.color))),
    Promise.all(gear.shoes.map((s) => toImage(SHOE, s.color))),
    document.fonts.load(`40px ${DISPLAY}`, '軍火庫').catch(() => {}),
  ])

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  const titleOf = (x) => byId.get(x.id)?.name || '已下架的裝備'
  drawFloor(ctx)

  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#fff'
  if (name) ctx.fillText(fit(ctx, `${name}的`, W - M * 2, 58, 40, sans(800)), M, 122)
  const type = TYPES[style]
  ctx.font = `${!name && type ? 100 : 136}px ${DISPLAY}, ${SANS}`
  ctx.fillText(name ? '軍火庫' : '我的軍火庫', M - 6, name || type ? 262 : 222)
  if (type) {
    ctx.textAlign = 'right'
    ctx.fillText(fit(ctx, type.motto, 430, 28, 20, sans(600)), W - M, 168)
    ctx.fillStyle = '#ffd84a'
    ctx.font = `92px ${DISPLAY}, ${SANS}`
    ctx.fillText(type.name, W - M, 262)
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'left'
  }

  // 場上：左邊是主武器，右邊其他球拍，下面一排球鞋
  const top = 336
  const bottom = 1100
  const shoeH = shoeImgs.length ? (shoeImgs.length > 4 ? 210 : 170) : 0
  const racketBottom = bottom - (shoeH ? shoeH + 24 : 0)

  if (main) {
    const h = racketBottom - top - 96
    const w = h * RACKET.ratio
    const area = others.length ? 330 : W - M * 2
    const cx = M + area / 2
    // 只有一支時斜放，撐滿畫面
    ctx.save()
    ctx.translate(cx, top + h / 2)
    if (!others.length) ctx.rotate(0.5)
    ctx.drawImage(mainImg, -w / 2, -h / 2, w, h)
    ctx.restore()
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffd84a'
    ctx.fillText(fit(ctx, titleOf(main), area, 38, 24, sans(800)), cx, racketBottom - 48)
    ctx.fillStyle = '#fff'
    const facts = [BRANDS[byId.get(main.id)?.brand], '主武器', main.lbs > 0 && `${main.lbs} 磅`]
    ctx.fillText(
      fit(ctx, facts.filter(Boolean).join('　'), area, 28, 20, sans(600)), cx, racketBottom - 8,
    )
  }

  if (others.length) {
    const left = M + 350
    const area = W - M - left
    const cols = others.length <= 4 ? others.length : Math.ceil(others.length / 2)
    const rowCount = Math.ceil(others.length / cols)
    const cell = Math.min(area / cols, 210)
    const rowH = (racketBottom - top) / rowCount
    const x0 = left + (area - cell * cols) / 2
    const size = cell >= 150 ? 26 : cell >= 125 ? 22 : 19
    const label = size * 1.25 * 2 + 14
    const h = Math.min(rowH - label - 20, (cell * 0.86) / RACKET.ratio)
    const w = h * RACKET.ratio
    others.forEach((r, i) => {
      const row = Math.floor(i / cols)
      const inRow = Math.min(cols, others.length - row * cols)
      const cx = x0 + ((cols - inRow) * cell) / 2 + cell * ((i % cols) + 0.5)
      const y = top + rowH * row + (rowH - label - h) / 2
      ctx.drawImage(otherImgs[i], cx - w / 2, y, w, h)
      ctx.fillStyle = '#fff'
      ctx.textAlign = 'center'
      ctx.font = sans(700)(size)
      twoLines(ctx, titleOf(r), cell - 10).forEach((line, n) => {
        ctx.fillText(fit(ctx, line, cell - 10, size, 13, sans(700)), cx, y + h + size + 10 + n * size * 1.25)
      })
    })
  }

  if (shoeImgs.length) {
    const cols = shoeImgs.length > 4 ? 4 : shoeImgs.length
    const rowCount = Math.ceil(shoeImgs.length / cols)
    const cell = (W - M * 2) / Math.max(cols, 3)
    const h = rowCount === 2 ? 66 : 112
    const w = h * SHOE.ratio
    gear.shoes.forEach((s, i) => {
      const row = Math.floor(i / cols)
      const inRow = Math.min(cols, shoeImgs.length - row * cols)
      const cx = W / 2 + ((i % cols) - (inRow - 1) / 2) * cell
      const y = bottom - shoeH + row * 108
      ctx.drawImage(shoeImgs[i], cx - w / 2, y, w, h)
      ctx.fillStyle = '#fff'
      ctx.textAlign = 'center'
      ctx.fillText(
        fit(ctx, titleOf(s).replace(/ \(.*\)$/, ''), cell - 16, rowCount === 2 ? 22 : 26, 15, sans(700)), cx, y + h + 32,
      )
    })
  }

  const qr = 188
  ctx.textAlign = 'left'
  ctx.fillStyle = '#fff'
  const count = [
    gear.rackets.length && `${gear.rackets.length} 支球拍`,
    gear.shoes.length && `${gear.shoes.length} 雙球鞋`,
  ]
  ctx.font = sans(800)(44)
  ctx.fillText(count.filter(Boolean).join('、'), M, 1226)
  ctx.font = sans(600)(30)
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.fillText(isPublic ? '掃碼看完整裝備，也排出你的軍火庫' : '掃碼排出你自己的軍火庫', M, 1276)
  drawQr(ctx, url, W - M - qr, 1146, qr)

  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png')
  })
}
