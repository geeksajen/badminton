import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { doc, updateDoc } from 'firebase/firestore'
import { useAuth } from '../contexts/AuthContext'
import { db } from '../firebase/config'
import { GEAR_PHOTOS } from '../config'
import { fetchCatalog, fetchPhotos, normalizeGear } from '../utils/gear'

export function useCatalog() {
  const [catalog, setCatalog] = useState(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    let alive = true
    fetchCatalog()
      .then((d) => alive && setCatalog(d))
      .catch((err) => {
        console.error(err)
        if (alive) setError(true)
      })
    return () => {
      alive = false
    }
  }, [])
  const byId = useMemo(
    () => new Map([...(catalog?.rackets || []), ...(catalog?.shoes || [])].map((x) => [x.id, x])),
    [catalog],
  )
  return { catalog, byId, error }
}

// 這件裝備的官網照片；沒有照片或沒有權限看就回傳 undefined。
export function useGearPhoto(id, color) {
  const { isSystemAdmin } = useAuth()
  const enabled = GEAR_PHOTOS === 'all' || (GEAR_PHOTOS === 'admin' && isSystemAdmin)
  const [photos, setPhotos] = useState(null)
  useEffect(() => {
    if (!enabled) return undefined
    let alive = true
    fetchPhotos()
      .then((d) => alive && setPhotos(d))
      .catch((err) => console.error(err)) // 讀不到就維持插圖
    return () => {
      alive = false
    }
  }, [enabled])
  const urls = enabled ? photos?.[id] : null
  // 有分色照片但缺這個顏色時用插圖，免得選了粉紅卻看到黑色的照片。
  const missing = color && urls && !urls[color] && Object.keys(urls).length > 1
  const photo = missing ? undefined : urls?.[color] || urls?.['']
  return photo?.box ? photo : undefined
}

// 我的軍火庫。隨 users/{uid} 一起讀進來，不多花讀取；每次修改立刻寫回。
export function useGear() {
  const { user, profile, profileLoading, patchProfile } = useAuth()
  const uid = user?.uid
  // profile 讀取失敗時不知道帳號裡原本有什麼，不能寫，以免蓋掉。
  const ready = Boolean(uid) && profile?.id === uid
  const gear = useMemo(() => normalizeGear(ready ? profile.gear : null), [ready, profile])
  const [status, setStatus] = useState('idle') // idle | saving | saved | error
  const latest = useRef(0)

  const save = useCallback(
    async (next) => {
      if (!ready) return
      const turn = ++latest.current
      patchProfile(uid, { gear: next })
      setStatus('saving')
      try {
        await updateDoc(doc(db, 'users', uid), { gear: next })
        if (turn === latest.current) setStatus('saved')
      } catch (err) {
        console.error('軍火庫儲存失敗（請確認 firestore.rules 已發佈）', err)
        if (turn === latest.current) setStatus('error')
      }
    },
    [ready, uid, patchProfile],
  )

  return { gear, save, status, ready, loading: profileLoading }
}
