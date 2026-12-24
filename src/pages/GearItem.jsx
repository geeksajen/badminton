import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import GearArt from '../components/GearArt'
import ShareLink from '../components/ShareLink'
import { useAuth } from '../contexts/AuthContext'
import { useCatalog, useGear } from '../hooks/useGear'
import { setPageTitle } from '../site'
import {
  BALANCES,
  BRANDS,
  FLEXES,
  SHOE_FITS,
  addGear,
  isFull,
  removeGear,
  similarGear,
  specLine,
  tensionText,
  titleCase,
} from '../utils/gear'
import { colorPair } from '../utils/gearColors'
import { gearShareUrl } from '../utils/publicArsenal'

// 給剛開始挑拍的人看的白話說明。
const BALANCE_HINTS = {
  heavy: '拍頭較重，殺球比較有力，揮拍會慢一點。',
  even: '攻守平均，各種打法都能用。',
  light: '拍頭較輕，揮拍快，適合平抽和防守。',
}
const flexHint = (flex) =>
  ['xs', 's', 'ms'].includes(flex)
    ? '揮速夠快才容易發力，控球比較直接。'
    : flex === 'm'
      ? '發力和控球取中間。'
      : '比較省力，適合力量還在練的人。'
const WEIGHT_HINTS = {
  '2U': '90–94 克', '3U': '85–89 克', '4U': '80–84 克', '5U': '75–79 克',
  '6U': '70–74 克', '7U': '65–69 克',
}

function specs(item, kind) {
  if (kind === 'shoes') {
    return [
      ['楦型', item.fits?.map((f) => SHOE_FITS[f]).join('、')],
      ['類型', item.type],
      ['官方型號', item.code],
    ]
  }
  return [
    ['平衡', BALANCES[item.balance], BALANCE_HINTS[item.balance]],
    ['中桿硬度', FLEXES[item.flex], item.flex && flexHint(item.flex)],
    [
      '重量',
      item.weights?.join('、'),
      item.weights?.filter((w) => WEIGHT_HINTS[w]).map((w) => `${w} 約 ${WEIGHT_HINTS[w]}`).join('，'),
    ],
    ['握把', item.grips?.join('、'), item.grips?.length && 'G 後面的數字越大，握把越細。'],
    [
      '穿線磅數',
      tensionText(item),
      item.tension && item.weights?.length > 1 && '以最重款為準，較輕的請看規格來源。',
    ],
  ]
}

// 單品介紹頁（/arsenal/gear/:id），免登入。
export default function GearItem() {
  const { id } = useParams()
  const { catalog, byId, error } = useCatalog()
  const item = byId.get(id)

  useEffect(() => {
    setPageTitle(item ? `${BRANDS[item.brand]} ${item.name}` : '軍火庫')
  }, [item])

  if (error) {
    return (
      <div className="rounded-xl bg-rose-50 px-4 py-6 text-center text-sm text-rose-700">
        目前讀不到裝備資料，請重新整理頁面再試一次。
      </div>
    )
  }
  if (!catalog) return <div className="py-20 text-center text-slate-500">載入中…</div>
  if (!item) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-xl font-bold text-slate-800">找不到這件裝備</h1>
        <Link
          to="/arsenal"
          className="mt-5 inline-block rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-600"
        >
          回裝備庫
        </Link>
      </div>
    )
  }
  const kind = catalog.rackets.includes(item) ? 'rackets' : 'shoes'
  return <Item key={id} item={item} kind={kind} all={catalog[kind]} />
}

function Item({ item, kind, all }) {
  const isRacket = kind === 'rackets'
  const [color, setColor] = useState(item.colors?.[0] || '')
  const rows = specs(item, kind).filter(([, value]) => value)
  const similar = similarGear(all, item)

  return (
    <div>
      <Link to="/arsenal" className="text-sm font-medium text-slate-600 hover:underline">
        回裝備庫
      </Link>

      <div className="mt-3 grid gap-6 md:grid-cols-2 md:gap-10">
        <div className="arsenal-wall flex items-center justify-center rounded-2xl p-6 md:self-start">
          <GearArt
            kind={kind}
            id={item.id}
            color={color}
            className={isRacket ? 'h-[26rem] w-full sm:h-[32rem]' : 'w-full max-w-md py-6'}
          />
        </div>

        <div>
          <p className="text-sm font-semibold text-slate-500">{BRANDS[item.brand]}</p>
          <h1 className="mt-0.5 break-words text-3xl font-bold leading-tight text-slate-800">
            {item.name}
          </h1>

          {item.colors?.length > 0 && (
            <fieldset className="mt-5">
              <legend className="text-sm font-semibold text-slate-700">
                配色：<span className="font-normal">{titleCase(color)}</span>
              </legend>
              {item.colors.length > 1 && (
                <div className="mt-2 flex flex-wrap gap-2.5">
                  {item.colors.map((c) => {
                    const [main, accent] = colorPair(c)
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColor(c)}
                        aria-pressed={c === color}
                        aria-label={titleCase(c)}
                        title={titleCase(c)}
                        className={
                          'h-10 w-10 rounded-full border border-slate-300 ring-offset-2 ' +
                          (c === color ? 'ring-2 ring-brand-700' : 'hover:ring-2 hover:ring-slate-300')
                        }
                        style={{ background: `linear-gradient(135deg, ${main} 50%, ${accent} 50%)` }}
                      />
                    )
                  })}
                </div>
              )}
            </fieldset>
          )}

          {rows.length > 0 && (
            <dl className="mt-6 divide-y divide-slate-200 border-y border-slate-200">
              {rows.map(([label, value, hint]) => (
                <div key={label} className="flex gap-4 py-3">
                  <dt className="w-20 shrink-0 text-sm font-semibold leading-6 text-slate-500">
                    {label}
                  </dt>
                  <dd className="min-w-0">
                    <span className="font-bold text-slate-800">{value}</span>
                    {hint && <span className="mt-0.5 block text-sm text-slate-600">{hint}</span>}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          <p className="mt-3 text-sm text-slate-600">
            {(isRacket ? !item.balance || !item.flex : rows.length === 0) &&
              '官方沒有標示的規格不會列出。'}
            <a
              href={item.source}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-4"
            >
              {item.dealer ? '規格來源（經銷商）' : '規格來源（官網）'}
            </a>
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <OwnButton item={item} kind={kind} color={color} />
            <ShareLink
              url={gearShareUrl(item.id)}
              title={`${BRANDS[item.brand]} ${item.name}`}
              className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              分享這{isRacket ? '支球拍' : '雙球鞋'}
            </ShareLink>
          </div>
        </div>
      </div>

      {similar.items.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-bold text-slate-800">
            {similar.reason === 'spec' ? '規格接近的球拍' : `其他 ${BRANDS[item.brand]} ${isRacket ? '球拍' : '球鞋'}`}
          </h2>
          {similar.reason === 'spec' && (
            <p className="mt-1 text-sm text-slate-600">
              平衡相同、中桿硬度相近。各品牌的分級不同，實際手感以試打為準。
            </p>
          )}
          <ul className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
            {similar.items.map((x) => (
              <li key={x.id}>
                <Link
                  to={`/arsenal/gear/${x.id}`}
                  className="group block h-full overflow-hidden rounded-2xl border border-slate-200 bg-white"
                >
                  <div
                    className={
                      'flex items-center justify-center overflow-hidden bg-[#f1f3f5] ' +
                      (isRacket ? 'aspect-square' : 'aspect-[4/3] px-4')
                    }
                  >
                    <GearArt
                      kind={kind}
                      id={x.id}
                      color={x.colors?.[0]}
                      tilt={isRacket}
                      className={isRacket ? 'h-[92%]' : 'w-full'}
                    />
                  </div>
                  <div className="p-3">
                    <p className="text-xs font-semibold text-slate-500">{BRANDS[x.brand]}</p>
                    <p className="mt-0.5 break-words font-bold leading-snug text-slate-800 group-hover:underline group-hover:underline-offset-4">
                      {x.name}
                    </p>
                    <p className="mt-1 text-sm leading-snug text-slate-600">{specLine(x, kind)}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

// 登入後可以加入或移除；沒登入只提示，不擋著看。
function OwnButton({ item, kind, color }) {
  const { user } = useAuth()
  const { gear, save, status, ready, loading } = useGear()
  const location = useLocation()

  if (loading) return null
  if (!user) {
    return (
      <p className="w-full text-sm text-slate-600">
        <Link
          to="/login"
          state={{ from: location }}
          className="font-semibold text-brand-700 underline underline-offset-4"
        >
          登入
        </Link>
        後就能收進自己的軍火庫。
      </p>
    )
  }
  if (!ready) return null

  const has = gear[kind].some((x) => x.id === item.id)
  const full = !has && isFull(gear, kind)
  return (
    <>
      <button
        onClick={() =>
          save(has ? removeGear(gear, kind, item.id) : addGear(gear, kind, item, color))
        }
        disabled={full}
        className={
          'rounded-xl border px-5 py-2.5 text-sm font-bold disabled:opacity-40 ' +
          (has
            ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            : 'border-brand-700 bg-brand-700 text-white hover:bg-brand-600')
        }
      >
        {has ? '從軍火庫移除' : '加入我的軍火庫'}
      </button>
      {full && <p className="w-full text-sm text-slate-600">軍火庫滿了，先移除一件才能再加。</p>}
      {status === 'error' && (
        <p role="alert" className="w-full text-sm text-rose-700">
          沒有存進帳號，請再試一次。
        </p>
      )}
    </>
  )
}
