import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { loadPhotos, onPhotosChange } from '../utils/starPhotos'

// 頭像連結只有系統管理員讀得到，其他人一律拿到空字串（顯示虛擬頭像）。
export function usePhotos() {
  const { isSystemAdmin } = useAuth()
  const [photos, setPhotos] = useState(null)
  useEffect(() => {
    if (!isSystemAdmin) {
      setPhotos(null)
      return undefined
    }
    let alive = true
    const load = () =>
      loadPhotos()
        .then((map) => alive && setPhotos(map))
        .catch((err) => console.error('讀取頭像連結失敗（請確認 firestore.rules 已發佈）', err))
    load()
    const off = onPhotosChange(load)
    return () => {
      alive = false
      off()
    }
  }, [isSystemAdmin])
  return isSystemAdmin ? photos : null
}

export function usePhotoUrl(id) {
  return usePhotos()?.get(id) || ''
}
