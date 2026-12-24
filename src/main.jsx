import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { AuthProvider } from './contexts/AuthContext.jsx'
import { PlayerCardProvider } from './contexts/PlayerCardContext.jsx'
import './index.css'

// 網站更新後，還開著舊版的分頁會找不到舊檔案；自動重新整理一次拿新版。
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('reloaded_at')) || 0
  if (Date.now() - last < 60_000) return // 剛重整過還是失敗，交給錯誤畫面
  sessionStorage.setItem('reloaded_at', String(Date.now()))
  event.preventDefault()
  window.location.reload()
})

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <HashRouter>
        <AuthProvider>
          <PlayerCardProvider>
            <App />
          </PlayerCardProvider>
        </AuthProvider>
      </HashRouter>
    </ErrorBoundary>
  </React.StrictMode>,
)
