import {
  formatDate,
  hasDates,
  scheduleText,
  taipeiNow,
  upcomingDates,
} from '../utils/schedule'

// 課程時間：一行摘要；多堂課再加上下一堂與可展開的全部日期。
export default function CourseSchedule({ course }) {
  const now = taipeiNow()
  const text = scheduleText(course, now)
  if (!hasDates(course) || course.dates.length === 1) return <>{text || '—'}</>

  const upcoming = upcomingDates(course, now)
  return (
    <>
      <div>{text}</div>
      <details className="text-xs text-slate-500">
        <summary className="cursor-pointer py-0.5">
          {upcoming.length > 0
            ? `下一堂 ${formatDate(upcoming[0], now)}，看全部日期`
            : '看全部日期'}
        </summary>
        <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
          {course.dates.map((d) => (
            <li
              key={d}
              className={upcoming.includes(d) ? '' : 'text-slate-400 line-through'}
            >
              {formatDate(d, now)}
            </li>
          ))}
        </ul>
      </details>
    </>
  )
}
