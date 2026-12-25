import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { ADMIN, DASHBOARD, NAV_ITEMS, SITE_TAGLINE } from '../site'
import Logo from './Logo'

export default function Footer() {
  const { isStaff } = useAuth()
  const [courses, games, map, stars, quiz, arsenal] = NAV_ITEMS
  const groups = [
    ['找地方打球', [courses, games, map]],
    ['我的打法', [quiz, arsenal, DASHBOARD]],
    ['教練', [stars, isStaff ? ADMIN : { to: '/dashboard', label: '申請成為教練' }]],
  ]

  return (
    <footer className="site-footer border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-10 md:grid-cols-[1.2fr_2fr]">
        <div className="text-[#0d5a45]">
          <Logo />
          <p className="mt-3 text-sm text-slate-600">{SITE_TAGLINE}。</p>
        </div>
        <nav aria-label="頁尾" className="grid grid-cols-3 gap-4">
          {groups.map(([title, items]) => (
            <div key={title}>
              <h2 className="text-sm font-bold text-slate-800">{title}</h2>
              <ul className="mt-2">
                {items.map(({ to, label }) => (
                  <li key={label}>
                    <Link
                      to={to}
                      className="block py-1.5 text-sm text-slate-600 hover:text-brand-700 hover:underline"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    </footer>
  )
}
