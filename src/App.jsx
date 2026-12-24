import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Navbar from './components/Navbar'
import ProtectedRoute from './components/ProtectedRoute'
import Home from './pages/Home'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Admin from './pages/Admin'

// 地圖套件較大，進到地圖頁才下載，不拖慢首頁。
const VenueMap = lazy(() => import('./pages/VenueMap'))
const Quiz = lazy(() => import('./pages/Quiz'))
const Stars = lazy(() => import('./pages/Stars'))
const Arsenal = lazy(() => import('./pages/Arsenal'))

export default function App() {
  return (
    <div className="flex min-h-full flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <Routes>
          <Route path="/" element={<Home />} />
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
          <Route
            path="/arsenal"
            element={
              <ProtectedRoute>
                <Suspense
                  fallback={
                    <div className="py-20 text-center text-slate-400">載入軍火庫中…</div>
                  }
                >
                  <Arsenal />
                </Suspense>
              </ProtectedRoute>
            }
          />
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
      <footer className="border-t border-slate-200 py-4 text-center text-xs text-slate-400">
        🏸 羽球課程線上報名系統 · 以 $0 成本部署於 GitHub Pages + Firebase
      </footer>
    </div>
  )
}
