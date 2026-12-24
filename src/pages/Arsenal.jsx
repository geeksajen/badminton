import { useLayoutEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigationType } from 'react-router-dom'
import ArsenalShare from '../components/ArsenalShare'
import GearArt from '../components/GearArt'
import GearWall from '../components/GearWall'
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
  tensionText,
  titleCase,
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
  const location = useLocation()
  const [selected, setSelected] = useState(null) // { kind, id }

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
          <Link
            to="/login"
            state={{ from: location }}
            className="font-semibold text-brand-700 underline underline-offset-4"
          >
            登入
          </Link>
          後就能收進自己的軍火庫。
        </p>
        <Catalog title="裝備庫" catalog={catalog} gear={gear} />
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

      <GearWall gear={gear} byId={byId} selected={selected} onSelect={setSelected} />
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

      {gear.rackets.length + gear.shoes.length > 0 && <ArsenalShare gear={gear} byId={byId} />}

      <Catalog
        catalog={catalog}
        gear={gear}
        onAdd={(kind, item) => save(addGear(gear, kind, item))}
        onRemove={(kind, id) => save(removeGear(gear, kind, id))}
      />
    </div>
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
        {item && (
          <Link
            to={`/arsenal/gear/${item.id}`}
            className="px-2 py-2 text-sm font-semibold text-brand-700 underline underline-offset-4"
          >
            看介紹
          </Link>
        )}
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

// 有多種重量時，資料庫記的是最重那款；較輕的通常要拉低一點。
function tensionLabel(item) {
  const label = tensionText(item)
  return label && item.weights?.length > 1
    ? `${label}（以最重款為準，較輕的請看規格來源）`
    : label
}

// 從單品介紹頁按返回時，要回到剛才的篩選結果和捲動位置。只記在這次瀏覽。
const START = { kind: 'rackets', query: '', brand: '', balance: '', flex: '', limit: PAGE }
let lastView = { ...START, scroll: 0 }

// 沒登入時不傳 onAdd，只能瀏覽，不顯示加入按鈕。
function Catalog({ title = '從裝備庫挑選', catalog, gear, onAdd, onRemove }) {
  const returning = useNavigationType() === 'POP'
  const [view, setView] = useState(returning ? lastView : START)
  const { kind, query, brand, balance, flex, limit } = view

  useLayoutEffect(() => {
    if (returning && lastView.scroll) window.scrollTo(0, lastView.scroll)
    lastView = { ...START, scroll: 0 }
    // 只在進到頁面時還原一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
  const change = (key) => (value) => setView((v) => ({ ...v, [key]: value, limit: PAGE }))
  const remember = () => {
    lastView = { ...view, scroll: window.scrollY }
  }

  return (
    <section className="mt-8">
      <h2 className="text-lg font-bold text-slate-800">{title}</h2>
      <div className="mt-3 flex gap-2">
        {Object.entries(KINDS).map(([k, label]) => (
          <Chip
            key={k}
            active={kind === k}
            onClick={() => setView((v) => ({ ...v, kind: k, brand: '', limit: PAGE }))}
          >
            {label} {catalog[k].length}
          </Chip>
        ))}
      </div>
      <input
        type="search"
        value={query}
        onChange={(e) => change('query')(e.target.value)}
        aria-label={`搜尋${KINDS[kind]}型號`}
        placeholder={isRacket ? '搜尋型號，例如 100zz' : '搜尋型號，例如 65z'}
        className="mt-3 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Chip active={!brand} onClick={() => change('brand')('')}>
          全部品牌
        </Chip>
        {brands.map((b) => (
          <Chip key={b} active={brand === b} onClick={() => change('brand')(b)}>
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
            onChange={change('balance')}
          />
          <Select
            label="中桿硬度"
            value={flex}
            options={[
              ['', '不限'],
              ...Object.entries(FLEXES).filter(([f]) => all.some((x) => x.flex === f)),
            ]}
            onChange={change('flex')}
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
                <Link
                  to={`/arsenal/gear/${item.id}`}
                  onClick={remember}
                  className="group flex-1 rounded-t-2xl outline-offset-[-2px]"
                >
                  <div
                    className={
                      'flex items-center justify-center overflow-hidden bg-[#f1f3f5] transition-colors group-hover:bg-[#e6eaee] ' +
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
                  <div className="p-3">
                    <p className="text-xs font-semibold text-slate-500">{BRANDS[item.brand]}</p>
                    <p className="mt-0.5 break-words font-bold leading-snug text-slate-800 group-hover:underline group-hover:underline-offset-4">
                      {item.name}
                    </p>
                    <p className="mt-1 text-sm leading-snug text-slate-600">
                      {specLine(item, kind)}
                    </p>
                  </div>
                </Link>
                  {onAdd && (
                    <div className="px-3 pb-3">
                      <button
                        onClick={() => (has ? onRemove(kind, item.id) : onAdd(kind, item))}
                        disabled={!has && full}
                        aria-label={has ? `把 ${item.name} 移出軍火庫` : `把 ${item.name} 加入軍火庫`}
                        className={
                          'w-full rounded-lg border py-2 text-sm font-semibold disabled:opacity-40 ' +
                          (has
                            ? 'border-slate-300 text-slate-600 hover:bg-slate-50'
                            : 'border-brand-700 bg-brand-700 text-white hover:bg-brand-600')
                        }
                      >
                        {has ? '移除' : '加入'}
                      </button>
                    </div>
                  )}
              </li>
            )
          })}
        </ul>
      )}
      {items.length > limit && (
        <button
          onClick={() => setView((v) => ({ ...v, limit: limit + PAGE }))}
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
