import { Link } from 'react-router-dom'
import { feeText, gameState, gameTime, levelText, seating } from '../utils/games'

// 揪團列表的一張卡片，整張都能點。uid 有給時會標示「我開的」「我有報名」。
export default function GameCard({ game, area, now, uid }) {
  const state = gameState(game, now)
  const { rows, left, waiting } = seating(game)
  const mine = rows.find((r) => r.uid === uid)

  let badge = `還缺 ${left} 位`
  if (state === 'full') badge = waiting > 0 ? `額滿，候補 ${waiting} 位` : '額滿，可候補'
  if (state === 'started') badge = '進行中'
  if (state === 'cancelled') badge = '已取消'

  let role = ''
  if (uid && game.host_uid === uid) role = '我開的'
  else if (mine) role = mine.inside > 0 ? '我有報名' : '我在候補'

  return (
    <Link
      to={`/games/${game.id}`}
      className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-4 outline-none hover:border-brand-700 focus-visible:ring-2 focus-visible:ring-brand-500"
    >
      <span className="flex items-start justify-between gap-3">
        <span className="text-[17px] font-bold leading-snug text-slate-800">
          {gameTime(game, now)}
        </span>
        <span
          className={
            'shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ' +
            (state === 'open' ? 'bg-brand-100 text-brand-700' : 'bg-slate-200 text-slate-600')
          }
        >
          {badge}
        </span>
      </span>
      <span className="mt-1 break-words text-[15px] text-slate-700">
        {game.place}
        {area && <span className="text-slate-500">，{area}</span>}
      </span>
      <span className="mt-2 text-sm text-slate-600">
        {levelText(game.levels)}　{feeText(game.fee)}
      </span>
      <span className="mt-1 break-words text-sm text-slate-500">
        團主 {game.host_name}
        {role && <span className="font-bold text-brand-700">　{role}</span>}
      </span>
    </Link>
  )
}
