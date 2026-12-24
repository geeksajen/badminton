import { Link } from 'react-router-dom'
import { RacketArt } from './GearArt'
import StarPoster from './StarPoster'
import { BRANDS } from '../utils/gear'
import { TYPES } from '../utils/playstyle'
import { cityLine } from '../utils/stars'

// 站在場中央的教練。列表頁最上方、教練個人頁和編輯預覽共用。
export default function StarSpotlight({ star, venue, racket, headingLevel: Heading = 'h2', children }) {
  const place = venue?.name || star.place
  const facts = [
    star.cert && ['證照', star.cert],
    star.years > 0 && ['教學', `${star.years} 年`],
    star.skills.length > 0 && ['專長', star.skills.join('、')],
    star.ig && [
      'IG',
      <a
        key="ig"
        href={`https://www.instagram.com/${star.ig}/`}
        target="_blank"
        rel="noreferrer"
        className="break-all font-bold underline underline-offset-4"
      >
        @{star.ig}
        {star.igOwner && `（${star.igOwner}）`}
      </a>,
    ],
  ].filter(Boolean)

  return (
    <article className="grid items-center gap-x-10 gap-y-6 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="star-stage relative px-6 pt-2 sm:px-10 md:px-0 md:py-10">
        <StarPoster
          key={star.id}
          id={star.id}
          name={star.name}
          city={cityLine(venue, star.city)}
          kit={star.kit}
          className="star-enter mx-auto w-full max-w-[24rem]"
        />
      </div>

      <div className="min-w-0 text-white">
        {star.style && (
          <p className="font-display text-xl text-[#ffd02e] sm:text-2xl">{TYPES[star.style].name}</p>
        )}
        <Heading className="mt-1 break-words text-4xl font-black leading-tight sm:text-5xl">
          {star.name}
        </Heading>
        {star.listed && (
          <p className="mt-3 rounded-lg bg-white px-3 py-2 text-sm font-medium text-slate-800">
            資料整理自公開網頁，尚未由本人認領。
          </p>
        )}
        {star.motto && <p className="mt-2 text-lg font-medium sm:text-xl">「{star.motto}」</p>}

        {star.honors.length > 0 && (
          <ul aria-label="代表戰績" className="mt-6 border-t-2 border-white">
            {star.honors.map((h, i) => (
              <li key={i} className="border-b border-white/40 py-2.5 text-lg font-bold leading-snug">
                {h}
              </li>
            ))}
          </ul>
        )}

        {(place || racket) && (
          <div className="mt-5 flex items-center gap-5">
            {place && (
              <div className="min-w-0 flex-1">
                <p className="text-sm text-emerald-100">{star.listed ? '教學地點' : '主場'}</p>
                <p className="text-lg font-bold leading-snug">{place}</p>
              </div>
            )}
            {racket && (
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {/* 官網照片是淺色底，放在深綠場地上會變暗，這裡固定用插圖 */}
                <div className="h-24 shrink-0" style={{ aspectRatio: 84 / 316 }}>
                  <RacketArt color={star.racketColor} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm text-emerald-100">主武器</p>
                  <p className="break-words text-lg font-bold leading-snug">{racket.name}</p>
                  <p className="text-sm">{BRANDS[racket.brand]}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {facts.length > 0 && (
          <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5">
            {facts.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-emerald-100">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        )}
        {children}
      </div>
    </article>
  )
}

export function StarTile({ star, venue }) {
  const place = venue?.name || star.place
  return (
    <Link
      to={`/stars/${star.id}`}
      className="group block rounded-xl p-2 text-center text-white outline-none focus-visible:ring-2 focus-visible:ring-white"
    >
      <StarPoster
        id={star.id}
        name={star.name}
        city={cityLine(venue, star.city)}
        kit={star.kit}
        className="mx-auto w-full max-w-[15rem] transition-transform duration-200 group-hover:-translate-y-1.5 motion-reduce:transition-none"
      />
      <span className="mt-3 block text-lg font-bold leading-tight">
        {star.name}
      </span>
      {star.style && <span className="block text-[#ffd02e]">{TYPES[star.style].name}</span>}
      {place && <span className="mt-0.5 block text-sm text-emerald-100">{place}</span>}
    </Link>
  )
}
