import { useEffect, useState } from 'react'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import { ApiError, apiGet } from '../../api/client.ts'
import StaffHeader from './StaffHeader.tsx'
import type { Me } from './StaffHeader.tsx'
import { BUTTON, COLUMN, MESSAGE, PAGE, signInUrl } from './styles.ts'

// Staff usage page: are families using the guides we hand out?
// All-time, anonymous counts per guide version. Nothing here is about a patient.

// GET /api/education/usage/ — one row per version, a guide's versions together, newest first.
type Usage = {
  id: number
  title: string
  task_type: string
  version: number
  status: 'approved' | 'retired'
  qr_shown: number
  phones_opened: number
  daily_checks: number
}

type Load =
  | { state: 'loading' }
  | { state: 'signed-out' }
  | { state: 'error'; message: string }
  | { state: 'ready'; me: Me; rows: Usage[] }

// Cells: numbers right-aligned with equal-width digits, so columns line up.
const HEAD = 'py-3 px-3 first:pl-0 last:pr-0 border-b border-line-strong text-st-small font-bold text-ink-muted'
const CELL = 'py-3 px-3 first:pl-0 last:pr-0 border-b border-line align-top'
const NUMBER = 'text-right tabular-nums'

export default function UsagePage() {
  const [load, setLoad] = useState<Load>({ state: 'loading' })

  useEffect(() => {
    let cancelled = false
    Promise.all([apiGet<Me>('/core/me/'), apiGet<Usage[]>('/education/usage/')])
      .then(([me, rows]) => {
        if (!cancelled) setLoad({ state: 'ready', me, rows })
      })
      .catch((e: unknown) => {
        if (cancelled) return
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
          setLoad({ state: 'signed-out' })
        } else {
          setLoad({ state: 'error', message: e instanceof Error ? e.message : String(e) })
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  const me = load.state === 'ready' ? load.me : null

  return (
    <div className={PAGE}>
      <StaffHeader me={me} />

      <main className={`${COLUMN} flex flex-col flex-1 gap-8 py-8`}>
        <div>
          <h1 className="m-0 text-cg-title font-bold tracking-[-0.01em]">Guide usage</h1>
          <p className="m-0 mt-1 text-ink-muted">Are families using the guides you hand out?</p>
        </div>

        {load.state === 'loading' && <p className="m-0 text-ink-muted">Loading usage…</p>}

        {load.state === 'signed-out' && (
          <section className={MESSAGE}>
            <p className="m-0">Sign in to see guide usage.</p>
            <a className={BUTTON} href={signInUrl('/staff/usage')}>
              Sign in
            </a>
          </section>
        )}

        {load.state === 'error' && (
          <section className={MESSAGE} role="alert">
            <p className="m-0">Couldn't load usage. Refresh to try again.</p>
            <p className="m-0 text-st-small text-ink-muted">({load.message})</p>
          </section>
        )}

        {load.state === 'ready' && load.rows.length === 0 && (
          <section className={MESSAGE}>
            <p className="m-0">No approved guides at {load.me.site ?? 'your site'} yet.</p>
            <p className="m-0 text-st-small text-ink-muted">Counts show up here once a guide is approved and handed off.</p>
          </section>
        )}

        {load.state === 'ready' && load.rows.length > 0 && (
          <>
            {/* Scrolls sideways on a very narrow phone instead of squashing the numbers. */}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <caption className="sr-only">Usage per guide version, all time</caption>
                <thead>
                  <tr>
                    <th scope="col" className={HEAD}>Guide</th>
                    <th scope="col" className={`${HEAD} ${NUMBER}`}>QR shown</th>
                    <th scope="col" className={`${HEAD} ${NUMBER}`}>Phones opened</th>
                    <th scope="col" className={`${HEAD} ${NUMBER}`}>Daily checks</th>
                  </tr>
                </thead>
                <tbody>
                  {load.rows.map((row) => (
                    <tr key={row.id}>
                      <th scope="row" className={`${CELL} font-normal`}>
                        <span className="block font-bold">{row.title}</span>
                        <span className="block text-st-small text-ink-muted">
                          v{row.version} · {row.status === 'approved' ? 'Current' : 'Retired'}
                        </span>
                      </th>
                      <td className={`${CELL} ${NUMBER}`}>{row.qr_shown}</td>
                      <td className={`${CELL} ${NUMBER}`}>{row.phones_opened}</td>
                      <td className={`${CELL} ${NUMBER}`}>{row.daily_checks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <section className="flex flex-col gap-3 text-st-small text-ink-muted">
              <h2 className="m-0 text-st-body font-bold text-ink">How these are counted</h2>
              <ul className="m-0 pl-5 flex flex-col gap-1">
                <li><b className="text-ink">QR shown:</b> each time a nurse pressed "Make QR code".</li>
                <li><b className="text-ink">Phones opened:</b> each phone counts once, the first time it opens the guide.</li>
                <li><b className="text-ink">Daily checks:</b> once per phone per day, when someone answers how the incision looks.</li>
              </ul>
              <p className="m-0">
                Totals since the guide was approved. A phone counts again if its browser data is cleared or the guide
                is opened in a private window, so treat these as close estimates. Retired versions keep counting
                because their QR codes still work. No patient information is collected.
              </p>
            </section>
          </>
        )}
      </main>
    </div>
  )
}
