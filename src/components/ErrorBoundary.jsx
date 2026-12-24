import { Component } from 'react'

// 任何畫面出錯時顯示說明與重新整理按鈕，不要整頁空白。
export default class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(err) {
    console.error('畫面發生錯誤', err)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="px-4 py-20 text-center">
        <h1 className="text-xl font-bold text-slate-800">這一頁沒有順利打開</h1>
        <p className="mt-2 text-sm text-slate-600">
          網站可能剛更新過，重新整理通常就會好。你的資料不受影響。
        </p>
        <button
          onClick={() => window.location.reload()}
          className="mt-5 rounded-xl bg-brand-700 px-5 py-3 text-sm font-bold text-white hover:bg-brand-600"
        >
          重新整理
        </button>
      </div>
    )
  }
}
