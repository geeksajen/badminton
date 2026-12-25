// 用 canvas 畫球友卡（1080×1350，IG 4:5 貼文尺寸）。
// 上半部是照實際尺寸投影的羽球場，畫出每種打法的球路。
import qrcode from 'qrcode-generator'
import { LEGACY_KEYS, LEVELS, TYPES, TYPE_KEYS } from './playstyle.js'

export const CARD_W = 1080
export const CARD_H = 1350

// 每種打法一塊場地顏色：mat 場內、edge 場外與卡片底色、shot 球路。
export const THEMES = {
  power: { mat: '#c93a1e', edge: '#8f2412', shot: '#ffd84a' },
  net: { mat: '#5b35a8', edge: '#3a2075', shot: '#7ff0c4' },
  speed: { mat: '#1467d6', edge: '#0b4497', shot: '#ffe14a' },
  wall: { mat: '#0f7a55', edge: '#07513a', shot: '#ffc04d' },
  brain: { mat: '#23506f', edge: '#12324a', shot: '#6fe0ff' },
  drive: { mat: '#434a54', edge: '#1f2329', shot: '#c9f23f' },
  fun: { mat: '#d63d74', edge: '#9c2350', shot: '#ffe45c' },
}

const DISPLAY = '"Dela Gothic One"'
const SANS = '"PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif'

// ── 球場投影 ────────────────────────────────────────────────
// 座標單位是公尺：x 左右（0 為中線）、y 由近到遠（球網在 6.7）、z 高度。
const HALF_W = 3.05
const LENGTH = 13.4
const NET_Y = 6.7
const NET_H = 1.55

function makeCamera(cx, cy, scale) {
  const pos = [2.6, -6.2, 7.6]
  const yaw = 0.2
  const pitch = 0.6
  const [sy, cyaw, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)]
  const raw = ([x, y, z]) => {
    const dx = x - pos[0]
    const dy = y - pos[1]
    const dz = z - pos[2]
    const rx = dx * cyaw + dy * sy
    const ry = -dx * sy + dy * cyaw
    const depth = ry * cp - dz * sp
    const up = ry * sp + dz * cp
    return [rx / depth, -up / depth]
  }
  const center = raw([0, NET_Y - 0.6, 0])
  return (p) => {
    const [u, v] = raw(p)
    return [cx + (u - center[0]) * scale, cy + (v - center[1]) * scale]
  }
}

function polygon(ctx, cam, points) {
  ctx.beginPath()
  points.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...cam(p)))
  ctx.closePath()
}

// 場地線實際寬 4 公分；這裡加粗，縮圖才看得清楚。
function courtLine(ctx, cam, x1, y1, x2, y2) {
  const w = 0.045
  const vertical = x1 === x2
  polygon(
    ctx,
    cam,
    vertical
      ? [[x1 - w, y1, 0], [x1 + w, y1, 0], [x1 + w, y2, 0], [x1 - w, y2, 0]]
      : [[x1, y1 - w, 0], [x2, y1 - w, 0], [x2, y1 + w, 0], [x1, y1 + w, 0]],
  )
  ctx.fill()
}

function drawCourt(ctx, cam, theme) {
  polygon(ctx, cam, [
    [-HALF_W, 0, 0],
    [HALF_W, 0, 0],
    [HALF_W, LENGTH, 0],
    [-HALF_W, LENGTH, 0],
  ])
  ctx.fillStyle = theme.mat
  ctx.fill()

  ctx.fillStyle = 'rgba(255,255,255,0.88)'
  for (const x of [-HALF_W, -HALF_W + 0.46, HALF_W - 0.46, HALF_W]) {
    courtLine(ctx, cam, x, 0, x, LENGTH)
  }
  for (const y of [0, 0.76, NET_Y - 1.98, NET_Y + 1.98, LENGTH - 0.76, LENGTH]) {
    courtLine(ctx, cam, -HALF_W, y, HALF_W, y)
  }
  courtLine(ctx, cam, 0, 0, 0, NET_Y - 1.98)
  courtLine(ctx, cam, 0, NET_Y + 1.98, 0, LENGTH)
}

function drawNet(ctx, cam) {
  ctx.save()
  ctx.lineWidth = 1.5
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'
  ctx.beginPath()
  for (let i = 0; i <= 40; i++) {
    const x = -HALF_W + (i / 40) * HALF_W * 2
    ctx.moveTo(...cam([x, NET_Y, 0.79]))
    ctx.lineTo(...cam([x, NET_Y, NET_H]))
  }
  for (let i = 0; i <= 5; i++) {
    const z = 0.79 + (i / 5) * (NET_H - 0.79)
    ctx.moveTo(...cam([-HALF_W, NET_Y, z]))
    ctx.lineTo(...cam([HALF_W, NET_Y, z]))
  }
  ctx.stroke()
  // 白色網帶與網柱
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 7
  ctx.beginPath()
  ctx.moveTo(...cam([-HALF_W, NET_Y, NET_H]))
  ctx.lineTo(...cam([HALF_W, NET_Y, NET_H]))
  for (const x of [-HALF_W, HALF_W]) {
    ctx.moveTo(...cam([x, NET_Y, 0]))
    ctx.lineTo(...cam([x, NET_Y, NET_H]))
  }
  ctx.stroke()
  ctx.restore()
}

// ── 球路 ────────────────────────────────────────────────────
function shuttle(ctx, x, y, angle, size) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(size / 40, size / 40)
  // 羽毛裙（朝後張開）
  ctx.beginPath()
  ctx.moveTo(-6, -9)
  ctx.lineTo(-52, -27)
  ctx.quadraticCurveTo(-60, 0, -52, 27)
  ctx.lineTo(-6, 9)
  ctx.closePath()
  ctx.fillStyle = '#fff'
  ctx.fill()
  ctx.strokeStyle = 'rgba(15,23,42,0.35)'
  ctx.lineWidth = 2
  ctx.beginPath()
  for (const s of [-16, -5, 5, 16]) {
    ctx.moveTo(-8, s * 0.4)
    ctx.lineTo(-54, s)
  }
  ctx.moveTo(-28, -17)
  ctx.lineTo(-28, 17)
  ctx.stroke()
  // 球頭
  ctx.beginPath()
  ctx.arc(-2, 0, 11, -Math.PI / 2, Math.PI / 2)
  ctx.lineTo(-8, 11)
  ctx.lineTo(-8, -11)
  ctx.closePath()
  ctx.fillStyle = '#f1f5f9'
  ctx.fill()
  ctx.fillStyle = '#dc2626'
  ctx.fillRect(-9, -11, 5, 22)
  ctx.restore()
}

// 從 from 到 to 的拋物線；lift 是比直線多出的高度。
function arcPoints(from, to, lift, steps = 48) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps
    return [0, 1, 2].map(
      (k) => from[k] + (to[k] - from[k]) * t + (k === 2 ? 4 * lift * t * (1 - t) : 0),
    )
  })
}

// 由細到粗的球路，讓人看得出方向。
function trail(ctx, cam, points, color, width, { dash = false } = {}) {
  const pts = points.map(cam)
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineCap = dash ? 'butt' : 'round'
  for (let i = 1; i < pts.length; i++) {
    if (dash && i % 4 >= 2) continue
    const t = i / (pts.length - 1)
    ctx.globalAlpha = 0.25 + 0.75 * t
    ctx.lineWidth = width * (0.25 + 0.75 * t)
    ctx.beginPath()
    ctx.moveTo(...pts[i - 1])
    ctx.lineTo(...pts[i])
    ctx.stroke()
  }
  ctx.restore()
  return pts
}

function endShuttle(ctx, pts, size) {
  const [x, y] = pts[pts.length - 1]
  const [px, py] = pts[pts.length - 4]
  shuttle(ctx, x, y, Math.atan2(y - py, x - px), size)
}

function spot(ctx, cam, x, y, r, color, fill = false) {
  ctx.beginPath()
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2
    ctx[i ? 'lineTo' : 'moveTo'](...cam([x + Math.cos(a) * r, y + Math.sin(a) * r, 0]))
  }
  ctx.closePath()
  if (fill) {
    ctx.fillStyle = color
    ctx.fill()
  } else {
    ctx.strokeStyle = color
    ctx.lineWidth = 5
    ctx.stroke()
  }
}

const SCENES = {
  // 後場起跳，三條直線往下砸
  power(ctx, cam, c) {
    const from = [0.7, 1.0, 2.2]
    const targets = [[-2.3, 9.4, 0], [2.4, 8.7, 0], [0.1, 11.2, 0]]
    targets.forEach(([x, y], i) => {
      spot(ctx, cam, x, y, 0.42, c.shot)
      const pts = trail(ctx, cam, arcPoints(from, [x, y, 0], 0.15), c.shot, i === 2 ? 26 : 15)
      endShuttle(ctx, pts, i === 2 ? 58 : 40)
    })
  },
  // 貼著網翻過去的小球
  net(ctx, cam, c) {
    const shots = [
      [[-1.4, 5.5, 0.9], [-2.3, 7.6, 0], 0.95, 40],
      [[0.2, 5.2, 0.8], [0.3, 7.8, 0], 1.15, 58],
      [[1.1, 5.6, 0.9], [-0.9, 8.3, 0], 1.0, 40],
      [[2.1, 5.7, 1.0], [2.6, 7.5, 0], 0.9, 40],
    ]
    for (const [from, to, lift, size] of shots) {
      spot(ctx, cam, to[0], to[1], 0.32, c.shot)
      endShuttle(ctx, trail(ctx, cam, arcPoints(from, to, lift), c.shot, size / 3.4), size)
    }
  },
  // 六點步伐：從中心點往六個角落來回
  speed(ctx, cam, c) {
    const base = [0, 4]
    const corners = [[-2.3, 6.0], [2.3, 6.0], [-2.6, 4], [2.6, 4], [-2.2, 2.2], [2.2, 2.2]]
    for (const [x, y] of corners) {
      trail(ctx, cam, arcPoints([...base, 0], [x, y, 0], 0), c.shot, 12)
      for (const t of [0.42, 0.68, 0.94]) {
        spot(ctx, cam, base[0] + (x - base[0]) * t, base[1] + (y - base[1]) * t, 0.15, '#fff', true)
      }
      spot(ctx, cam, x, y, 0.42, c.shot)
    }
    spot(ctx, cam, ...base, 0.34, c.shot, true)
    const pts = trail(ctx, cam, arcPoints([-1.6, 12.2, 1.6], [2.3, 6.0, 0.7], 1.9), '#fff', 9)
    endShuttle(ctx, pts, 56)
  },
  // 四面八方殺過來，全部擋回去
  wall(ctx, cam, c) {
    const points = [[-2.3, 3.4], [-0.8, 2.6], [0.9, 2.7], [2.4, 3.5]]
    points.forEach(([x, y], i) => {
      trail(ctx, cam, arcPoints([x * 0.4, 12, 2.7], [x, y, 0.7], 0.1), '#fff', 7)
      const pts = trail(
        ctx, cam, arcPoints([x, y, 0.7], [x * 1.05, 11.6 - (i % 2), 0.6], 2.4), c.shot, 15,
      )
      endShuttle(ctx, pts, i === 1 ? 54 : 42)
      spot(ctx, cam, x, y, 0.42, c.shot, true)
    })
  },
  // 依序調動對手的四個落點
  brain(ctx, cam, c) {
    const from = [0.2, 2.6, 1.4]
    const targets = [[2.2, 7.7, 0.9], [-2.2, 12.4, 2.6], [2.2, 12.4, 2.3], [-2.2, 7.8, 1.0]]
    targets.forEach(([x, y, lift]) =>
      trail(ctx, cam, arcPoints(from, [x, y, 0], lift, 60), c.shot, 13, { dash: true }),
    )
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    targets.forEach(([x, y], i) => {
      spot(ctx, cam, x, y, 0.62, c.shot, true)
      ctx.fillStyle = c.edge
      ctx.font = `44px ${DISPLAY}`
      ctx.fillText(String(i + 1), ...cam([x, y, 0]))
    })
    const [sx, sy] = cam(from)
    shuttle(ctx, sx, sy, -1.1, 58)
  },
  // 中場對抽，球都貼著網來回
  drive(ctx, cam, c) {
    const shots = [
      [[-2.2, 3.4, 1.2], [-2.0, 10.4, 1.3], c.shot, 46],
      [[-0.6, 10.2, 1.3], [-0.9, 3.2, 1.2], '#fff', 50],
      [[0.7, 3.0, 1.2], [0.6, 10.0, 1.3], c.shot, 58],
      [[2.3, 10.3, 1.3], [2.0, 3.4, 1.2], '#fff', 50],
    ]
    for (const [from, to, color, size] of shots) {
      endShuttle(ctx, trail(ctx, cam, arcPoints(from, to, 0.35), color, size / 3), size)
    }
  },
  // 一球接一球，整場都在飛
  fun(ctx, cam, c) {
    const shots = [
      [[-2.2, 2.2, 1], [-1.6, 10.8, 1.4], 2.2, c.shot, 50],
      [[2.3, 10.6, 1], [2.0, 2.4, 1.3], 2.0, '#fff', 50],
      [[-0.6, 9.4, 1], [-0.4, 3.4, 1.1], 1.4, '#fff', 42],
      [[0.8, 3.2, 1], [1.2, 9.2, 1.4], 1.6, c.shot, 42],
      [[-2.6, 8.4, 1], [2.6, 5.2, 1.4], 1.5, c.shot, 42],
    ]
    for (const [from, to, lift, color, size] of shots) {
      endShuttle(ctx, trail(ctx, cam, arcPoints(from, to, lift), color, size / 4), size)
    }
  },
}

// 只畫球場與球路，測驗首頁的底圖也用這個。
export function drawScene(ctx, type, { cx, cy, scale }) {
  const theme = THEMES[type]
  const cam = makeCamera(cx, cy, scale)
  drawCourt(ctx, cam, theme)
  drawNet(ctx, cam)
  SCENES[type](ctx, cam, theme)
}

// ── 卡片 ────────────────────────────────────────────────────
export async function loadCardFont() {
  try {
    await document.fonts.load(`40px ${DISPLAY}`, '羽球打法0')
  } catch {
    // 字型載入失敗就用系統字，卡片照樣能產生
  }
}

// 太長的字先縮小，縮到 min 還放不下就截斷。
function fitText(ctx, text, x, y, maxWidth, size, min, weight = 700) {
  let s = size
  const font = () => `${weight} ${s}px ${SANS}`
  ctx.font = font()
  while (ctx.measureText(text).width > maxWidth && s > min) {
    s -= 2
    ctx.font = font()
  }
  let out = text
  while (ctx.measureText(out).width > maxWidth && out.length > 1) {
    out = `${[...out.replace(/…$/, '')].slice(0, -1).join('')}…`
  }
  ctx.fillText(out, x, y)
}

function drawQr(ctx, text, x, y, size) {
  const qr = qrcode(0, 'L')
  qr.addData(text)
  qr.make()
  const n = qr.getModuleCount()
  const quiet = 3
  const cell = Math.floor(size / (n + quiet * 2))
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

// 舊版卡片：一句話，加上六項數值，最高的一項用球路顏色。
function drawStats(ctx, card, theme, M, W) {
  ctx.fillStyle = theme.shot
  fitText(ctx, TYPES[card.type].motto, M, 944, W, 42, 30, 700)
  const col = W / LEGACY_KEYS.length
  LEGACY_KEYS.forEach((key, i) => {
    const x = M + col * i
    ctx.fillStyle = key === card.type ? theme.shot : '#fff'
    ctx.font = `68px ${DISPLAY}, ${SANS}`
    ctx.fillText(String(card.stats[key]), x, 1050)
    ctx.font = `600 30px ${SANS}`
    ctx.fillText(TYPES[key].stat, x + 2, 1094)
  })
}

// 現行卡片：副打法、一句吐槽（新手用鼓勵的話），加上六種打法傾向各 1～5 格。
function drawTendency(ctx, card, theme, beginner, M, W) {
  const info = TYPES[card.type]
  ctx.fillStyle = theme.shot
  ctx.font = `64px ${DISPLAY}, ${SANS}`
  ctx.fillText(`× ${TYPES[card.sub].name}`, M, 954)
  ctx.fillStyle = '#fff'
  fitText(ctx, beginner ? info.motto : info.roast, M, 1012, W, 38, 30, 700)
  const col = W / TYPE_KEYS.length
  TYPE_KEYS.forEach((key, i) => {
    const x = M + col * i
    const lit = key === card.type || key === card.sub
    for (let n = 0; n < 5; n++) {
      ctx.fillStyle =
        n >= card.bars[key] ? 'rgba(255,255,255,0.22)' : lit ? theme.shot : '#fff'
      ctx.fillRect(x + n * 24, 1042, 19, 16)
    }
    ctx.fillStyle = lit ? theme.shot : '#fff'
    ctx.font = `600 30px ${SANS}`
    ctx.fillText(TYPES[key].trait, x, 1096)
  })
}

// card：scoreCard() 的結果，加上 { name, level, hand, venue, url }；前四項可留空。
export function drawCard(ctx, card) {
  const info = TYPES[card.type]
  const theme = THEMES[card.type]
  const M = 64
  const W = CARD_W - M * 2

  ctx.fillStyle = theme.edge
  ctx.fillRect(0, 0, CARD_W, CARD_H)
  drawScene(ctx, card.type, { cx: CARD_W / 2, cy: 455, scale: 1180 })

  // 場地下緣漸層到底色，文字才讀得清楚
  const fade = ctx.createLinearGradient(0, 625, 0, 780)
  fade.addColorStop(0, `${theme.edge}00`)
  fade.addColorStop(1, theme.edge)
  ctx.fillStyle = fade
  ctx.fillRect(0, 625, CARD_W, CARD_H - 625)

  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.fillStyle = '#fff'
  if (card.name) fitText(ctx, card.name, M, 122, W, 64, 40, 800)
  const beginner = !card.stats && card.level === LEVELS[0]
  const facts = [beginner ? '潛力股' : card.level, card.hand && `${card.hand}持拍`].filter(Boolean).join('　')
  if (facts) fitText(ctx, facts, M, card.name ? 176 : 104, W, 36, 28, 600)

  // 打法名稱固定四個字，撐滿版面
  ctx.font = `232px ${DISPLAY}, ${SANS}`
  const nameWidth = ctx.measureText(info.name).width
  ctx.font = `${Math.floor((232 * W) / nameWidth)}px ${DISPLAY}, ${SANS}`
  ctx.fillText(info.name, M, 876)
  if (card.stats) drawStats(ctx, card, theme, M, W)
  else drawTendency(ctx, card, theme, beginner, M, W)

  ctx.fillStyle = 'rgba(255,255,255,0.3)'
  ctx.fillRect(M, 1120, W, 2)

  const qrSize = 168
  const rows = [
    card.singles
      ? ['頭號剋星', TYPES[card.rival].name]
      : ['最佳搭檔', TYPES[card.partner].name],
    // 括號裡的補充說明太長，卡片上只留館名
    card.venue && ['常去球館', card.venue.replace(/[（(].*$/, '')],
  ].filter(Boolean)
  rows.forEach(([label, value], i) => {
    const y = (rows.length === 1 ? 1236 : 1206) + i * 62
    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    ctx.font = `600 30px ${SANS}`
    ctx.fillText(label, M, y)
    ctx.fillStyle = '#fff'
    fitText(ctx, value, M + 144, y, 408, 36, 26, 700)
  })
  ctx.textAlign = 'right'
  ctx.fillStyle = '#fff'
  ctx.font = `700 30px ${SANS}`
  ctx.fillText('掃碼測', CARD_W - M - qrSize - 24, 1216)
  ctx.fillText('你的打法', CARD_W - M - qrSize - 24, 1258)
  drawQr(ctx, card.url, CARD_W - M - qrSize, 1142, qrSize)
}

export async function renderCard(card) {
  await loadCardFont()
  const canvas = document.createElement('canvas')
  canvas.width = CARD_W
  canvas.height = CARD_H
  drawCard(canvas.getContext('2d'), card)
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png')
  })
}
