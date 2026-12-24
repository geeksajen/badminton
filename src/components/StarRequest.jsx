import { useState } from 'react'
import { REQUEST_KINDS, REQUEST_LIMITS } from '../utils/stars'
import { sendRequest } from '../utils/starsStore'

const ISSUE_URL = 'https://github.com/geeksajen/badminton/issues/new'
const inputCls =
  'mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base font-normal outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100'

// 認領 / 修改 / 下架申請。不用登入，送出後只有系統管理員看得到。
export default function StarRequest({ star }) {
  const [kind, setKind] = useState('') // 空字串 = 還沒打開表單
  const [message, setMessage] = useState('')
  const [contact, setContact] = useState('')
  const [status, setStatus] = useState('idle') // idle | sending | sent | error

  const submit = async (e) => {
    e.preventDefault()
    setStatus('sending')
    try {
      await sendRequest({ coachId: star.id, kind, message, contact })
      setStatus('sent')
    } catch (err) {
      console.error('申請送出失敗（請確認 firestore.rules 已發佈）', err)
      setStatus('error')
    }
  }

  if (status === 'sent') {
    return (
      <p role="status" className="mt-5 rounded-lg bg-white px-4 py-3 font-medium text-slate-800">
        已送出，管理員看過後會處理。
      </p>
    )
  }
  if (!kind) {
    return (
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          onClick={() => setKind('claim')}
          className="rounded-lg bg-white px-5 py-3 font-bold text-slate-900 hover:bg-emerald-50"
        >
          我是本人
        </button>
        <button
          onClick={() => setKind('remove')}
          className="rounded-lg border-2 border-white px-4 py-2.5 font-bold hover:bg-white hover:text-slate-900"
        >
          要求修改或下架
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="mt-5 rounded-xl bg-white p-4 text-slate-800 sm:p-5">
      <fieldset>
        <legend className="font-bold">你想要</legend>
        {Object.entries(REQUEST_KINDS).map(([key, label]) => (
          <label key={key} className="mt-2 flex items-center gap-2.5">
            <input
              type="radio"
              name="kind"
              checked={kind === key}
              onChange={() => setKind(key)}
              className="h-5 w-5 accent-brand-700"
            />
            {label}
          </label>
        ))}
      </fieldset>
      <label className="mt-4 block text-sm font-semibold">
        {kind === 'fix' ? '哪裡需要修改' : '補充說明（選填）'}
        <textarea
          rows={3}
          value={message}
          required={kind === 'fix'}
          maxLength={REQUEST_LIMITS.message}
          onChange={(e) => setMessage(e.target.value)}
          className={inputCls}
        />
      </label>
      <label className="mt-4 block text-sm font-semibold">
        {kind === 'claim' ? '怎麼聯絡你' : '怎麼聯絡你（選填）'}
        <input
          value={contact}
          required={kind === 'claim'}
          maxLength={REQUEST_LIMITS.contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder="Email 或電話，只有管理員看得到"
          className={inputCls}
        />
      </label>
      {status === 'error' && (
        <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          沒有送出成功，請再試一次。還是不行的話，可以
          <a
            href={`${ISSUE_URL}?title=${encodeURIComponent(`主場球星：${star.name}（${star.id}）`)}`}
            target="_blank"
            rel="noreferrer"
            className="mx-1 font-bold underline"
          >
            到 GitHub 留言
          </a>
          （留言是公開的，請不要寫電話）。
        </p>
      )}
      <div className="mt-4 flex gap-3">
        <button
          type="submit"
          disabled={status === 'sending'}
          className="rounded-lg bg-brand-700 px-5 py-2.5 font-bold text-white hover:bg-brand-600 disabled:opacity-50"
        >
          {status === 'sending' ? '送出中…' : '送出'}
        </button>
        <button
          type="button"
          onClick={() => setKind('')}
          className="rounded-lg px-4 py-2.5 font-medium text-slate-600 hover:bg-slate-100"
        >
          取消
        </button>
      </div>
    </form>
  )
}
