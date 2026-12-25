import { Suspense, lazy, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import Footer from './components/Footer'
import Navbar, { TabBar } from './components/Navbar'
import ProtectedRoute from './components/ProtectedRoute'
import Home from './pages/Home'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Admin from './pages/Admin'
import { setPageTitle, titleOf } from './site'

// 地圖套件較大，進到地圖頁才下載，不拖慢首頁。
const VenueMap = lazy(() => import('./pages/VenueMap'))
const Quiz = lazy(() => import('./pages/Quiz'))
const Stars = lazy(() => import('./pages/Stars'))
const Arsenal = lazy(() => import('./pages/Arsenal'))
const GearItem = lazy(() => import('./pages/GearItem'))
const PublicArsenal = lazy(() => import('./pages/PublicArsenal'))
const Games = lazy(() => import('./pages/Games'))
const GamePage = lazy(() => import('./pages/GamePage'))
const GameForm = lazy(() => import('./pages/GameForm'))

export default function App() {
  const { pathname } = useLocation()
  const navType = useNavigationType()
  const isMap = pathname === '/map' // 球館頁自己排版；電腦版清單和地圖並排填滿畫面，不放頁尾

  useEffect(() => {
    if (!/^\/(stars|arsenal|games)\/./.test(pathname)) setPageTitle(titleOf(pathname))
    // 從頁尾點連結時要回到頁面最上方；按返回鍵則留在原本的位置。
    if (navType !== 'POP') window.scrollTo(0, 0)
  }, [pathname, navType])

  return (
    <div className="flex min-h-full flex-col">
      <Navbar />
      <main className={isMap ? 'flex-1' : 'mx-auto w-full max-w-5xl flex-1 px-4 py-6'}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/courses" element={<Home coursesOnly />} />
          <Route
            path="/map"
            element={
              <Suspense
                fallback={
                  <div className="py-20 text-center text-slate-400">載入地圖中…</div>
                }
              >
                <VenueMap />
              </Suspense>
            }
          />
          <Route
            path="/quiz"
            element={
              <Suspense
                fallback={
                  <div className="py-20 text-center text-slate-400">載入測驗中…</div>
                }
              >
                <Quiz />
              </Suspense>
            }
          />
          {['/stars', '/stars/:id'].map((path) => (
            <Route
              key={path}
              path={path}
              element={
                <Suspense
                  fallback={
                    <div className="py-20 text-center text-slate-400">載入球星中…</div>
                  }
                >
                  <Stars />
                </Suspense>
              }
            />
          ))}
          <Route path="/login" element={<Login />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          {[
            ['/arsenal', Arsenal],
            ['/arsenal/gear/:id', GearItem],
            ['/arsenal/u/:uid', PublicArsenal],
          ].map(([path, Page]) => (
            <Route
              key={path}
              path={path}
              element={
                <Suspense
                  fallback={<div className="py-20 text-center text-slate-400">載入軍火庫中…</div>}
                >
                  <Page />
                </Suspense>
              }
            />
          ))}
          {[
            ['/games', <Games />],
            ['/games/new', <ProtectedRoute><GameForm /></ProtectedRoute>],
            ['/games/:id', <GamePage />],
            ['/games/:id/edit', <ProtectedRoute><GameForm /></ProtectedRoute>],
          ].map(([path, page]) => (
            <Route
              key={path}
              path={path}
              element={
                <Suspense
                  fallback={<div className="py-20 text-center text-slate-400">載入揪團中…</div>}
                >
                  {page}
                </Suspense>
              }
            />
          ))}
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <Admin />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <div className={isMap ? 'md:hidden' : undefined}>
        <Footer />
      </div>
      <TabBar />
    </div>
  )
}
