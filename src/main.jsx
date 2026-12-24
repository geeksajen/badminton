import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App.jsx'
import { AuthProvider } from './contexts/AuthContext.jsx'
import { PlayerCardProvider } from './contexts/PlayerCardContext.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HashRouter>
      <AuthProvider>
        <PlayerCardProvider>
          <App />
        </PlayerCardProvider>
      </AuthProvider>
    </HashRouter>
  </React.StrictMode>,
)
