import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PhotoImport } from './PhotoLinks'
import { ViewRanking } from './StarViews'
import { REQUEST_KINDS } from '../utils/stars'
import {
  deleteRequest,
  fetchHidden,
  fetchListed,
  fetchRequests,
  hideCoach,
  unhideCoach,
} from '../utils/starsStore'

const buttonCls =
  'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50'

// 系統管理員專用：處理認領 / 修改 / 下架申請，並管理已下架的教練。
export default function StarRequests() {
  const [data, setData] = useState(null) // { coaches: Map, requests, hidden }
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setError('')
    try {
      const [listed, requests, hidden] = await Promise.all([
        fetchListed(),
        fetchRequests(),
        fetchHidden(),
      ])
      setData({ coaches: new Map(listed.map((c) => [c.id, c])), requests, hidden })
    } catch (err) {
      console.error(err)
      setError('載入失敗，請確認 firestore.rules 已發佈。')
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const run = async (task) => {
    setBusy(true)
    try {
      await task()
      await load()
    } catch (err) {
      console.error(err)
      setError('更新失敗，請稍後再試。')
    } finally {
      setBusy(false)
    }
  }

  if (error) {
    return (
      <div role="alert" className="rounded-xl bg-rose-50 px-4 py-6 text-center text-sm text-rose-700">
        {error}
        <button onClick={load} className="ml-2 font-bold underline">
          再試一次
        </button>
      </div>
    )
  }
  if (!data) return <p className="py-10 text-center text-slate-500">載入中…</p>

  const { coaches, requests, hidden } = data
  const nameOf = (id) => coaches.get(id)?.name || `已移除的教練（${id}）`

  return (
    <div>
      {requests.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-slate-500">
          目前沒有申請。
        </p>
      ) : (
        <ul className="space-y-3">
          {requests.map((r) => (
            <li key={r.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="font-bold text-slate-800">
                <Link to={`/stars/${r.coach_id}`} className="underline underline-offset-4">
                  {nameOf(r.coach_id)}
                </Link>
                <span className="ml-2 font-medium text-slate-600">{REQUEST_KINDS[r.kind]}</span>
              </p>
              {r.message && (
                <p className="mt-2 whitespace-pre-line break-words text-slate-700">{r.message}</p>
              )}
              {r.contact && (
                <p className="mt-1 break-words text-sm text-slate-600">聯絡方式：{r.contact}</p>
              )}
              {r.created_at && (
                <p className="mt-1 text-sm text-slate-500">
                  {r.created_at.toDate().toLocaleString('zh-TW', { timeZone: 'Asia/Taipei' })}
                </p>
              )}
              {r.kind === 'claim' && (
                <p className="mt-2 text-sm text-slate-600">
                  確認是本人後，請對方註冊並申請成為教練。對方公開自己的球星頁後，再下架這一頁。
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {coaches.has(r.coach_id) && !hidden.includes(r.coach_id) && (
                  <button
                    onClick={() => run(() => hideCoach(r.coach_id))}
                    disabled={busy}
                    className={buttonCls}
                  >
                    下架這一頁
                  </button>
                )}
                <button
                  onClick={() => run(() => deleteRequest(r.id))}
                  disabled={busy}
                  className={buttonCls}
                >
                  處理完，刪除申請
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {hidden.length > 0 && (
        <section className="mt-8">
          <h3 className="font-bold text-slate-800">已下架</h3>
          <ul className="mt-3 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white px-4">
            {hidden.map((id) => (
              <li key={id} className="flex items-center justify-between gap-3 py-3">
                {nameOf(id)}
                <button
                  onClick={() => run(() => unhideCoach(id))}
                  disabled={busy}
                  className={buttonCls}
                >
                  恢復
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ViewRanking />
      <PhotoImport coaches={coaches} />
    </div>
  )
}
