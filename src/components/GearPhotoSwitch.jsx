import { useState } from 'react'
import { useGearPhotosHidden } from '../hooks/useGear'
import { setGearPhotosHidden } from '../utils/gearPhotoSwitch'
import GearArt from './GearArt'

// 教練後台「軍火庫」分頁：一勾，所有人看到的裝備都換成預設圖（系統管理員）。
export default function GearPhotoSwitch() {
  const { hidden, error } = useGearPhotosHidden()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  const toggle = async (e) => {
    const next = e.target.checked
    setBusy(true)
    setNote('')
    try {
      await setGearPhotosHidden(next)
      setNote(
        next
          ? '已改成預設圖。已經開著網站的人，最多 10 分鐘後重新整理就會換掉。'
          : '已改回官網照片，所有人都看得到。',
      )
    } catch (err) {
      console.error(err)
      setNote('沒有存成功，請重新整理後再試一次。')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="max-w-xl rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={hidden === true}
          onChange={toggle}
          disabled={busy || hidden === null}
          className="mt-0.5 h-5 w-5 shrink-0 accent-brand-700"
        />
        <span>
          <span className="block font-bold text-slate-800">裝備改用預設圖</span>
          <span className="mt-1 block text-sm text-slate-600">
            勾選後，所有人在軍火庫看到的球拍和球鞋都換成預設圖。沒勾就顯示品牌官網的照片。
          </span>
        </span>
      </label>

      <p className="mt-4 text-sm font-semibold text-slate-600">訪客現在看到的樣子</p>
      <div className="mt-2 flex items-center justify-center gap-8 rounded-xl bg-[#f1f3f5] p-4">
        <GearArt kind="rackets" id="yonex-astrox-100zz" color="KURENAI" className="h-36" />
        <GearArt kind="shoes" id="mizuno-wave-fang-3" color="WHITE/ORANGE/INSIGNIA BLUE" className="w-36" />
      </div>
      {(note || error) && (
        <p role="status" className="mt-3 text-sm text-slate-700">
          {note || '目前讀不到開關狀態，請重新整理後再試一次。'}
        </p>
      )}
    </section>
  )
}
