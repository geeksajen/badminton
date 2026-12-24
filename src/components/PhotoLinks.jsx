import { useState } from 'react'
import { usePhotos } from '../hooks/useStarPhotos'
import { isPhotoUrl, parsePhotoList } from '../utils/stars'
import { savePhoto, savePhotos, setPhotosOff } from '../utils/starPhotos'

const inputCls =
  'mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base font-normal text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100'
const buttonCls =
  'rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-600 disabled:opacity-50'

// 教練頁上的「頭像連結」欄位（系統管理員）。
export function PhotoField({ id }) {
  const saved = usePhotos()?.urls.get(id) ?? ''
  const [draft, setDraft] = useState(null) // null = 還沒動過，顯示已存的
  const [note, setNote] = useState('')
  const url = (draft ?? saved).trim()

  const save = async (next) => {
    try {
      await savePhoto(id, next)
      setDraft(null)
      setNote(next ? '已儲存。照片沒出現的話，代表對方網站不允許引用。' : '已拿掉照片，改用虛擬頭像。')
    } catch (err) {
      console.error(err)
      setNote('沒有存成功，請確認 firestore.rules 已發佈後再試。')
    }
  }

  const submit = (e) => {
    e.preventDefault()
    if (isPhotoUrl(url)) save(url)
    else setNote('請貼 https:// 開頭的圖片連結。')
  }

  return (
    <form onSubmit={submit} className="rounded-xl bg-white p-4 text-slate-800">
      <label className="block text-sm font-semibold">
        頭像連結（管理員）
        <input
          type="url"
          value={draft ?? saved}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="https://"
          className={inputCls}
        />
      </label>
      <div className="mt-3 flex gap-3">
        <button type="submit" disabled={!url || url === saved} className={buttonCls}>
          儲存
        </button>
        {saved && (
          <button
            type="button"
            onClick={() => save('')}
            className="rounded-lg border border-rose-200 px-4 py-2.5 text-sm font-bold text-rose-700 hover:bg-rose-50"
          >
            拿掉照片
          </button>
        )}
      </div>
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
  const [switchNote, setSwitchNote] = useState('')
  const { entries, bad } = parsePhotoList(text, (id) => coaches.has(id))

  const toggleAll = async (e) => {
    const off = !e.target.checked
    setBusy(true)
    setSwitchNote('')
    try {
      await setPhotosOff(off)
      setSwitchNote(off ? '已關閉，訪客最多 10 分鐘後就看不到照片。' : '已開放，所有訪客都看得到照片。')
    } catch (err) {
      console.error(err)
      setSwitchNote('沒有存成功，請確認 firestore.rules 已發佈後再試。')
    } finally {
      setBusy(false)
    }
  }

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
        目前有 {photos?.urls.size ?? 0} 位有連結。要拿掉某一位的照片，請到他的頁面。
      </p>
      <label className="mt-3 flex items-center gap-3 font-semibold text-slate-800">
        <input
          type="checkbox"
          checked={photos ? !photos.off : false}
          disabled={busy || !photos}
          onChange={toggleAll}
          className="h-5 w-5 shrink-0 accent-brand-700"
        />
        顯示教練照片（取消勾選就全部換回虛擬頭像）
      </label>
      {switchNote && (
        <p role="status" className="mt-2 text-sm text-slate-700">
          {switchNote}
        </p>
      )}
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
