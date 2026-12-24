// Caregiver guide, education mode. Schedule and logs stay on this phone.
import { useEffect, useRef, useState } from 'react'
import type { TouchEvent } from 'react'
import { useParams } from 'react-router-dom'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import { apiGet } from '../../api/client.ts'
import './EducationGuide.css'

// Matches the JSON from GET /api/education/g/<code>/
type Step = {
  id: string
  text: string
  source?: string
  // Optional display fields. Without them the screen falls back to `text`.
  title?: string
  detail?: string
  kind?: 'action' | 'rule'
  image?: string
}

type LogField = {
  id: string
  label: string
  type: 'choice' | 'number'
  choices?: string[]
  min?: number
  max?: number
}

type WarningSign = {
  id: string
  text: string
  action: 'call_center' | 'call_911'
  source?: string
}

// weekday: 0 = Monday ... 6 = Sunday (Django's SiteHours). Times are "HH:MM:SS".
type SiteHours = { weekday: number; opens_at: string; closes_at: string }

type Guide = {
  id: number
  title: string
  task_type: string
  version: number
  content: {
    label: string
    disclaimer?: string
    steps: Step[]
    log_fields: LogField[]
    warning_signs: WarningSign[]
  }
  site: {
    name: string
    callback_number: string
    time_zone: string
    after_hours_text: string
    hours: SiteHours[]
  }
}

// today: the short daily check (incision guide only). steps: one step at a time.
// warnings: the warning-sign checklist.
type View = 'today' | 'steps' | 'warnings'

// Only this guide asks the daily check questions. Others open on the steps.
const DAILY_CHECK_TASK = 'incision_care'

// The daily check answers. A key is left out until the caregiver answers it.
type DailyCheck = { incision?: 'fine' | 'off'; dressingChanged?: boolean }

// "+13125550142" -> "(312) 555-0142". Leaves other formats as they are.
function formatPhone(e164: string) {
  const m = e164.match(/^\+1(\d{3})(\d{3})(\d{4})$/)
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : e164
}

// A step's headline and detail. Older guides only have `text`, so use its
// first sentence as the headline and the rest as the detail.
function splitStep(step: Step) {
  if (step.title) return { title: step.title, detail: step.detail ?? '' }
  const m = step.text.match(/^(.+?[.!?])\s+(.+)$/s)
  return m ? { title: m[1], detail: m[2] } : { title: step.text, detail: '' }
}

// Returns a copy of the set with the id added, or removed if it was there.
function toggled(set: Set<string>, id: string) {
  const next = new Set(set)
  if (!next.delete(id)) next.add(id)
  return next
}

// The phone's local date as "YYYY-MM-DD". Saved data is kept per guide per day,
// so each day starts fresh.
function localDate(d = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function placeKey(code: string) {
  return `place:${code}:${localDate()}`
}

function dailyKey(code: string, date: string) {
  return `daily:${code}:${date}`
}

// Today's answers, or {} when there are none. Anything missing, broken or
// unexpected counts as "not answered" instead of crashing the page.
function loadDaily(code: string, date: string): DailyCheck {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(dailyKey(code, date)) ?? '{}')
    if (typeof parsed !== 'object' || parsed === null) return {}
    const { incision, dressingChanged } = parsed as Record<string, unknown>
    const check: DailyCheck = {}
    if (incision === 'fine' || incision === 'off') check.incision = incision
    if (typeof dressingChanged === 'boolean') check.dressingChanged = dressingChanged
    return check
  } catch {
    return {}
  }
}

// On this phone only: the answers are never sent to the server or logged.
function saveDaily(code: string, date: string, check: DailyCheck) {
  try {
    localStorage.setItem(dailyKey(code, date), JSON.stringify(check))
  } catch {
    // Storage full or blocked (some private modes): the answer still shows, it just isn't kept.
  }
}

// The step the caregiver was on earlier today, or 0 (the first step).
function loadPlace(code: string): number {
  const n = Number(localStorage.getItem(placeKey(code)))
  return Number.isInteger(n) && n >= 0 ? n : 0
}

// --- Center hours -----------------------------------------------------------

const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

// The weekday (0 = Monday) and "HH:MM" right now at the center, whatever the phone's time zone.
function centerClock(timeZone: string, now: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return { weekday: SHORT_DAYS.indexOf(part('weekday')), time: `${part('hour')}:${part('minute')}` }
}

// "13:00:00" -> "1:00 PM"
function formatTime(hms: string) {
  const [h, m] = hms.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

// open: whether the center is open now. nextOpen: e.g. "tomorrow at 7:00 AM".
// null when the site has no hours on file, so the screen says nothing about hours.
type CenterStatus = { open: boolean; nextOpen: string | null } | null

function centerStatus(site: Guide['site'], now: Date): CenterStatus {
  if (site.hours.length === 0) return null
  const { weekday, time } = centerClock(site.time_zone, now)
  if (weekday < 0) return null

  // "07:00" <= "08:30" < "17:00": "HH:MM" strings compare correctly as text.
  const hhmm = (t: string) => t.slice(0, 5)
  const open = site.hours.some(
    (h) => h.weekday === weekday && hhmm(h.opens_at) <= time && time < hhmm(h.closes_at),
  )
  if (open) return { open: true, nextOpen: null }

  // Next opening: later today, else the next day with hours (up to a week ahead).
  for (let i = 0; i <= 7; i++) {
    const day = (weekday + i) % 7
    const windows = site.hours
      .filter((h) => h.weekday === day && (i > 0 || hhmm(h.opens_at) > time))
      .sort((a, b) => a.opens_at.localeCompare(b.opens_at))
    if (windows.length > 0) {
      const when = i === 0 ? 'today' : i === 1 ? 'tomorrow' : DAY_NAMES[day]
      return { open: false, nextOpen: `${when} at ${formatTime(windows[0].opens_at)}` }
    }
  }
  return { open: false, nextOpen: null }
}

// The time now, updated every minute so "Closed now" changes at closing time.
function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])
  return now
}

// --- Emergency bar ----------------------------------------------------------

// Spec C6: 911 and the center's contact on every screen, loading and errors included.
// highlightCenter: a "call the center" warning sign is ticked, so that button stands out.
// status: when the center is closed, the button says so and a line under the bar
// says when it opens and what to do after hours.
function EmergencyBar({
  site,
  status = null,
  highlightCenter = false,
}: {
  site?: Guide['site']
  status?: CenterStatus
  highlightCenter?: boolean
}) {
  const closed = status !== null && !status.open
  return (
    <>
      <div className="cg-bar" role="region" aria-label="Emergency contacts">
        <a className="cg-bar-911" href="tel:911">
          Emergency? Call 911
        </a>
        {site && (
          <a
            className={highlightCenter ? 'cg-bar-center highlight' : 'cg-bar-center'}
            href={`tel:${site.callback_number}`}
            aria-label={`Call the center${closed ? ' (closed now)' : ''}: ${site.name}, ${formatPhone(site.callback_number)}`}
          >
            Call the center
            {closed && <span className="cg-bar-closed">Closed now</span>}
          </a>
        )}
      </div>
      {site && closed && (
        <p className="cg-hours">
          <strong>The center is closed{status.nextOpen ? ` until ${status.nextOpen}` : ''}.</strong>{' '}
          {site.after_hours_text}
        </p>
      )}
    </>
  )
}

// --- Screen -----------------------------------------------------------------

// A sideways swipe at least this long (px) moves one step.
const SWIPE_MIN = 60

export default function EducationGuide() {
  const { code } = useParams()
  const [guide, setGuide] = useState<Guide | null>(null)
  const [error, setError] = useState<string | null>(null)
  // null until the caregiver moves: then the start screen depends on the guide (see below).
  const [view, setView] = useState<View | null>(null)
  const [stepIndex, setStepIndex] = useState(() => loadPlace(code ?? ''))
  const [checkedSigns, setCheckedSigns] = useState<Set<string>>(new Set())
  const now = useNow()
  // The answers, with the date they belong to. Past midnight the date no longer
  // matches, so the screen reads the new day's (empty) answers instead.
  const [daily, setDaily] = useState(() => ({ date: localDate(), check: loadDaily(code ?? '', localDate()) }))
  const touchStart = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    if (!code) return
    apiGet<Guide>(`/education/g/${code}/`)
      .then(setGuide)
      .catch((e: Error) => setError(e.message))
  }, [code])

  // Start each new screen at the top.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [view, stepIndex])

  // Save the current step, so closing the tab doesn't lose the caregiver's place.
  useEffect(() => {
    if (!code) return
    localStorage.setItem(placeKey(code), String(stepIndex))
  }, [code, stepIndex])

  if (error) {
    return (
      <article className="cg">
        <EmergencyBar />
        <div className="cg-message">
          <h1>Guide not found</h1>
          <p>Check the link or scan the QR code again. ({error})</p>
        </div>
      </article>
    )
  }
  if (!guide) {
    return (
      <article className="cg">
        <EmergencyBar />
        <p className="cg-message">Loading your guide…</p>
      </article>
    )
  }

  const { steps, warning_signs, label, disclaimer } = guide.content
  const { site } = guide
  const status = centerStatus(site, now)
  const centerClosed = status !== null && !status.open

  const hasToday = guide.task_type === DAILY_CHECK_TASK
  const current: View = view ?? (hasToday ? 'today' : 'steps')

  const date = localDate(now)
  const check = daily.date === date ? daily.check : loadDaily(code ?? '', date)
  // Saves only here, when the caregiver answers: opening the page saves nothing.
  const answer = (change: DailyCheck) => {
    const next = { ...check, ...change }
    setDaily({ date, check: next })
    saveDaily(code ?? '', date, next)
  }

  if (current === 'today') {
    return (
      <article className="cg">
        <EmergencyBar site={site} status={status} />
        <section className="cg-step cg-today">
          <h1 className="cg-title">Today's check</h1>
          <p className="cg-note">Your answers stay on this phone. You can change them any time today.</p>

          <fieldset className="cg-q">
            <legend>Did you check the incision today?</legend>
            <div className="cg-choices">
              <label className="cg-choice fine">
                <input
                  type="radio"
                  name="incision"
                  checked={check.incision === 'fine'}
                  onChange={() => answer({ incision: 'fine' })}
                />
                <span>Looks fine</span>
              </label>
              <label className="cg-choice off">
                <input
                  type="radio"
                  name="incision"
                  checked={check.incision === 'off'}
                  onChange={() => {
                    answer({ incision: 'off' })
                    setView('warnings')
                  }}
                />
                <span>Something looks off</span>
              </label>
            </div>
            {check.incision === 'off' && (
              <p className="cg-hint">Check the warning signs, and call the center if any of them match.</p>
            )}
          </fieldset>

          <fieldset className="cg-q">
            <legend className="cg-sr-only">Dressing</legend>
            <label className={check.dressingChanged ? 'cg-ack done' : 'cg-ack'}>
              <input
                type="checkbox"
                checked={check.dressingChanged === true}
                onChange={(e) => answer({ dressingChanged: e.target.checked })}
              />
              <span>
                I changed the dressing today
                <span className="cg-hint">Only if your care team told you to.</span>
              </span>
            </label>
          </fieldset>
        </section>

        <div className="cg-actions">
          <div className="cg-nav">
            <button type="button" className="cg-secondary" onClick={() => setView('warnings')}>
              Warning signs
            </button>
            <button type="button" className="cg-next" onClick={() => setView('steps')}>
              Care steps
            </button>
          </div>
        </div>
      </article>
    )
  }

  if (current === 'warnings') {
    const emergencies = warning_signs.filter((w) => w.action === 'call_911')
    const signs = warning_signs.filter((w) => w.action === 'call_center')
    const any911 = emergencies.some((w) => checkedSigns.has(w.id))
    const anyCenter = signs.some((w) => checkedSigns.has(w.id))

    const signRow = (w: WarningSign) => {
      const checked = checkedSigns.has(w.id)
      return (
        <li key={w.id} className={checked ? 'checked' : undefined}>
          <label className={w.action === 'call_911' ? 'cg-sign emergency' : 'cg-sign'}>
            <input
              type="checkbox"
              checked={checked}
              onChange={() => setCheckedSigns((prev) => toggled(prev, w.id))}
            />
            <span>
              {w.action === 'call_911' && <strong className="cg-sign-911">Call 911 for this</strong>}
              {w.text}
            </span>
          </label>
          {/* What to do, right under the sign that was ticked. */}
          {checked && w.action === 'call_center' && (
            <div className="cg-sign-call">
              <a href={`tel:${site.callback_number}`}>
                Call the center about this: {formatPhone(site.callback_number)}
              </a>
              {centerClosed && site.after_hours_text && <p>{site.after_hours_text}</p>}
            </div>
          )}
        </li>
      )
    }

    return (
      <article className="cg">
        <EmergencyBar site={site} status={status} highlightCenter={anyCenter && !any911} />
        <div className="cg-warnings">
          <header className="cg-warnings-head">
            <div className="cg-links">
              {hasToday && (
                <button type="button" className="cg-link" onClick={() => setView('today')}>
                  Back to today
                </button>
              )}
              <button type="button" className="cg-link" onClick={() => setView('steps')}>
                {hasToday ? 'Care steps' : 'Back to care steps'}
              </button>
            </div>
            <h1 className="cg-title">Notice any of these today?</h1>
          </header>
          <ul className="cg-signs">
            {emergencies.map(signRow)}
            {signs.map(signRow)}
          </ul>
          <footer className="cg-note">
            <p>{label}</p>
            {site.after_hours_text && <p>{site.after_hours_text}</p>}
            <p>{disclaimer ?? "Follow your care team's instructions."}</p>
          </footer>
        </div>

        {/* A ticked 911 sign gets the full red panel. A ticked center sign gets a
            call link under it and lights up "Call the center" in the top bar. */}
        {any911 && (
          <div className="cg-alert" role="alert">
            <strong>Call 911 now</strong>
            <span>This could be an emergency.</span>
            <a href="tel:911">Call 911</a>
          </div>
        )}
        {/* Screen readers still hear it, since the highlight is only visual. */}
        <p className="cg-sr-only" role="status">
          {anyCenter && !any911 ? `Call the center: ${formatPhone(site.callback_number)}` : ''}
        </p>
      </article>
    )
  }

  // The saved step may be past the end if the guide changed; show its last step then.
  const index = Math.min(stepIndex, steps.length - 1)
  const step = steps[index]
  const { title, detail } = splitStep(step)
  const isFirst = index === 0
  const isLast = index === steps.length - 1

  // Before the first step and after the last one is Today, for guides that have it.
  const goBack = () => {
    if (!isFirst) setStepIndex(index - 1)
    else if (hasToday) setView('today')
  }
  const goNext = () => {
    if (!isLast) setStepIndex(index + 1)
    else setView(hasToday ? 'today' : 'warnings')
  }

  // Swipe left for the next step, right for the one before. Mostly-vertical
  // movement is a scroll, not a swipe.
  const onTouchStart = (e: TouchEvent) => {
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }
  const onTouchEnd = (e: TouchEvent) => {
    const start = touchStart.current
    touchStart.current = null
    if (!start) return
    const dx = e.changedTouches[0].clientX - start.x
    const dy = e.changedTouches[0].clientY - start.y
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * 1.5) return
    if (dx < 0) goNext()
    else goBack()
  }

  return (
    <article className="cg">
      <EmergencyBar site={site} status={status} />

      <div className="cg-swipe" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className="cg-picture">
          {step.image ? <img src={step.image} alt="" /> : <span>Picture of this step goes here</span>}
          <span className="cg-badge">{label}</span>
        </div>

        <section className="cg-step">
          {hasToday && (
            <button type="button" className="cg-link cg-step-top" onClick={() => setView('today')}>
              Back to today
            </button>
          )}
          <div className="cg-progress" aria-hidden="true">
            {steps.map((s, i) => (
              <span key={s.id} className={i === index ? 'current' : undefined} />
            ))}
          </div>
          {/* Warning signs link sits here on every step, so the bottom buttons never change shape. */}
          <div className="cg-step-head">
            <p className="cg-count" aria-live="polite">
              Step {index + 1} of {steps.length}
            </p>
            <button type="button" className="cg-link" onClick={() => setView('warnings')}>
              Warning signs
            </button>
          </div>
          <div aria-live="polite">
            <h1 className={title.length > 60 ? 'cg-title long' : 'cg-title'}>{title}</h1>
            {detail && <p className="cg-detail">{detail}</p>}
          </div>
          <p className="cg-note">{disclaimer ?? "Follow your care team's instructions."}</p>
        </section>
      </div>

      <div className="cg-actions">
        <div className="cg-nav">
          <button
            type="button"
            className="cg-back"
            aria-label={isFirst && hasToday ? 'Back to today' : 'Back one step'}
            disabled={isFirst && !hasToday}
            onClick={goBack}
          >
            <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button type="button" className="cg-next" onClick={goNext}>
            {isLast ? (hasToday ? 'Back to today' : 'Check warning signs') : 'Next step'}
          </button>
        </div>
      </div>
    </article>
  )
}
