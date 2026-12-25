// 全站名稱與選單。電腦版選單、手機版底部選單和頁尾共用同一份，改這裡就會一起更新。
export const SITE_NAME = '羽球主場'
export const SITE_TAGLINE = '找課程、球館和教練，測出你的打法'

const icon = (children) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="h-6 w-6"
  >
    {children}
  </svg>
)

export const NAV_ITEMS = [
  {
    to: '/courses',
    label: '課程報名',
    icon: icon(
      <>
        <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
        <path d="M3.5 10h17M8 3v4M16 3v4M9 15l2.2 2.2L15.2 13" />
      </>,
    ),
  },
  {
    to: '/games',
    label: '臨打揪團',
    icon: icon(
      <>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20c0-3.6 2.9-6 6.5-6 1.6 0 3 .4 4.1 1.2M18 13.5v7M14.5 17h7M15.5 4.8a3.5 3.5 0 0 1 0 6.4" />
      </>,
    ),
  },
  {
    to: '/map',
    label: '球館地圖',
    icon: icon(
      <>
        <path d="M12 21.5s7-6.2 7-11.7a7 7 0 1 0-14 0c0 5.5 7 11.7 7 11.7z" />
        <circle cx="12" cy="9.8" r="2.5" />
      </>,
    ),
  },
  {
    to: '/stars',
    label: '主場球星',
    icon: icon(
      <path d="m12 3.2 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17l-5.4 3 1.1-6.1L3.2 9.6l6.1-.8z" />,
    ),
  },
  {
    to: '/quiz',
    label: '打法測驗',
    icon: icon(
      <>
        <circle cx="12" cy="12" r="8.5" />
        <circle cx="12" cy="12" r="4" />
        <path d="M12 1.8v4M12 18.2v4M1.8 12h4M18.2 12h4" />
      </>,
    ),
  },
  {
    to: '/arsenal',
    label: '軍火庫',
    icon: icon(
      <>
        <ellipse cx="15" cy="8.5" rx="5" ry="6.2" transform="rotate(42 15 8.5)" />
        <path d="m10.7 13.3-7.2 7.2M12 7l5 5M14.5 4.8l4.7 4.7" />
      </>,
    ),
  },
]

export const DASHBOARD = { to: '/dashboard', label: '個人專區' }
export const ADMIN = { to: '/admin', label: '教練後台' }

export function setPageTitle(name) {
  document.title = name ? `${name}｜${SITE_NAME}` : `${SITE_NAME}｜${SITE_TAGLINE}`
}

// 分頁標題。單一球星頁、單品介紹頁、公開軍火庫和單一場揪團由該頁自己填。
export function titleOf(pathname) {
  if (pathname === '/login') return '登入'
  return [...NAV_ITEMS, DASHBOARD, ADMIN].find((x) => x.to === pathname)?.label
}
