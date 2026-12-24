import { useEffect, useState } from 'react'
import { loadPhotos, onPhotosChange } from '../utils/starPhotos'

// { off, urls }；還沒讀到或讀取失敗時是 null，畫面就顯示虛擬頭像。
export function usePhotos() {
  const [photos, setPhotos] = useState(null)
  useEffect(() => {
    let alive = true
    const load = () =>
      loadPhotos()
        .then((next) => alive && setPhotos(next))
        .catch((err) => console.error('讀取頭像連結失敗（請確認 firestore.rules 已發佈）', err))
    load()
    const off = onPhotosChange(load)
    return () => {
      alive = false
      off()
    }
  }, [])
  return photos
}

export function usePhotoUrl(id) {
  const photos = usePhotos()
  return (!photos?.off && photos?.urls.get(id)) || ''
}
