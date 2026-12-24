import { SITE_NAME } from '../site'

// 標誌是從正上方看的羽球場，黃點是球。public/favicon.svg 是同一個圖形。
export default function Logo({ className = '' }) {
  return (
    <span className={'inline-flex items-center gap-2.5 ' + className}>
      <svg viewBox="0 0 32 32" className="h-9 w-9 shrink-0" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="#0d5a45" />
        <path
          d="M8 5.500h16v21H8zM8 11.500h16M8 20.500h16M16 5.500v6M16 20.500v6"
          fill="none"
          stroke="#fff"
          strokeWidth="1.5"
        />
        <path d="M5 16h22" stroke="#fff" strokeWidth="2.5" />
        <circle cx="20" cy="13.5" r="3.2" fill="#ffd02e" stroke="#0d5a45" strokeWidth="1.2" />
      </svg>
      <span className="font-display text-xl leading-none">{SITE_NAME}</span>
    </span>
  )
}
