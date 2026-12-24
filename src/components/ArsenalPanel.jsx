import { Link } from 'react-router-dom'
import { useCatalog, useGear } from '../hooks/useGear'
import { BRANDS } from '../utils/gear'
import GearArt from './GearArt'

// 個人專區的「我的軍火庫」摘要。
export default function ArsenalPanel() {
  const { gear, loading } = useGear()
  const { byId } = useCatalog()
  if (loading) return null

  const count = gear.rackets.length + gear.shoes.length
  const main = byId.get(gear.main)
  const mainEntry = gear.rackets.find((r) => r.id === gear.main)
  const others = [
    ...gear.rackets.filter((r) => r.id !== gear.main).map((x) => ['rackets', x]),
    ...gear.shoes.map((x) => ['shoes', x]),
  ].slice(0, 5)

  return (
    <section className="mb-5 flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:gap-6 sm:p-5">
      <div className="arsenal-wall flex h-44 w-36 shrink-0 items-center justify-center rounded-xl sm:w-48">
        <GearArt
          kind="rackets"
          id={mainEntry?.id}
          color={mainEntry?.color}
          className={'h-40 ' + (mainEntry ? '' : 'opacity-30')}
        />
      </div>
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-slate-500">我的軍火庫</h2>
        {count === 0 ? (
          <p className="mt-1 text-sm leading-relaxed text-slate-600">
            從裝備庫挑出你的球拍和球鞋，排成自己的武器牆。
          </p>
        ) : (
          <>
            <p className="mt-0.5 text-xl font-bold text-slate-800">
              {main ? main.name : `${count} 件裝備`}
            </p>
            {main && (
              <p className="mt-1 text-sm text-slate-600">
                {BRANDS[main.brand]} 主武器
                {mainEntry.lbs > 0 && `，${mainEntry.lbs} 磅`}
              </p>
            )}
            {others.length > 0 && (
              <div className="arsenal-wall mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1">
                {others.map(([kind, x]) => (
                  <GearArt
                    key={x.id}
                    kind={kind}
                    id={x.id}
                    color={x.color}
                    className={kind === 'rackets' ? 'h-10' : 'h-5'}
                  />
                ))}
              </div>
            )}
          </>
        )}
        <Link
          to="/arsenal"
          className="mt-3 block w-fit rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-600"
        >
          {count === 0 ? '開始挑裝備' : '整理軍火庫'}
        </Link>
      </div>
    </section>
  )
}
