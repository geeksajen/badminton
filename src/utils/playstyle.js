// 打法測驗的題目、計分與課程推薦。純邏輯，不碰畫面也不讀 Firestore。
//
// 測驗有兩版，球友卡用 v 欄位區分：
//   v: 2     現行版，10 題，測出主、副打法（TYPE_KEYS）
//   沒有 v   舊版，8 題，含已停用的「歡樂球魂」（LEGACY_KEYS）；只用來顯示以前做好的卡片
import { isEnded } from './schedule.js'

export const QUIZ_VERSION = 2

// partner 一律兩兩成對；rival 每種打法剛好當一次別人的剋星。
// trait 是球友卡上的傾向名稱，stat 是舊版卡片上的數值名稱。
export const TYPES = {
  power: {
    name: '後場重砲',
    trait: '重殺',
    stat: '力量',
    partner: 'net',
    rival: 'wall',
    motto: '後場交給我，前面的人記得蹲低',
    roast: '你的戰術只有兩種：殺，跟更大力地殺。',
    desc: '你喜歡站在後場，用力量決定這一分怎麼結束。對手挑高球給你之前，通常會先猶豫一下。',
    pattern: ['打深，逼他回高球', '重殺身體或邊線', '回球變短，再補一拍'],
    weakness: '一直擋網前讓你往前跑，三拍後你就沒力了。',
    match: '後場負責下壓，網前負責收掉，是最標準的進攻組合。',
    keywords: ['殺球', '後場', '進攻', '重訓', '體能'],
  },
  net: {
    name: '網前刺客',
    trait: '網前',
    stat: '網前',
    partner: 'power',
    rival: 'brain',
    motto: '球一過網，這一分就結束了',
    roast: '後場來球你喊「你的」，網前來球你喊「我的」。',
    desc: '你手感細、反應快，擅長在網前把球收掉。對手最怕的，是你那顆貼著網帶滾下去的小球。',
    pattern: ['放一顆貼網的', '舉拍守住網前', '他挑不高，直接撲掉'],
    weakness: '假裝放網再推後場，讓你一直回頭追。',
    match: '後場負責下壓，網前負責收掉，是最標準的進攻組合。',
    keywords: ['網前', '小球', '手感', '封網'],
  },
  speed: {
    name: '閃電快腿',
    trait: '跑動',
    stat: '速度',
    partner: 'drive',
    rival: 'power',
    motto: '球還沒落地，就還追得到',
    roast: '你跑得到每顆球，包括那顆會出界的。',
    desc: '你靠腳程吃飯，別人放棄的球你都想追追看。對手常常以為得分了，結果球又飛回來。',
    pattern: ['救回一顆', '馬上回位，讓他覺得沒空檔', '他硬打邊線，失誤送分'],
    weakness: '不跟你比跑，直接往你身上重殺。',
    match: '平抽快手把節奏拉快，閃電快腿補上漏掉的球，對手沒有時間喘。',
    keywords: ['步伐', '體能', '敏捷', '單打'],
  },
  wall: {
    name: '銅牆鐵壁',
    trait: '防守',
    stat: '防守',
    partner: 'brain',
    rival: 'net',
    motto: '儘管殺，我都接得到',
    roast: '跟你打一分，對手要先吃飽。',
    desc: '你的防守讓人絕望，殺三拍、殺五拍都還是會回來。很多分不是你打贏的，是對手自己急了。',
    pattern: ['挑高挑深讓他殺', '連守幾拍，換落點', '他力氣掉了，擋網前反攻'],
    weakness: '不殺了，改吊球、搓網，逼你往前。',
    match: '銅牆鐵壁把球守回來，球場軍師決定下一拍打哪裡，越打越穩。',
    keywords: ['防守', '接殺', '抽擋', '雙打'],
  },
  brain: {
    name: '球場軍師',
    trait: '控球',
    stat: '球商',
    partner: 'wall',
    rival: 'drive',
    motto: '我不用跑，我讓你跑',
    roast: '你打球像下棋，偶爾想太久，球已經落地了。',
    desc: '你打球靠腦袋，擅長看站位、找空檔、調動對手。你的得分常常在三拍以前就決定了。',
    pattern: ['連打兩拍同一邊', '等他偷跑', '換對角，打他背後'],
    weakness: '球又平又快，不給你時間想。',
    match: '銅牆鐵壁把球守回來，球場軍師決定下一拍打哪裡，越打越穩。',
    keywords: ['戰術', '控球', '落點', '單打', '雙打'],
  },
  drive: {
    name: '平抽快手',
    trait: '平抽',
    partner: 'speed',
    rival: 'speed',
    motto: '球不用高，夠快就好',
    roast: '你的球沒有弧度，你的耐心也沒有。',
    desc: '你喜歡把球壓低、把節奏拉快，中場一來一往就是你的主場。對手拍子還沒舉好，球已經又過來了。',
    pattern: ['壓低發接發，搶先手', '平抽追身體', '他拍子來不及舉，往前封掉'],
    singlesPattern: ['發低球搶先手', '平高球壓反手底線', '回球變短，上前壓下去'],
    weakness: '挑高拉開四個角，讓你一直跑、抽不到。',
    match: '平抽快手把節奏拉快，閃電快腿補上漏掉的球，對手沒有時間喘。',
    keywords: ['平抽', '抽球', '抽擋', '雙打'],
  },
  // 舊版測驗的類型，新測驗不會測出來。
  fun: {
    legacy: true,
    name: '歡樂球魂',
    stat: '氣氛',
    partner: 'wall',
    motto: '輸贏再說，先來一局',
    desc: '你是大家最想約的那種球友，好球會幫對手喊，失誤會先笑出來。有你在的場，永遠缺場地不缺人。',
    match: '你們一個守得住球，一個守得住氣氛，落後也不會垮。',
    keywords: ['初階', '新手', '體驗', '雙打', '團'],
  },
}

export const TYPE_KEYS = Object.keys(TYPES).filter((k) => !TYPES[k].legacy)
export const LEVELS = ['新手', '初階', '中階', '進階']

const FORMATS = ['雙打', '混雙', '單打', '都打']
const SINGLES = 2
const REAL = '選你真的會做的，不是想做的。'

// 弱點對應的練習。組數是參考值，練的人要依自己的狀況調整。
const DRILLS = {
  serve: {
    name: '發接發',
    todo: '短發球 20 顆，做 3 組。',
    goal: '多數球貼著網過去，落在前發球線附近。',
  },
  net: {
    name: '網前小球',
    todo: '正手、反手搓球各 10 顆，做 3 組。',
    goal: '10 顆有 6 顆過網，而且不冒高。',
  },
  deep: {
    name: '後場打深',
    todo: '用同一個準備動作，高遠球和切球各 10 顆，做 3 組。',
    goal: '10 顆有 6 顆打到想要的位置。',
  },
  defense: {
    name: '接殺',
    todo: '請搭檔用一半力氣殺，擋網前和挑後場各 10 顆，做 3 組。',
    goal: '10 顆有 7 顆回得去。',
  },
  move: {
    name: '步伐',
    todo: '六點步伐跑 20 秒、休息 40 秒，做 6 組。膝蓋對著腳尖，地板要乾。',
    goal: '最後一組的動作還是完整的。',
  },
}
// 新手不管弱點是什麼，都先從把球打到後場開始。
const BEGINNER_DRILL = {
  name: '高遠球',
  todo: '請人餵高球，在原地打高遠球 10 顆，做 3 組。先求打在拍面中間，不求大力。',
  goal: '10 顆有 6 顆飛過對方的中場。',
}
const BEGINNER_PATTERN = ['先把球回過網', '打高打深，換時間', '馬上回到中間']

// kind：format 項目、level 程度、play 情境（主 +2 分、副 +1 分）、leak 弱點。
// 六題情境裡，每種打法當主、當副各 4 次。
export const QUESTIONS = [
  {
    kind: 'format',
    title: '你最常打什麼？',
    options: FORMATS.map((text) => ({ text })),
  },
  {
    kind: 'level',
    title: '從自己底線打高遠球，10 顆有幾顆打得到對方後場？',
    hint: '後場：落在對方雙打後發球線附近，或更深。',
    options: [
      { text: '還常打不到，或打不準' },
      { text: '大約一半，反手邊就不行' },
      { text: '七八顆，移動中也可以' },
      { text: '被逼到底線，還能選直線或斜線' },
    ],
  },
  {
    kind: 'level',
    title: '搭檔殺出去，你通常？',
    hint: '封網：守在網前，把對手的回球攔下來。',
    options: [
      { text: '先欣賞一下，球回來再說' },
      { text: '知道要往前，常慢半拍' },
      { text: '會跟上封網，後面空了也會補' },
      { text: '看他殺哪條線，先卡回球的位置' },
    ],
    singles: {
      title: '你打完一拍，通常？',
      hint: '',
      options: [
        { text: '先看球有沒有進' },
        { text: '會回中間，常慢半拍' },
        { text: '每拍都會回到位' },
        { text: '看自己打去哪，調整站位' },
      ],
    },
  },
  {
    kind: 'play',
    title: '對手回了一顆半場高球，你會？',
    hint: REAL,
    options: [
      { text: '看他往後退，改吊網前', main: 'brain', sub: 'net' },
      { text: '不求最大力，點殺空檔，拍子舉好等下一拍', main: 'drive', sub: 'brain' },
      { text: '全力殺，沒死再說', main: 'power', sub: 'drive' },
      { text: '往下壓，人馬上衝網前等收', main: 'net', sub: 'power' },
    ],
  },
  {
    kind: 'play',
    title: '對手一拍殺到你身上，你會？',
    hint: REAL,
    options: [
      { text: '輕輕擋到網前，人跟上去', main: 'net', sub: 'speed' },
      { text: '直接平抽回去，球又平又快', main: 'drive', sub: 'power' },
      { text: '挑高挑深，再來一拍啊', main: 'wall', sub: 'speed' },
      { text: '擋到他跑不到的那一邊', main: 'brain', sub: 'wall' },
    ],
  },
  {
    kind: 'play',
    title: '對手放網前，你來得及到，你會？',
    hint: '撲：在網前往下拍。搓：讓球貼著網翻過去。',
    options: [
      { text: '挑高挑深，先站穩', main: 'wall', sub: 'brain' },
      { text: '放回網前就退好，他打哪我追哪', main: 'speed', sub: 'net' },
      { text: '假裝要放，突然推後場', main: 'brain', sub: 'drive' },
      { text: '搶最高點，能撲就撲，不能撲就搓', main: 'net', sub: 'power' },
    ],
  },
  {
    kind: 'play',
    title: '被拉到後場最遠的角落，你會？',
    hint: REAL,
    options: [
      { text: '跨大步追到，打完馬上回中', main: 'speed', sub: 'wall' },
      { text: '打高打深，幫自己換時間', main: 'wall', sub: 'brain' },
      { text: '只要搆得到就硬壓', main: 'power', sub: 'speed' },
      { text: '打一顆又平又快的，不讓他舒服', main: 'drive', sub: 'speed' },
    ],
  },
  {
    kind: 'play',
    title: '你的分數最常怎麼來？',
    hint: REAL,
    options: [
      { text: '在網前把球收掉', main: 'net', sub: 'drive' },
      { text: '救回一顆，對手下一拍自己失誤', main: 'speed', sub: 'wall' },
      { text: '後場殺到他接不起來', main: 'power', sub: 'drive' },
      { text: '多拍磨到他急', main: 'wall', sub: 'brain' },
    ],
  },
  {
    kind: 'play',
    title: '20 比 20，又有點累，你靠什麼拿這分？',
    hint: REAL,
    options: [
      { text: '腳再快一點，不讓球落地', main: 'speed', sub: 'wall' },
      { text: '打他剛剛一直失誤的地方', main: 'brain', sub: 'net' },
      { text: '壓低球路，跟他拚快', main: 'drive', sub: 'power' },
      { text: '等一顆高球，賭一拍重殺', main: 'power', sub: 'net' },
    ],
  },
  {
    kind: 'leak',
    title: '你最常怎麼丟分？',
    hint: '這題不影響打法，只用來挑適合你的練習。',
    options: [
      { text: '發球或接發球就失誤', drill: 'serve' },
      { text: '網前掛網，或球冒太高', drill: 'net' },
      { text: '後場打不深，被對手壓著打', drill: 'deep' },
      { text: '殺球接不到', drill: 'defense' },
      { text: '跑不到位，或回不來', drill: 'move' },
    ],
  },
]

// 第 n 題（從 0 開始）要顯示的內容；最常打單打的人，程度題改問單打情境。
export function questionAt(n, answers) {
  const { singles, ...question } = QUESTIONS[n]
  return singles && answers[0] === SINGLES ? { ...question, ...singles } : question
}

// 由兩題程度題推算自評程度：以高遠球那題為準，另一題較低時最多降一級，
// 而且不會因此變成新手。
export function levelFrom(answers) {
  const [clear, support] = QUESTIONS.flatMap((q, i) => (q.kind === 'level' ? [answers[i]] : []))
  if (!LEVELS[clear] || !LEVELS[support]) return ''
  return LEVELS[support < clear && clear > 1 ? clear - 1 : clear]
}

// 同分時依序比：當主打法的次數、哪一題先當主打法、哪一題先當副打法。
// 題目依「得分方式、進攻、關鍵分、接殺、後場、網前」的順序看（QUESTIONS 的索引）。
const TIE_ORDER = [7, 3, 8, 4, 6, 5]

function tally(picks) {
  const seat = (key, role) => {
    const at = TIE_ORDER.findIndex((i) => picks.get(i)[role] === key)
    return at < 0 ? TIE_ORDER.length : at
  }
  const count = (key, role) => [...picks.values()].filter((o) => o[role] === key).length
  return TYPE_KEYS.map((key) => {
    const mains = count(key, 'main')
    return {
      key,
      score: mains * 2 + count(key, 'sub'),
      order: [mains, -seat(key, 'main'), -seat(key, 'sub')],
    }
  }).sort(
    (a, b) =>
      b.score - a.score ||
      b.order[0] - a.order[0] ||
      b.order[1] - a.order[1] ||
      b.order[2] - a.order[2],
  )
}

function scoreCurrent(answers) {
  if (answers.length !== QUESTIONS.length) return null
  const options = QUESTIONS.map((q, i) => q.options[answers[i]])
  if (options.some((o) => !o)) return null
  const picks = new Map(
    options.flatMap((o, i) => (QUESTIONS[i].kind === 'play' ? [[i, o]] : [])),
  )
  const ranked = tally(picks)
  const type = ranked[0].key
  return {
    version: QUIZ_VERSION,
    type,
    sub: ranked[1].key,
    partner: TYPES[type].partner,
    rival: TYPES[type].rival,
    singles: answers[0] === SINGLES,
    // 傾向不是能力，所以只跟自己比：主打法固定 5 格，其他按比例，不給分數。
    bars: Object.fromEntries(
      ranked.map((r) => [r.key, 1 + Math.round((4 * r.score) / ranked[0].score)]),
    ),
    drill: options[QUESTIONS.length - 1].drill,
  }
}

// ── 舊版測驗：只留計分用的對照，每格是「主、副」打法代碼 ──
const LEGACY_CODES = { p: 'power', n: 'net', s: 'speed', w: 'wall', b: 'brain', f: 'fun' }
export const LEGACY_KEYS = Object.values(LEGACY_CODES)
const LEGACY_PARTNERS = {
  power: 'net',
  net: 'power',
  speed: 'brain',
  brain: 'speed',
  wall: 'fun',
  fun: 'wall',
}
const LEGACY_OPTIONS = [
  'ps bn ns fp',
  'pw nb sw fw',
  'wf nw sp bw',
  'pf nb sf wb',
  'bn wb ps fs',
  'pf bw sw ws',
  'sp nb wn fp',
  'fb bn sf pn',
].map((row) => row.split(' ').map((o) => [...o].map((c) => LEGACY_CODES[c])))

function scoreLegacy(answers) {
  if (answers.length !== LEGACY_OPTIONS.length) return null
  const score = Object.fromEntries(LEGACY_KEYS.map((k) => [k, 0]))
  const lastPicked = {}
  for (const [i, options] of LEGACY_OPTIONS.entries()) {
    const option = options[answers[i]]
    if (!option) return null
    const [main, sub] = option
    score[main] += 2
    score[sub] += 1
    lastPicked[main] = i
  }
  const type = [...LEGACY_KEYS].sort(
    (a, b) => score[b] - score[a] || (lastPicked[b] ?? -1) - (lastPicked[a] ?? -1),
  )[0]
  return {
    version: 1,
    type,
    partner: LEGACY_PARTNERS[type],
    stats: Object.fromEntries(LEGACY_KEYS.map((k) => [k, Math.min(99, 52 + score[k] * 4)])),
  }
}

// 球友卡 → 測驗結果；還沒答完或資料不對時回傳 null。
export function scoreCard(card) {
  if (!Array.isArray(card?.answers)) return null
  return card.v === QUIZ_VERSION ? scoreCurrent(card.answers) : scoreLegacy(card.answers)
}

// 結果頁的建議。新手先打好基本功，不談怎麼被破解。
export function adviceFor(result, level) {
  const info = TYPES[result.type]
  if (level === LEVELS[0]) {
    return { beginner: true, pattern: BEGINNER_PATTERN, weakness: '', drill: BEGINNER_DRILL }
  }
  return {
    beginner: false,
    pattern: (result.singles && info.singlesPattern) || info.pattern,
    weakness: info.weakness,
    drill: DRILLS[result.drill],
  }
}

// 課程沒有程度欄位，從課名判斷；「中正」「中山」這類地名不能算中階。
function courseLevels(title) {
  const text = title || ''
  const levels = new Set()
  if (/新手|入門|零基礎|體驗/.test(text)) levels.add('新手')
  if (/初階|初級|初中|基礎/.test(text)) levels.add('初階')
  if (/中階|中級|初中|中高/.test(text)) levels.add('中階')
  if (/進階|高階|高級|中高|競技/.test(text)) levels.add('進階')
  return levels
}

function levelFits(level, levels) {
  // 新手也適合上初階班。
  return levels.has(level) || (level === '新手' && levels.has('初階'))
}

// 從可報名的課程挑最多 limit 堂，並附上推薦理由。
// 課名標明了別的程度就不推薦；venueIdOf(course) 由呼叫端提供球館比對。
export function recommendCourses(
  courses,
  { type, level, venueId, venueIdOf = () => null, now, limit = 3 },
) {
  const picks = []
  for (const course of courses) {
    if (isEnded(course, now)) continue
    if ((course.max_capacity ?? 0) - (course.current_registrations ?? 0) <= 0) continue

    const levels = courseLevels(course.title)
    const fits = Boolean(level) && levelFits(level, levels)
    if (level && levels.size > 0 && !fits) continue

    const reasons = []
    let weight = 0
    if (fits) {
      weight += 4
      reasons.push(`適合${level}`)
    }
    if (TYPES[type]?.keywords.some((k) => (course.title || '').includes(k))) {
      weight += 2
      reasons.push('對你的打法有幫助')
    }
    if (venueId && venueIdOf(course) === venueId) {
      weight += 3
      reasons.push('在你常去的球館')
    }
    picks.push({ course, reasons, weight })
  }
  return picks.sort((a, b) => b.weight - a.weight).slice(0, limit)
}
