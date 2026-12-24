import { Link } from 'react-router-dom'
import GearArt from './GearArt'

const slotCls =
  'flex h-full w-full flex-col items-center rounded-xl px-1.5 pb-3 pt-3 text-center text-slate-800 '

// 武器牆。給 onSelect 就能點選編輯（自己的軍火庫）；沒給就連到單品介紹頁（公開頁）。
export default function GearWall({ gear, byId, selected, onSelect }) {
  const rackets = [...gear.rackets].sort((a, b) => (b.id === gear.main) - (a.id === gear.main))
  const empty = rackets.length === 0 && gear.shoes.length === 0

  const slot = (kind, x) => {
    const isMain = kind === 'rackets' && x.id === gear.main
    const active = selected?.kind === kind && selected.id === x.id
    const note = [isMain && '主武器', x.lbs > 0 && `${x.lbs} 磅`, x.role].filter(Boolean)
    const body = (
      <>
        <GearArt
          kind={kind}
          id={x.id}
          color={x.color}
          className={kind === 'rackets' ? 'h-48 w-full sm:h-60' : 'w-full max-w-36'}
        />
        <span className="mt-3 break-words text-sm font-bold leading-tight">
          {byId.get(x.id)?.name || '已下架的裝備'}
        </span>
        {note.length > 0 && (
          <span className={'mt-1 text-xs ' + (isMain ? 'font-semibold text-brand-700' : 'text-slate-600')}>
            {note.join(' · ')}
          </span>
        )}
      </>
    )
    return (
      <li key={x.id} className={kind === 'rackets' ? 'w-1/3 sm:w-36' : 'w-1/2 sm:w-48'}>
        {onSelect ? (
          <button
            onClick={() => onSelect(active ? null : { kind, id: x.id })}
            aria-pressed={active}
            className={slotCls + (active ? 'ring-2 ring-brand-600' : 'hover:ring-2 hover:ring-slate-300')}
          >
            {body}
          </button>
        ) : (
          <Link to={`/arsenal/gear/${x.id}`} className={slotCls + 'hover:ring-2 hover:ring-slate-300'}>
            {body}
          </Link>
        )}
      </li>
    )
  }

  return (
    <section aria-label="武器牆" className="arsenal-wall mt-4 rounded-2xl p-3 sm:p-5">
      {empty ? (
        <p className="py-14 text-center text-sm text-slate-600">
          {onSelect ? '牆上還是空的，從下面的裝備庫挑第一支球拍吧。' : '牆上目前是空的。'}
        </p>
      ) : (
        <>
          <ul className="flex flex-wrap justify-center gap-y-2">
            {rackets.map((x) => slot('rackets', x))}
          </ul>
          {gear.shoes.length > 0 && (
            <ul className="mt-3 flex flex-wrap justify-center gap-y-2 border-t border-slate-300 pt-3">
              {gear.shoes.map((x) => slot('shoes', x))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
