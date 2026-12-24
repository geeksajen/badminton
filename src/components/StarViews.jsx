import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchAllStars } from '../utils/starsStore'
import { fetchViewRanking, fetchViews } from '../utils/starViews'

// 單一教練的瀏覽人數。只放在教練本人或系統管理員看得到的地方。
export function ViewCount({ id, className = '' }) {
  const [views, setViews] = useState(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let alive = true
    setViews(null)
    setError(false)
    fetchViews(id)
      .then((v) => alive && setViews(v))
      .catch((err) => {
        console.error(err)
        if (alive) setError(true)
      })
    return () => {
      alive = false
    }
  }, [id])

  return (
    <div className={'rounded-xl bg-white px-4 py-3 text-slate-800 ' + className}>
      {error ? (
        <p className="text-sm">目前讀不到瀏覽人數，請稍後再試。</p>
      ) : !views ? (
        <p className="text-sm">載入瀏覽人數中…</p>
      ) : (
        <>
          <p className="font-bold">
            {views.now > 0 ? `這週有 ${views.now} 人看過這一頁` : '這週還沒有人看過這一頁'}
          </p>
          <p className="mt-0.5 text-sm text-slate-600">
            上週 {views.last} 人，累計 {views.total} 人次。只有教練本人和管理員看得到。
          </p>
        </>
      )}
    </div>
  )
}

const TOP = 10

// 系統管理員專用：這週最多人看的教練。
export function ViewRanking() {
  const [data, setData] = useState(null) // { rows, names: Map }
  const [error, setError] = useState(false)
  const [all, setAll] = useState(false)

  useEffect(() => {
    let alive = true
    Promise.all([fetchViewRanking(), fetchAllStars()])
      .then(([rows, stars]) => {
        const names = new Map(stars.map((s) => [s.id, s.name]))
        // 已下架或取消公開的教練不列出
        if (alive) setData({ names, rows: rows.filter((r) => names.has(r.id)) })
      })
      .catch((err) => {
        console.error(err)
        if (alive) setError(true)
      })
    return () => {
      alive = false
    }
  }, [])

  let body
  if (error) {
    body = <p className="mt-3 text-sm text-rose-700">讀不到瀏覽人數，請確認 firestore.rules 已發佈。</p>
  } else if (!data) {
    body = <p className="mt-3 text-sm text-slate-500">載入中…</p>
  } else if (data.rows.length === 0) {
    body = <p className="mt-3 text-sm text-slate-600">這兩週還沒有人看過教練的個人頁。</p>
  } else {
    const shown = all ? data.rows : data.rows.slice(0, TOP)
    body = (
      <>
        <table className="mt-3 w-full">
          <thead>
            <tr className="border-b border-slate-200 text-sm text-slate-500">
              <th className="py-2 text-left font-medium">教練</th>
              <th className="w-20 py-2 text-right font-medium">這週</th>
              <th className="w-20 py-2 text-right font-medium">上週</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} className="border-b border-slate-100 last:border-0">
                <td className="py-2.5">
                  <Link to={`/stars/${r.id}`} className="font-semibold text-slate-800 underline underline-offset-4">
                    {data.names.get(r.id)}
                  </Link>
                </td>
                <td className="py-2.5 text-right font-bold tabular-nums text-slate-800">{r.now}</td>
                <td className="py-2.5 text-right tabular-nums text-slate-500">{r.last}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.rows.length > TOP && !all && (
          <button onClick={() => setAll(true)} className="mt-2 text-sm font-bold underline underline-offset-4">
            看全部 {data.rows.length} 位
          </button>
        )}
      </>
    )
  }

  return (
    <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5">
      <h3 className="font-bold text-slate-800">個人頁瀏覽人數</h3>
      <p className="mt-1 text-sm text-slate-600">
        同一台裝置每週對同一位教練只算一次，每週一重新計算。
      </p>
      {body}
    </section>
  )
}
