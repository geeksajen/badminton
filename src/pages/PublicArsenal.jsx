import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import GearWall from '../components/GearWall'
import ShareLink from '../components/ShareLink'
import { useAuth } from '../contexts/AuthContext'
import { useCatalog } from '../hooks/useGear'
import { setPageTitle } from '../site'
import { TYPES } from '../utils/playstyle'
import { fetchPublicArsenal, publicShareUrl } from '../utils/publicArsenal'

// 會員公開的軍火庫（/arsenal/u/:uid），免登入。
export default function PublicArsenal() {
  const { uid } = useParams()
  const { user } = useAuth()
  const { byId, catalog, error: catalogError } = useCatalog()
  const [state, setState] = useState({ uid: null, data: null, error: false })

  useEffect(() => {
    let alive = true
    fetchPublicArsenal(uid)
      .then((data) => alive && setState({ uid, data, error: false }))
      .catch((err) => {
        console.error(err)
        if (alive) setState({ uid, data: null, error: true })
      })
    return () => {
      alive = false
    }
  }, [uid])

  const name = state.data?.name
  useEffect(() => {
    setPageTitle(name ? `${name}的軍火庫` : '軍火庫')
  }, [name])

  if (state.error || catalogError) {
    return (
      <div className="rounded-xl bg-rose-50 px-4 py-6 text-center text-sm text-rose-700">
        目前讀不到這個軍火庫，請重新整理頁面再試一次。
      </div>
    )
  }
  if (state.uid !== uid || !catalog) {
    return <div className="py-20 text-center text-slate-500">載入中…</div>
  }
  if (!state.data) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-xl font-bold text-slate-800">這個軍火庫沒有公開</h1>
        <p className="mt-2 text-sm text-slate-600">可能是主人關閉了公開頁，或是連結不完整。</p>
        <Link
          to="/arsenal"
          className="mt-5 inline-block rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-600"
        >
          逛裝備庫
        </Link>
      </div>
    )
  }

  const { gear, style } = state.data
  const type = TYPES[style]
  const isMine = user?.uid === uid
  const count = [
    gear.rackets.length > 0 && `${gear.rackets.length} 支球拍`,
    gear.shoes.length > 0 && `${gear.shoes.length} 雙球鞋`,
  ].filter(Boolean)
  return (
    <div>
      <h1 className="break-words text-2xl font-bold text-slate-800">{name}的軍火庫</h1>
      <p className="mt-1 text-sm text-slate-600">
        {count.length > 0 ? `${count.join('、')}。點裝備看規格。` : '還沒有放裝備。'}
      </p>
      {type && (
        <div className="mt-4 rounded-2xl bg-brand-700 px-5 py-4 text-white sm:flex sm:items-center sm:justify-between sm:gap-6">
          <div>
            <p className="font-display text-2xl text-[#ffd84a]">{type.name}</p>
            <p className="mt-1 text-sm">{type.motto}</p>
          </div>
          <Link
            to={isMine ? '/quiz?step=card' : `/quiz?pal=${style}`}
            className="mt-3 inline-block shrink-0 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-brand-700 hover:bg-brand-50 sm:mt-0"
          >
            {isMine ? '看我的球友卡' : '測測我們搭不搭'}
          </Link>
        </div>
      )}
      <GearWall gear={gear} byId={byId} />
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Link
          to="/arsenal"
          className="rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-600"
        >
          {isMine ? '回我的軍火庫' : '排出我的軍火庫'}
        </Link>
        <ShareLink
          url={publicShareUrl(uid)}
          title={`${name}的軍火庫`}
          className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
        >
          分享這一頁
        </ShareLink>
      </div>
    </div>
  )
}
