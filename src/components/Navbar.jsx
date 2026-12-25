import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { roleLabel } from '../config'
import { ADMIN, DASHBOARD, NAV_ITEMS, SITE_NAME } from '../site'
import Logo from './Logo'

// 從選單項目被帶到登入頁時（例如在軍火庫按「登入」），選單仍標示原本的項目。
function useWanted() {
  const { pathname, state } = useLocation()
  return pathname === '/login' ? state?.from?.pathname : null
}

export default function Navbar() {
  const { user, loading } = useAuth()
  const wanted = useWanted()

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-5xl items-center gap-6 px-4">
        <Link to="/" aria-label={`${SITE_NAME}首頁`} className="shrink-0 text-[#0d5a45]">
          <Logo />
        </Link>

        <nav aria-label="主選單" className="hidden h-full flex-1 items-stretch gap-1 md:flex">
          {NAV_ITEMS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                'flex items-center whitespace-nowrap border-y-[3px] border-t-transparent px-3 text-[15px] font-semibold transition-colors ' +
                (isActive || wanted === to
                  ? 'border-b-brand-700 text-brand-700'
                  : 'border-b-transparent text-slate-600 hover:text-slate-900')
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto shrink-0">
          {/* 還在確認登入狀態時先留白，已登入的人才不會看到「登入」閃一下 */}
          {loading ? null : user ? (
            <AccountMenu />
          ) : (
            <Link
              to="/login"
              className="block rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-600"
            >
              登入
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}

// 和「自己」有關的都收在這裡：個人專區、教練後台、登出。
function AccountMenu() {
  const { user, profile, isStaff, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const boxRef = useRef(null)
  const buttonRef = useRef(null)
  const name = user.displayName || user.email || ''

  useEffect(() => {
    if (!open) return
    const onPointer = (e) => {
      if (!boxRef.current?.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const handleLogout = async () => {
    setOpen(false)
    await logout()
    navigate('/')
  }

  const active = [DASHBOARD.to, ADMIN.to].includes(pathname)
  const itemCls = 'block w-full px-4 py-3 text-left text-[15px] font-semibold hover:bg-slate-50 '

  return (
    <div ref={boxRef} className="relative">
      <button
        ref={buttonRef}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="account-menu"
        aria-label={`${name} 的帳號選單`}
        className={
          'flex items-center gap-2 rounded-full border py-1 pl-1 pr-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 ' +
          (active ? 'border-brand-700' : 'border-slate-300')
        }
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-700 font-bold uppercase text-white">
          {[...name][0]}
        </span>
        <span className="hidden max-w-28 truncate lg:block">{name}</span>
        <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden="true">
          <path d="m2 4 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      </button>

      {open && (
        <div
          id="account-menu"
          className="absolute right-0 top-full mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
        >
          <div className="border-b border-slate-200 px-4 py-3">
            <p className="truncate font-bold text-slate-800">{name}</p>
            <p className="mt-0.5 text-sm text-slate-500">{roleLabel(user, profile)}</p>
          </div>
          <Link to={DASHBOARD.to} onClick={() => setOpen(false)} className={itemCls + 'text-slate-800'}>
            {DASHBOARD.label}
            <span className="block text-sm font-normal text-slate-500">報名紀錄、球友卡、軍火庫</span>
          </Link>
          {isStaff && (
            <Link to={ADMIN.to} onClick={() => setOpen(false)} className={itemCls + 'text-slate-800'}>
              {ADMIN.label}
              <span className="block text-sm font-normal text-slate-500">課程、學員報名、球星頁</span>
            </Link>
          )}
          <button
            onClick={handleLogout}
            className={itemCls + 'border-t border-slate-200 text-slate-600'}
          >
            登出
          </button>
        </div>
      )}
    </div>
  )
}

// 手機版：六個主要功能固定在拇指按得到的地方。
export function TabBar() {
  const wanted = useWanted()
  return (
    <nav
      aria-label="主選單"
      className="tab-bar fixed inset-x-0 bottom-0 z-20 grid grid-cols-6 border-t border-slate-200 bg-white md:hidden"
    >
      {NAV_ITEMS.map(({ to, label, icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            'flex h-16 flex-col items-center justify-center gap-1 whitespace-nowrap text-[11px] font-semibold min-[360px]:text-xs ' +
            (isActive || wanted === to ? 'text-brand-700' : 'text-slate-500')
          }
        >
          {icon}
          {label}
        </NavLink>
      ))}
    </nav>
  )
}
