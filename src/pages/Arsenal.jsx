import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import GearArt from '../components/GearArt'
import { useAuth } from '../contexts/AuthContext'
import { useCatalog, useGear } from '../hooks/useGear'
import {
  BALANCES,
  BRANDS,
  FLEXES,
  LBS_MAX,
  LBS_MIN,
  MAX_RACKETS,
  MAX_SHOES,
  ROLES,
  addGear,
  filterCatalog,
  isFull,
  removeGear,
  specLine,
  updateGear,
} from '../utils/gear'

const KINDS = { rackets: '球拍', shoes: '球鞋' }
const PAGE = 24
const LBS = Array.from({ length: LBS_MAX - LBS_MIN + 1 }, (_, i) => LBS_MIN + i)
const selectCls =
  'mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base font-normal outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100'

export default function Arsenal() {
  const { catalog, byId, error } = useCatalog()
  const { gear, save, status, ready, loading } = useGear()
  const { user } = useAuth()
  const navigate = useNavigate()
  const { pathname, state } = useLocation()
  const [selected, setSelected] = useState(null) // { kind, id }

  // 沒登入時按「加入」的那一件，登入回來後補加進去，只補一次。
  const pending = state?.addGear
  useEffect(() => {
    if (!pending || !ready || !catalog) return
    navigate(pathname, { replace: true, state: null })
    const item = catalog[pending.kind]?.find((x) => x.id === pending.id)
    if (item && !gear[pending.kind].some((x) => x.id === item.id)) {
      save(addGear(gear, pending.kind, item))
    }
  }, [pending, ready, catalog, gear, save, navigate, pathname])

  const goLogin = (addGearItem) =>
    navigate('/login', { state: { from: { pathname, state: { addGear: addGearItem } } } })

  if (loading || (!catalog && !error)) {
    return <div className="py-20 text-center text-slate-500">載入中…</div>
  }
  if (error || (user && !ready)) {
    return (
      <div className="rounded-xl bg-rose-50 px-4 py-6 text-center text-sm text-rose-700">
        目前讀不到軍火庫，請重新整理頁面再試一次。
      </div>
    )
  }

  if (!user) {
    return (
      <div>
        <h1 className="text-2xl font-bold text-slate-800">軍火庫</h1>
        <p className="mt-1 text-sm text-slate-600">
          看到喜歡的裝備，
          <button
            onClick={() => goLogin()}
            className="font-semibold text-brand-700 underline underline-offset-4"
          >
            登入
          </button>
          後就能收進自己的軍火庫。
        </p>
        <Catalog
          title="裝備庫"
          addLabel="登入後加入"
          catalog={catalog}
          gear={gear}
          onAdd={(kind, item) => goLogin({ kind, id: item.id })}
        />
      </div>
    )
  }

  const entry = selected && gear[selected.kind].find((x) => x.id === selected.id)

  return (
    <div>
      <Link to="/dashboard" className="text-sm font-medium text-slate-600 hover:underline">
        返回個人專區
      </Link>
      <div className="mt-2 flex items-end justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-800">我的軍火庫</h1>
        <p role="status" className="text-sm text-slate-500">
          {status === 'saving' && '儲存中…'}
          {status === 'saved' && '已儲存'}
        </p>
      </div>
      {status === 'error' && (
        <div
          role="alert"
          className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          剛才的修改沒有存進帳號，離開頁面後會不見。
          <button onClick={() => save(gear)} className="shrink-0 font-bold underline">
            再存一次
          </button>
        </div>
      )}

      <Wall gear={gear} byId={byId} selected={selected} onSelect={setSelected} />
      {!entry && gear.rackets.length > 0 && (
        <p className="mt-2 text-sm text-slate-600">點牆上的裝備，可以設定磅數、配色和主武器。</p>
      )}
      {entry && (
        <Editor
          key={selected.id}
          kind={selected.kind}
          entry={entry}
          item={byId.get(entry.id)}
          isMain={gear.main === entry.id}
          onChange={(patch) => save(updateGear(gear, selected.kind, entry.id, patch))}
          onMain={() => save({ ...gear, main: entry.id })}
          onRemove={() => {
            save(removeGear(gear, selected.kind, entry.id))
            setSelected(null)
          }}
          onClose={() => setSelected(null)}
        />
      )}

      <Catalog
        catalog={catalog}
        gear={gear}
        onAdd={(kind, item) => save(addGear(gear, kind, item))}
        onRemove={(kind, id) => save(removeGear(gear, kind, id))}
      />
    </div>
  )
}

function Wall({ gear, byId, selected, onSelect }) {
  const rackets = [...gear.rackets].sort((a, b) => (b.id === gear.main) - (a.id === gear.main))
  const empty = rackets.length === 0 && gear.shoes.length === 0

  const slot = (kind, x) => {
    const isMain = kind === 'rackets' && x.id === gear.main
    const active = selected?.kind === kind && selected.id === x.id
    const note = [isMain && '主武器', x.lbs > 0 && `${x.lbs} 磅`, x.role].filter(Boolean)
    return (
      <li key={x.id} className={kind === 'rackets' ? 'w-1/3 sm:w-36' : 'w-1/2 sm:w-48'}>
        <button
          onClick={() => onSelect(active ? null : { kind, id: x.id })}
          aria-pressed={active}
          className={
            'flex h-full w-full flex-col items-center rounded-xl px-1.5 pb-3 pt-3 text-center text-slate-800 ' +
            (active ? 'ring-2 ring-brand-600' : 'hover:ring-2 hover:ring-slate-300')
          }
        >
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
        </button>
      </li>
    )
  }

  return (
    <section aria-label="武器牆" className="arsenal-wall mt-4 rounded-2xl p-3 sm:p-5">
      {empty ? (
        <p className="py-14 text-center text-sm text-slate-600">
          牆上還是空的，從下面的裝備庫挑第一支球拍吧。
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

function Editor({ kind, entry, item, isMain, onChange, onMain, onRemove, onClose }) {
  const isRacket = kind === 'rackets'
  return (
    <section className="mt-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-800">{item?.name || '已下架的裝備'}</h2>
          {item && (
            <p className="text-sm text-slate-600">
              {[BRANDS[item.brand], specLine(item, kind), tensionLabel(item)]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </div>
        <button
          onClick={onClose}
          className="shrink-0 rounded-lg px-2 py-1 text-sm font-medium text-slate-600 hover:bg-slate-100"
        >
          收起
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {item?.colors?.length > 1 && (
          <Select
            label="配色"
            value={entry.color}
            options={item.colors.map((c) => [c, titleCase(c)])}
            onChange={(color) => onChange({ color })}
          />
        )}
        {isRacket && item?.weights?.length > 1 && (
          <Select
            label="重量"
            value={entry.weight}
            options={[['', '未選'], ...item.weights.map((w) => [w, w])]}
            onChange={(weight) => onChange({ weight })}
          />
        )}
        {isRacket && (
          <>
            <Select
              label="穿線磅數"
              value={entry.lbs}
              options={[[0, '未選'], ...LBS.map((n) => [n, `${n} 磅`])]}
              onChange={(v) => onChange({ lbs: Number(v) })}
            />
            <Select
              label="用途"
              value={entry.role}
              options={[['', '未選'], ...ROLES.map((r) => [r, r])]}
              onChange={(role) => onChange({ role })}
            />
          </>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {isRacket && !isMain && (
          <button
            onClick={onMain}
            className="rounded-xl bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
          >
            設為主武器
          </button>
        )}
        <button
          onClick={onRemove}
          className="rounded-xl border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50"
        >
          從軍火庫移除
        </button>
        {item?.source && (
          <a
            href={item.source}
            target="_blank"
            rel="noreferrer"
            className="ml-auto text-sm text-slate-600 underline underline-offset-4"
          >
            {item.dealer ? '規格來源（經銷商）' : '規格來源（官網）'}
          </a>
        )}
      </div>
    </section>
  )
}

function Select({ label, value, options, onChange }) {
  return (
    <label className="block text-sm font-semibold text-slate-700">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className={selectCls}>
        {options.map(([v, name]) => (
          <option key={v} value={v}>
            {name}
          </option>
        ))}
      </select>
    </label>
  )
}

// '20–28' 是建議範圍，'≤32' 是品牌標示的上限。
// 有多種重量時，資料庫記的是最重那款；較輕的通常要拉低一點。
function tensionLabel({ tension, weights }) {
  if (!tension) return ''
  const label = tension.startsWith('≤') ? `最高 ${tension.slice(1)} 磅` : `建議 ${tension} 磅`
  return weights?.length > 1 ? `${label}（以最重款為準，較輕的請看規格來源）` : label
}

const titleCase = (s) => s.toLowerCase().replace(/(^|[\s/])\S/g, (c) => c.toUpperCase())

function Catalog({ title = '從裝備庫挑選', addLabel = '加入', catalog, gear, onAdd, onRemove }) {
  const [kind, setKind] = useState('rackets')
  const [query, setQuery] = useState('')
  const [brand, setBrand] = useState('')
  const [balance, setBalance] = useState('')
  const [flex, setFlex] = useState('')
  const [limit, setLimit] = useState(PAGE)

  const all = catalog[kind]
  const brands = useMemo(
    () => Object.keys(BRANDS).filter((b) => all.some((x) => x.brand === b)),
    [all],
  )
  const isRacket = kind === 'rackets'
  const items = useMemo(
    () => filterCatalog(all, { query, brand, ...(isRacket && { balance, flex }) }),
    [all, query, brand, balance, flex, isRacket],
  )
  const owned = new Set(gear[kind].map((x) => x.id))
  const full = isFull(gear, kind)

  // 條件一改就從第一頁重新看起。
  const change = (setter) => (value) => {
    setter(value)
    setLimit(PAGE)
  }

  return (
    <section className="mt-8">
      <h2 className="text-lg font-bold text-slate-800">{title}</h2>
      <div className="mt-3 flex gap-2">
        {Object.entries(KINDS).map(([k, label]) => (
          <Chip
            key={k}
            active={kind === k}
            onClick={() => {
              setKind(k)
              setBrand('')
              setLimit(PAGE)
            }}
          >
            {label} {catalog[k].length}
          </Chip>
        ))}
      </div>
      <input
        type="search"
        value={query}
        onChange={(e) => change(setQuery)(e.target.value)}
        aria-label={`搜尋${KINDS[kind]}型號`}
        placeholder={isRacket ? '搜尋型號，例如 100zz' : '搜尋型號，例如 65z'}
        className="mt-3 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Chip active={!brand} onClick={() => change(setBrand)('')}>
          全部品牌
        </Chip>
        {brands.map((b) => (
          <Chip key={b} active={brand === b} onClick={() => change(setBrand)(b)}>
            {BRANDS[b]}
          </Chip>
        ))}
      </div>
      {isRacket && (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-md">
          <Select
            label="平衡"
            value={balance}
            options={[['', '不限'], ...Object.entries(BALANCES)]}
            onChange={change(setBalance)}
          />
          <Select
            label="中桿硬度"
            value={flex}
            options={[
              ['', '不限'],
              ...Object.entries(FLEXES).filter(([f]) => all.some((x) => x.flex === f)),
            ]}
            onChange={change(setFlex)}
          />
        </div>
      )}

      {isRacket && (balance || flex) && (
        <p className="mt-2 text-sm text-slate-600">還沒查到這項規格的型號不會列出來。</p>
      )}
      {full && (
        <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {KINDS[kind]}最多放 {isRacket ? MAX_RACKETS : MAX_SHOES} 件，先移除一件才能再加。
        </p>
      )}
      {items.length === 0 ? (
        <p className="mt-6 text-sm text-slate-600">
          裝備庫裡還沒有符合的{KINDS[kind]}，換個關鍵字或放寬條件試試。
        </p>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {items.slice(0, limit).map((item) => {
            const has = owned.has(item.id)
            return (
              <li
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white"
              >
                <div
                  className={
                    'flex items-center justify-center overflow-hidden bg-[#f1f3f5] ' +
                    (isRacket ? 'aspect-[4/5]' : 'aspect-[4/3] px-4')
                  }
                >
                  <GearArt
                    kind={kind}
                    id={item.id}
                    color={item.colors?.[0]}
                    tilt={isRacket}
                    className={isRacket ? 'h-[90%]' : 'w-full'}
                  />
                </div>
                <div className="flex flex-1 flex-col p-3">
                  <p className="text-xs font-semibold text-slate-500">{BRANDS[item.brand]}</p>
                  <p className="mt-0.5 break-words font-bold leading-snug text-slate-800">
                    {item.name}
                  </p>
                  <p className="mb-3 mt-1 text-sm leading-snug text-slate-600">
                    {specLine(item, kind)}
                  </p>
                  <button
                    onClick={() => (has ? onRemove(kind, item.id) : onAdd(kind, item))}
                    disabled={!has && full}
                    aria-label={has ? `把 ${item.name} 移出軍火庫` : `${addLabel} ${item.name}`}
                    className={
                      'mt-auto w-full rounded-lg border py-2 text-sm font-semibold disabled:opacity-40 ' +
                      (has
                        ? 'border-slate-300 text-slate-600 hover:bg-slate-50'
                        : 'border-brand-700 bg-brand-700 text-white hover:bg-brand-600')
                    }
                  >
                    {has ? '移除' : addLabel}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {items.length > limit && (
        <button
          onClick={() => setLimit(limit + PAGE)}
          className="mt-4 w-full rounded-xl border border-slate-300 bg-white py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          再看 {Math.min(PAGE, items.length - limit)} 件
        </button>
      )}
    </section>
  )
}

function Chip({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={
        'rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ' +
        (active
          ? 'border-brand-700 bg-brand-700 text-white'
          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50')
      }
    >
      {children}
    </button>
  )
}
