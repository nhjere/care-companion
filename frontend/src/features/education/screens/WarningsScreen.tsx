import type { Dispatch, SetStateAction } from 'react'
import { formatPhone } from '../lib/center.ts'
import type { CenterStatus } from '../lib/center.ts'
import EmergencyBar from '../components/EmergencyBar.tsx'
import { LINK, PAGE, TITLE, TITLE_SIZE } from '../styles.ts'
import type { Guide, View, WarningSign } from '../types.ts'

// Returns a copy of the set with the id added, or removed if it was there.
function toggled(set: Set<string>, id: string) {
  const next = new Set(set)
  if (!next.delete(id)) next.add(id)
  return next
}

// The warning-sign checklist, and what to do about each one that's ticked.
export default function WarningsScreen({ guide, status, hasToday, checkedSigns, setCheckedSigns, setView }: {
  guide: Guide
  status: CenterStatus
  hasToday: boolean
  checkedSigns: Set<string>
  setCheckedSigns: Dispatch<SetStateAction<Set<string>>>
  setView: (view: View) => void
}) {
  const { warning_signs, label, disclaimer } = guide.content
  const { site } = guide
  const centerClosed = status !== null && !status.open
  const emergencies = warning_signs.filter((w) => w.action === 'call_911')
  const signs = warning_signs.filter((w) => w.action === 'call_center')
  const any911 = emergencies.some((w) => checkedSigns.has(w.id))
  const anyCenter = signs.some((w) => checkedSigns.has(w.id))

  const signRow = (w: WarningSign) => {
    const checked = checkedSigns.has(w.id)
    return (
      <li key={w.id} className={`border-b border-line ${checked ? 'bg-critical-soft' : ''}`}>
        <label
          className={`flex items-center gap-4 min-h-14 py-3.5 px-6 cursor-pointer ${
            w.action === 'call_911' ? 'bg-critical-soft font-bold' : ''
          }`}
        >
          <input
            className="flex-none size-7 m-0 accent-critical focus-ring"
            type="checkbox"
            checked={checked}
            onChange={() => setCheckedSigns((prev) => toggled(prev, w.id))}
          />
          <span>
            {w.action === 'call_911' && <strong className="block text-critical text-st-body">Call 911 for this</strong>}
            {w.text}
          </span>
        </label>
        {/* What to do, right under the sign that was ticked. */}
        {checked && w.action === 'call_center' && (
          // Indented to line up with the sign's text: 24px padding + 28px box + 16px gap.
          <div className="grid gap-1 pt-0 pr-6 pb-3.5 pl-[68px]">
            <a
              className="inline-flex items-center min-h-11 text-primary text-st-body font-bold focus-ring"
              href={`tel:${site.callback_number}`}
            >
              Call the center about this: {formatPhone(site.callback_number)}
            </a>
            {centerClosed && site.after_hours_text && (
              <p className="m-0 text-ink-muted text-st-small">{site.after_hours_text}</p>
            )}
          </div>
        )}
      </li>
    )
  }

  return (
    <article className={PAGE}>
      <EmergencyBar site={site} status={status} highlightCenter={anyCenter && !any911} />
      <div className="flex-1">
        <header className="pt-2 px-6 pb-4">
          <div className="flex flex-wrap gap-x-6">
            {hasToday && (
              <button type="button" className={LINK} onClick={() => setView('today')}>
                Back to today
              </button>
            )}
            <button type="button" className={LINK} onClick={() => setView('steps')}>
              {hasToday ? 'Care steps' : 'Back to care steps'}
            </button>
          </div>
          <h1 className={`${TITLE} ${TITLE_SIZE}`}>Notice any of these today?</h1>
        </header>
        <ul className="m-0 p-0 list-none">
          {emergencies.map(signRow)}
          {signs.map(signRow)}
        </ul>
        <footer className="grid gap-2 pt-4 px-6 pb-6 text-ink-muted text-st-small">
          <p className="m-0">{label}</p>
          {site.after_hours_text && <p className="m-0">{site.after_hours_text}</p>}
          <p className="m-0">{disclaimer ?? "Follow your care team's instructions."}</p>
        </footer>
      </div>

      {/* A ticked 911 sign gets the full red panel. A ticked center sign gets a
          call link under it and lights up "Call the center" in the top bar. */}
      {any911 && (
        // Pinned to the bottom, so it shows wherever the ticked sign is.
        <div
          className="sticky bottom-0 flex flex-col pt-4 px-6 pb-[calc(24px+env(safe-area-inset-bottom))] bg-critical text-white text-st-body"
          role="alert"
        >
          <strong className="text-cg-title">Call 911 now</strong>
          <span>This could be an emergency.</span>
          <a
            className="flex items-center justify-center min-h-[60px] mt-3 rounded-lg bg-white text-critical text-[22px] font-bold no-underline focus-visible:outline-3 focus-visible:outline-white focus-visible:outline-offset-3"
            href="tel:911"
          >
            Call 911
          </a>
        </div>
      )}
      {/* Screen readers still hear it, since the highlight is only visual. */}
      <p className="sr-only" role="status">
        {anyCenter && !any911 ? `Call the center: ${formatPhone(site.callback_number)}` : ''}
      </p>
    </article>
  )
}
