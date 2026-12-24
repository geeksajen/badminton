// 把品牌的配色名稱換成插圖用的顏色。只求相近，不是官方色票。
const WORDS = {
  black: '#1f2430', white: '#f4f5f7', silver: '#b9c0ca', gray: '#8b93a1', grey: '#8b93a1',
  graphite: '#4b5160', gold: '#c9a24b', green: '#1f9d63', blue: '#2563c9', navy: '#1c2f5f',
  red: '#d02f35', wine: '#7a2038', crimson: '#a81e33', pink: '#ee7fa8', salmon: '#f29483',
  purple: '#6b3fa8', violet: '#7a4bc2', yellow: '#f3c51f', orange: '#ef7b23', olive: '#5d6636',
  lime: '#a4d62c', turquoise: '#22b5b0', teal: '#127a80', beige: '#d9cbb3',
  pearl: '#dcdde3', kurenai: '#c4202e', sax: '#7fb4dc', sunburst: '#e0483e', tiger: '#e7e3da',
  copper: '#b56a3f', brown: '#7b543a', cream: '#f0e6cf', coral: '#f0705c', sky: '#79bfea',
  mint: '#8fd9bd', wake: '#1c2f5f',
  sapphire: '#2353b8', lava: '#c8381f', jade: '#2aa27c', indigo: '#3a3f9c', emerald: '#12996b',
  zircon: '#cfd8e6', granite: '#2b3350', ink: '#232a45', salute: '#1f2430', cherry: '#d8452f', apple: '#6fdc4a',
  danube: '#2f7fb5', primrose: '#a9d86e', glass: '#3a3f4a',
}
const PHRASES = {
  'black cherry': '#1f2430', 'dark navy': '#15233f', 'sky blue': '#79bfea', 'light blue': '#8cc4ec', 'light gray': '#c6cbd3',
  'dark gray': '#4d5462', 'ash gray': '#a9aeb6', 'dark green': '#14573d', 'deep green': '#0f5a43',
  'dark red': '#8e1c28', 'bright red': '#e5252a', 'midnight purple': '#35245c',
  'mist purple': '#a99bc8', 'lightning yellow': '#ffd91a', 'gray yellow': '#a99f55',
  'midnight blue': '#1a2550', 'pale blue': '#a9cbe6', 'pale green': '#b5d9bf',
  'silver navy': '#8c98b3', 'grayish beige': '#c7bba6', 'light beige': '#e2d7c3', 'grayish pearl': '#c4c6ce',
}
const FALLBACK = ['#94a3b8', '#e2e8f0']

function toHex(name) {
  const key = name.trim().toLowerCase()
  if (PHRASES[key]) return PHRASES[key]
  const word = key.split(/\s+/).reverse().find((w) => WORDS[w])
  return word ? WORDS[word] : null
}

// 'BLACK/GREEN' → [主色, 配色]
export function colorPair(name) {
  const [main, accent] = (name || '').split('/').map(toHex)
  if (!main) return FALLBACK
  return [main, accent || (isLight(main) ? '#64748b' : '#e2e8f0')]
}

function isLight(hex) {
  const n = parseInt(hex.slice(1), 16)
  return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255) > 150
}
