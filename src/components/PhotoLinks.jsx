import { useState } from 'react'
import { usePhotoUrl, usePhotos } from '../hooks/useStarPhotos'
import { isPhotoUrl, parsePhotoList } from '../utils/stars'
import { savePhoto, savePhotos } from '../utils/starPhotos'

const inputCls =
  'mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base font-normal text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100'
const buttonCls =
  'rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-600 disabled:opacity-50'

// 教練頁上的「頭像連結」欄位（系統管理員）。
export function PhotoField({ id }) {
  const saved = usePhotoUrl(id)
  const [draft, setDraft] = useState(null) // null = 還沒動過，顯示已存的
  const [note, setNote] = useState('')
  const url = (draft ?? saved).trim()

  const submit = async (e) => {
    e.preventDefault()
    if (url && !isPhotoUrl(url)) {
      setNote('請貼 https:// 開頭的圖片連結。')
      return
    }
    try {
      await savePhoto(id, url)
      setDraft(null)
      setNote(url ? '已儲存。照片沒出現的話，代表對方網站不允許引用。' : '已移除，改用虛擬頭像。')
    } catch (err) {
      console.error(err)
      setNote('沒有存成功，請確認 firestore.rules 已發佈後再試。')
    }
  }

  return (
    <form onSubmit={submit} className="rounded-xl bg-white p-4 text-slate-800">
      <label className="block text-sm font-semibold">
        頭像連結（只有管理員看得到照片）
        <input
          type="url"
          value={draft ?? saved}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="https://"
          className={inputCls}
        />
      </label>
      <button type="submit" disabled={draft === null || url === saved} className={'mt-3 ' + buttonCls}>
        儲存
      </button>
      {note && (
        <p role="status" className="mt-2 text-sm">
          {note}
        </p>
      )}
    </form>
  )
}

// 教練後台的批次貼上：每行「教練編號 連結」。
export function PhotoImport({ coaches }) {
  const photos = usePhotos()
  const [text, setText] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const { entries, bad } = parsePhotoList(text, (id) => coaches.has(id))

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await savePhotos(entries)
      setText('')
      setNote(`已存入 ${entries.length} 筆，到主場球星就看得到。`)
    } catch (err) {
      console.error(err)
      setNote('沒有存成功，請確認 firestore.rules 已發佈後再試。')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mt-8 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <h3 className="font-bold text-slate-800">教練頭像連結</h3>
      <p className="mt-1 text-sm text-slate-600">
        目前有 {photos?.size ?? 0} 位有連結。照片只有管理員看得到，訪客看到的是虛擬頭像。
      </p>
      <label className="mt-3 block text-sm font-semibold text-slate-700">
        一次貼上多筆，每行一位：教練編號、空格、圖片連結
        <textarea
          rows={5}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setNote('')
          }}
          placeholder="c001 https://…"
          className={inputCls + ' font-mono text-sm'}
        />
      </label>
      {bad.length > 0 && (
        <p role="alert" className="mt-2 text-sm text-rose-700">
          第 {bad.join('、')} 行格式不對，不會存入。
        </p>
      )}
      <button type="submit" disabled={busy || entries.length === 0} className={'mt-3 ' + buttonCls}>
        {busy ? '儲存中…' : `存入 ${entries.length} 筆`}
      </button>
      {note && (
        <p role="status" className="mt-2 text-sm text-slate-700">
          {note}
        </p>
      )}
    </form>
  )
}
