import type { CenterStatus } from '../lib/center.ts'
import { shortDate } from '../lib/checkup.ts'
import { summaryDays, summaryLine } from '../lib/dailyCheck.ts'
import EmergencyBar from '../components/EmergencyBar.tsx'
import { CONTENT, LINK, NOTE, PAGE, TITLE, TITLE_SIZE } from '../styles.ts'
import type { Guide, View } from '../types.ts'

// Every day's answers since they came home, to show at the check-up.
export default function SummaryScreen({ code, site, status, home, date, setView }: {
  code: string
  site: Guide['site']
  status: CenterStatus
  home: string
  date: string
  setView: (view: View) => void
}) {
  const days = summaryDays(code, home, date)
  return (
    <article className={PAGE}>
      <EmergencyBar site={site} status={status} />
      <section className={CONTENT}>
        <button type="button" className={LINK} onClick={() => setView('today')}>
          Back to today
        </button>
        <h1 className={`${TITLE} ${TITLE_SIZE}`}>Check-up summary</h1>
        <p className="m-0 mt-3 font-bold">{summaryLine(days)}</p>
        <p className={NOTE}>Show this page to your nurse or surgeon.</p>
        <ul className="m-0 mt-5 p-0 list-none">
          {days.map((d) => (
            <li key={d.date} className="py-3 border-b border-line">
              <strong>Day {d.day}</strong> · {shortDate(d.date)}
              <span className="block">
                {d.check.incision === 'fine' && 'Looks fine'}
                {d.check.incision === 'off' && 'Something looked off'}
                {d.check.incision === undefined && 'Not logged'}
              </span>
              {d.check.dressingChanged && <span className="block">Dressing changed</span>}
            </li>
          ))}
        </ul>
      </section>
    </article>
  )
}
