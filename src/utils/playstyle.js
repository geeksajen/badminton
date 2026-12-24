// 打法測驗的題目、計分與課程推薦。純邏輯，不碰畫面也不讀 Firestore。
import { isEnded } from './schedule.js'

// 六種打法，同時也是球友卡上的六項數值。
// partner 一律兩兩成對：A 的最佳搭檔是 B，B 的就是 A。
export const TYPES = {
  power: {
    name: '後場重砲',
    stat: '力量',
    partner: 'net',
    motto: '後場交給我，前面的人記得蹲低',
    desc: '你喜歡站在後場，用力量決定這一分怎麼結束。對手挑高球給你之前，通常會先猶豫一下。',
    practice: '把重殺配上切球和點殺，對手就猜不到你下一拍的輕重。',
    match: '後場負責下壓，網前負責收掉，是最標準的進攻組合。',
    keywords: ['殺球', '後場', '進攻', '重訓', '體能'],
  },
  net: {
    name: '網前刺客',
    stat: '網前',
    partner: 'power',
    motto: '球一過網，這一分就結束了',
    desc: '你手感細、反應快，擅長在網前把球收掉。對手最怕的，是你那顆貼著網帶滾下去的小球。',
    practice: '練搓球和勾對角的假動作，再加上封網後的回位，會更難被突破。',
    match: '後場負責下壓，網前負責收掉，是最標準的進攻組合。',
    keywords: ['網前', '小球', '手感', '封網'],
  },
  speed: {
    name: '閃電快腿',
    stat: '速度',
    partner: 'brain',
    motto: '球還沒落地，就還追得到',
    desc: '你靠腳程吃飯，別人放棄的球你都想追追看。對手常常以為得分了，結果球又飛回來。',
    practice: '把啟動步和回中練穩，跑得更省力，第三局才還有腿。',
    match: '一個負責看懂局面，一個負責到得了，整個球場都是你們的。',
    keywords: ['步伐', '體能', '敏捷', '單打'],
  },
  wall: {
    name: '銅牆鐵壁',
    stat: '防守',
    partner: 'fun',
    motto: '儘管殺，我都接得到',
    desc: '你的防守讓人絕望，殺三拍、殺五拍都還是會回來。很多分不是你打贏的，是對手自己急了。',
    practice: '練擋網和抽球反擊，把防守直接變成進攻的第一拍。',
    match: '你們一個守得住球，一個守得住氣氛，落後也不會垮。',
    keywords: ['防守', '接殺', '抽擋', '雙打'],
  },
  brain: {
    name: '球場軍師',
    stat: '球商',
    partner: 'speed',
    motto: '我不用跑，我讓你跑',
    desc: '你打球靠腦袋，擅長看站位、找空檔、調動對手。你的得分常常在三拍以前就決定了。',
    practice: '把落點控制練得更準，再加上出手前的停頓，戰術才打得出來。',
    match: '一個負責看懂局面，一個負責到得了，整個球場都是你們的。',
    keywords: ['戰術', '控球', '落點', '單打', '雙打'],
  },
  fun: {
    name: '歡樂球魂',
    stat: '氣氛',
    partner: 'wall',
    motto: '輸贏再說，先來一局',
    desc: '你是大家最想約的那種球友，好球會幫對手喊，失誤會先笑出來。有你在的場，永遠缺場地不缺人。',
    practice: '把發球和接發球練穩，歡樂的時間會更長，請飲料的次數會更少。',
    match: '你們一個守得住球，一個守得住氣氛，落後也不會垮。',
    keywords: ['初階', '新手', '體驗', '雙打', '團'],
  },
}

export const TYPE_KEYS = Object.keys(TYPES)

// 每個選項：main 加 2 分，sub 加 1 分。
export const QUESTIONS = [
  {
    title: '對手回了一顆半場高球，你會？',
    options: [
      { text: '跳起來，直接重殺', main: 'power', sub: 'speed' },
      { text: '假裝要殺，改切一顆網前', main: 'brain', sub: 'net' },
      { text: '點殺空檔，馬上跟上去封網', main: 'net', sub: 'speed' },
      { text: '先大喊一聲「我的！」', main: 'fun', sub: 'power' },
    ],
  },
  {
    title: '打雙打時，你站哪裡最自在？',
    options: [
      { text: '後場，高球都給我', main: 'power', sub: 'wall' },
      { text: '網前，等著封球', main: 'net', sub: 'brain' },
      { text: '哪裡有洞就補哪裡', main: 'speed', sub: 'wall' },
      { text: '搭檔旁邊，隨時可以擊掌', main: 'fun', sub: 'wall' },
    ],
  },
  {
    title: '對手連續殺你三拍，你會？',
    options: [
      { text: '一拍一拍擋回去，看誰先累', main: 'wall', sub: 'fun' },
      { text: '擋一顆貼網小球，換我進攻', main: 'net', sub: 'wall' },
      { text: '往前一步，把球抽回去', main: 'speed', sub: 'power' },
      { text: '挑到他的反手後場', main: 'brain', sub: 'wall' },
    ],
  },
  {
    title: '哪一種得分最讓你得意？',
    options: [
      { text: '一拍殺到底，對手站在原地', main: 'power', sub: 'fun' },
      { text: '輕輕一放，球貼著網滾下去', main: 'net', sub: 'brain' },
      { text: '救起一顆大家都以為會落地的球', main: 'speed', sub: 'fun' },
      { text: '來回三十拍，對手先失誤', main: 'wall', sub: 'brain' },
    ],
  },
  {
    title: '20 比 20 輪到你發球，你在想什麼？',
    options: [
      { text: '他剛剛站太後面，發短球', main: 'brain', sub: 'net' },
      { text: '發穩就好，不要先失誤', main: 'wall', sub: 'brain' },
      { text: '這球發完，下一拍就殺', main: 'power', sub: 'speed' },
      { text: '好刺激，等等要講給大家聽', main: 'fun', sub: 'speed' },
    ],
  },
  {
    title: '球友最常對你說哪一句？',
    options: [
      { text: '「你殺球小力一點啦！」', main: 'power', sub: 'fun' },
      { text: '「你怎麼知道他會打那邊？」', main: 'brain', sub: 'wall' },
      { text: '「你都不會喘喔？」', main: 'speed', sub: 'wall' },
      { text: '「這球你也救得回來？」', main: 'wall', sub: 'speed' },
    ],
  },
  {
    title: '今天多一個小時可以練球，你想？',
    options: [
      { text: '練步伐', main: 'speed', sub: 'power' },
      { text: '練網前小球和勾對角', main: 'net', sub: 'brain' },
      { text: '練接殺和多球防守', main: 'wall', sub: 'net' },
      { text: '揪人比賽，輸的請飲料', main: 'fun', sub: 'power' },
    ],
  },
  {
    title: '打完球收拍，你通常會？',
    options: [
      { text: '約大家去吃宵夜', main: 'fun', sub: 'brain' },
      { text: '跟搭檔檢討剛剛的輪轉', main: 'brain', sub: 'net' },
      { text: '問場地還有沒有，再打一場', main: 'speed', sub: 'fun' },
      { text: '研究球拍和穿線磅數', main: 'power', sub: 'net' },
    ],
  },
]

// answers：每題選了第幾個選項，例如 [0, 2, 1, …]。未答完或格式不對時回傳 null。
export function scoreQuiz(answers) {
  if (!Array.isArray(answers) || answers.length !== QUESTIONS.length) return null
  const score = Object.fromEntries(TYPE_KEYS.map((k) => [k, 0]))
  const lastPicked = {}
  for (const [i, question] of QUESTIONS.entries()) {
    const option = question.options[answers[i]]
    if (!option) return null
    score[option.main] += 2
    score[option.sub] += 1
    lastPicked[option.main] = i
  }
  // 同分時，取最後一次主動選到的打法。
  const type = [...TYPE_KEYS].sort(
    (a, b) => score[b] - score[a] || (lastPicked[b] ?? -1) - (lastPicked[a] ?? -1),
  )[0]
  const stats = Object.fromEntries(
    TYPE_KEYS.map((k) => [k, Math.min(99, 52 + score[k] * 4)]),
  )
  return { type, stats }
}

export const LEVELS = ['新手', '初階', '中階', '進階']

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
