// Caregiver guide, education mode. Schedule and logs stay on this phone.
import { useEffect, useRef, useState } from 'react'
import type { SubmitEvent, TouchEvent } from 'react'
import { useParams } from 'react-router-dom'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import { apiGet } from '../../api/client.ts'
import { addDays, daysBetween, loadDates, saveDates, shortDate } from './checkup.ts'
import type { CheckupDates } from './checkup.ts'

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
// warnings: the warning-sign checklist. summary: every day's answers, to show at the check-up.
type View = 'today' | 'steps' | 'warnings' | 'summary'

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

type SummaryDay = { day: number; date: string; check: DailyCheck }

// Every day from the day they came home (day 0) up to and including today.
function summaryDays(code: string, home: string, today: string): SummaryDay[] {
  try {
    const days: SummaryDay[] = [];
    for (let i = 0; i <= daysBetween(home, today); i++) {
      const date = addDays(home, i)
      days.push({day: i, date, check: loadDaily(code, date)})
    }
    return days
  } catch {
    return []
  }
}

// "Checked 4 of 6 days, looked off on day 3."
function summaryLine(days: SummaryDay[]): string {
  const checked = days.filter((d) => d.check.incision !== undefined)
  const off = days.filter((d) => d.check.incision === 'off')

  const start = `Checked ${checked.length} of ${days.length} ${days.length === 1 ? 'day' : 'days'}`
  if (off.length === 0) return `${start}.`

  const offDays = off.map((d) => d.day).join(', ')
  return `${start}, looked off on ${off.length === 1 ? 'day' : 'days'} ${offDays}.`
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

// --- Styles -----------------------------------------------------------------
// Tailwind classes, using the design system tokens in src/index.css.
// m-0 on h1, p and ul: there's no Tailwind reset yet, so they still have the
// browser's default margins.
// Rule: one class per CSS property on an element. When two classes set the same
// property (two border colors, say), Tailwind's CSS order decides the winner, not
// the order in className. States use prefixes instead (has-checked:, disabled:).

// Hierarchy: bold is for titles, questions and the main button. Sizes are 28, 20, 17
// and 15px. Spacing is 12px inside a group and 32px between groups.

// The page: one phone-width column, white, 20px text.
const PAGE = 'flex flex-col min-h-dvh max-w-[30rem] mx-auto bg-white text-ink font-sans text-cg-body'
// The area under the bar, on every screen but the error and loading ones.
const CONTENT = 'flex-1 pt-6 px-6 pb-6'
// Headings: size is set separately, because step titles are larger.
const TITLE = 'm-0 tracking-[-0.01em]'
const TITLE_SIZE = 'text-cg-title'
const STEP_TITLE_SIZE = 'text-[34px] leading-[38px]'
// Small grey text: notes and disclaimers.
const NOTE = 'm-0 mt-3 text-ink-muted text-st-small'
// A grey line under a choice or question.
const HINT = 'block m-0 mt-1 text-ink-muted text-st-body font-normal'
// Underlined teal text button, e.g. "Warning signs".
const LINK = 'min-h-12 p-0 border-0 bg-transparent text-primary text-st-body underline underline-offset-3 cursor-pointer focus-ring'

// The emergency bar's two links (colors are set on each). White focus ring: the bar is dark.
const BAR_LINK =
  'flex-auto flex flex-col items-center justify-center min-h-12 border rounded-sm ' +
  'text-[17px] leading-5 font-bold no-underline focus-visible:outline-3 focus-visible:outline-white focus-visible:outline-offset-2'

// A big tappable row with a radio or checkbox in it. The whole row shows the focus ring.
const CHOICE =
  'flex items-center gap-4 min-h-16 py-2.5 px-4 border border-line-strong rounded-md cursor-pointer press ' +
  'has-focus-visible:outline-3 has-focus-visible:outline-focus has-focus-visible:outline-offset-3'
const CHOICE_INPUT = 'flex-none size-6 m-0 focus-ring'
// A full-width row between thin lines, with no box around it.
const ROW = 'flex gap-4 w-full min-h-16 py-4 cursor-pointer press'
const DATE_INPUT =
  'block box-border w-full min-h-16 mt-1 px-4 border border-line-strong rounded-md bg-white text-ink ' +
  'font-sans text-cg-body focus-ring'
// A question: a fieldset with the browser's border, padding and margins removed.
const QUESTION = 'mt-8 mx-0 mb-0 p-0 border-0 min-w-0'

// The bottom row, pinned to the bottom of the screen, and its buttons.
const ACTIONS = 'sticky bottom-0 px-6 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] bg-white border-t border-line'
const NAV = 'flex gap-3'
const NAV_BUTTON = 'min-h-14 border border-primary rounded-md cursor-pointer focus-ring press'
const PRIMARY_BUTTON = `${NAV_BUTTON} flex-1 bg-primary text-white text-cg-body font-bold`
const SECONDARY_BUTTON = `${NAV_BUTTON} flex-1 bg-white text-primary text-cg-body`
const BACK_BUTTON =
  `${NAV_BUTTON} flex-none grid place-items-center w-16 p-0 bg-white text-primary ` +
  'disabled:border-line disabled:text-line-strong disabled:cursor-default'

// --- Emergency bar ----------------------------------------------------------

// Spec C6: 911 and the center's contact on every screen, loading and errors included.
// highlightCenter: a "call the center" warning sign is ticked, so that button stands out.
// status: when the center is closed, the button says so.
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
    <div className="sticky top-0 z-2 flex gap-2 px-3 py-2 bg-ink" role="region" aria-label="Emergency contacts">
      <a className={`${BAR_LINK} border-critical bg-critical text-white`} href="tel:911">
        Emergency? Call 911
      </a>
      {site && (
        <a
          // Turns white when a "call the center" sign is ticked, so it stands out on the dark bar.
          className={`${BAR_LINK} ${highlightCenter ? 'border-white bg-white text-ink' : 'border-[#b3c0bc] text-white'}`}
          href={`tel:${site.callback_number}`}
          aria-label={`Call the center${closed ? ' (closed now)' : ''}: ${site.name}, ${formatPhone(site.callback_number)}`}
        >
          Call the center
          {closed && <span className="text-[15px] leading-[18px] font-normal">Closed now</span>}
        </a>
      )}
    </div>
  )
}

// --- Screen -----------------------------------------------------------------

// A sideways swipe at least this long (px) moves one step.
const SWIPE_MIN = 60

// Asks for the day the patient came home and the day of their check-up, if they have one.
function CheckupForm({ initial, today, onSave }: {
  initial: CheckupDates | null
  today: string
  onSave: (dates: CheckupDates) => void
}) {
  const [home, setHome] = useState(initial?.home ?? '')
  const [checkup, setCheckup] = useState(initial?.checkup ?? '')
  const [noCheckup, setNoCheckup] = useState(false)
  const [error, setError] = useState('')

  // The browser checks `required` and `max` before it submits.
  const onSubmit = (e: SubmitEvent) => {
    e.preventDefault()
    if (!noCheckup && daysBetween(home, checkup) < 1) {
      setError('The check-up must be after the day you came home.')
      return
    }
    onSave({ home, checkup: noCheckup ? null : checkup })
  }

  return (
    <form className="grid gap-3 mt-8" onSubmit={onSubmit}>
      <h2 className="m-0 text-cg-body font-bold">Check-up countdown</h2>
      <label>
        Which day did you come home?
        <input
          className={DATE_INPUT}
          type="date"
          required
          max={today}
          value={home}
          onChange={(e) => {
            setHome(e.target.value)
            setError('')
          }}
        />
      </label>
      {!noCheckup && (
        <label>
          When is the check-up?
          <input
            className={DATE_INPUT}
            type="date"
            required
            value={checkup}
            onChange={(e) => {
              setCheckup(e.target.value)
              setError('')
            }}
          />
        </label>
      )}
      <label className={CHOICE}>
        <input
          className={`${CHOICE_INPUT} accent-primary`}
          type="checkbox"
          checked={noCheckup}
          onChange={(e) => {
            setNoCheckup(e.target.checked)
            setError('')
          }}
        />
        <span>I don't have a check-up date yet</span>
      </label>
      {error && (
        <p className="m-0 text-critical text-st-body font-bold" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className={SECONDARY_BUTTON}>
        Save dates
      </button>
    </form>
  )
}

// How far along they are. The day they came home is day 0.
function Countdown({ dates, today, onChange }: {
  dates: CheckupDates
  today: string
  onChange: () => void
}) {
  const { home, checkup } = dates
  const day = daysBetween(home, today)

  let message: string
  if (checkup === null) message = `Day ${day} at home`
  else if (today < checkup) message = `Day ${day} of ${daysBetween(home, checkup)} · Check-up ${shortDate(checkup)}`
  else if (today === checkup) message = 'Your check-up is today'
  else message = `Your check-up was on ${shortDate(checkup)}. Did it move?`

  return (
    <div className="mt-3 text-st-body">
      <div className="flex items-center justify-between gap-4">
        <p className="m-0">{message}</p>
        {/* -my-3: keeps the 48px tap area without adding space around the line. */}
        <button
          type="button"
          className={`${LINK} flex-none -my-3`}
          aria-label={checkup === null ? 'Add date of check-up' : 'Change dates'}
          onClick={onChange}
        >
          {checkup === null ? 'Add date' : 'Change'}
        </button>
      </div>
      {checkup === null && (
        <p className="m-0 mt-1 text-ink-muted">No check-up date yet. Call the center to ask if you need one.</p>
      )}
    </div>
  )
}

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
  const [checkupDates, setCheckupDates] = useState(() => loadDates(code ?? ''))
  const [editingDates, setEditingDates] = useState(false)
  // Set by a tap or swipe and cleared when its animation ends, so coming back to a
  // screen doesn't play it again.
  const [slide, setSlide] = useState<'next' | 'back' | null>(null)
  const [revealing, setRevealing] = useState(false)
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
      <article className={PAGE}>
        <EmergencyBar />
        <div className="py-12 px-6 text-center">
          <h1 className="m-0">Guide not found</h1>
          <p className="m-0">Check the link or scan the QR code again. ({error})</p>
        </div>
      </article>
    )
  }
  if (!guide) {
    return (
      <article className={PAGE}>
        <EmergencyBar />
        <p className="m-0 py-12 px-6 text-center">Loading your guide…</p>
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
    const checkup = checkupDates?.checkup ?? null
    const checkupSoon = checkup !== null && daysBetween(date, checkup) <= 3
    return (
      <article className={PAGE}>
        <EmergencyBar site={site} status={status} />
        <section className={CONTENT}>
          <h1 className={`${TITLE} ${TITLE_SIZE}`}>Today's check</h1>
          {checkupDates && !editingDates ? (
            <Countdown dates={checkupDates} today={date} onChange={() => setEditingDates(true)} />
          ) : (
            <CheckupForm
              initial={checkupDates}
              today={date}
              onSave={(dates) => {
                saveDates(code ?? '', dates)
                setCheckupDates(dates)
                setEditingDates(false)
              }}
            />
          )}

          <fieldset className={QUESTION}>
            <legend className="p-0 text-cg-body font-bold">Did you check the incision today?</legend>
            <div className="grid gap-3 mt-3">
              <label className={`${CHOICE} has-checked:border-success has-checked:bg-success-soft`}>
                <input
                  className={`${CHOICE_INPUT} accent-success`}
                  type="radio"
                  name="incision"
                  checked={check.incision === 'fine'}
                  onChange={() => answer({ incision: 'fine' })}
                />
                <span>Looks fine</span>
              </label>
              <label className={`${CHOICE} has-checked:border-critical has-checked:bg-critical-soft`}>
                <input
                  className={`${CHOICE_INPUT} accent-critical`}
                  type="radio"
                  name="incision"
                  checked={check.incision === 'off'}
                  onChange={() => {
                    answer({ incision: 'off' })
                    setRevealing(true)
                  }}
                />
                <span>Something looks off</span>
              </label>
            </div>
            {check.incision === 'off' && (
              <div
                className={`grid ${revealing ? 'motion-safe:animate-reveal' : ''}`}
                role="status"
                onAnimationEnd={() => setRevealing(false)}
              >
                <div className={revealing ? 'motion-safe:animate-reveal-clip' : ''}>
                  <p className="m-0 pt-3 text-st-body">Check the warning signs, and call the center if any of them match.</p>
                  <button type="button" className={`${SECONDARY_BUTTON} w-full mt-3`} onClick={() => setView('warnings')}>
                    Check warning signs
                  </button>
                </div>
              </div>
            )}
          </fieldset>

          <div className="mt-8 border-y border-line">
            <label className={`${ROW} items-start`}>
              <input
                className={`${CHOICE_INPUT} relative top-0.5 accent-success`}
                type="checkbox"
                checked={check.dressingChanged === true}
                onChange={(e) => answer({ dressingChanged: e.target.checked })}
              />
              <span>
                I changed the dressing today
                <span className={HINT}>Only if your care team told you to.</span>
              </span>
            </label>
          </div>

          {/* Stands out from 3 days before the check-up. */}
          {checkupDates && (
            <button
              type="button"
              className={`${ROW} items-center justify-between border-0 border-b border-line text-left focus-ring ${
                checkupSoon ? 'px-4 bg-primary-soft text-primary font-bold' : 'px-0 bg-transparent text-ink'
              }`}
              onClick={() => setView('summary')}
            >
              Check-up summary
              <svg
                aria-hidden="true"
                className="flex-none text-primary"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 5l7 7-7 7" />
              </svg>
            </button>
          )}

          <p className={NOTE}>Your answers stay on this phone. You can change them any time today.</p>
        </section>

        <div className={ACTIONS}>
          <div className={NAV}>
            <button type="button" className={SECONDARY_BUTTON} onClick={() => setView('warnings')}>
              Warning signs
            </button>
            <button type="button" className={PRIMARY_BUTTON} onClick={() => setView('steps')}>
              Care steps
            </button>
          </div>
        </div>
      </article>
    )
  }

  if (current === 'summary' && checkupDates) {
    const days = summaryDays(code ?? '', checkupDates.home, date)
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

  if (current === 'warnings') {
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

  // The saved step may be past the end if the guide changed; show its last step then.
  const index = Math.min(stepIndex, steps.length - 1)
  const step = steps[index]
  const { title, detail } = splitStep(step)
  const isFirst = index === 0
  const isLast = index === steps.length - 1

  // Before the first step and after the last one is Today, for guides that have it.
  const goBack = () => {
    if (!isFirst) {
      setSlide('back')
      setStepIndex(index - 1)
    } else if (hasToday) setView('today')
  }
  const goNext = () => {
    if (!isLast) {
      setSlide('next')
      setStepIndex(index + 1)
    } else setView(hasToday ? 'today' : 'warnings')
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
    <article className={PAGE}>
      <EmergencyBar site={site} status={status} />

      {/* Picture and instruction: swipe left or right here to change steps. */}
      <div className="flex-1 flex flex-col touch-pan-y" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className="relative flex-none grid place-items-center h-54 bg-primary-soft text-ink-muted text-[17px]">
          {step.image ? (
            <img className="absolute inset-0 size-full object-cover" src={step.image} alt="" />
          ) : (
            <span>Picture of this step goes here</span>
          )}
          <span className="absolute left-4 top-3 px-3 py-1 rounded-full bg-white text-ink text-st-small font-bold">
            {label}
          </span>
        </div>

        <section className={CONTENT}>
          {hasToday && (
            <button type="button" className={`${LINK} block -mt-3 mb-1`} onClick={() => setView('today')}>
              Back to today
            </button>
          )}
          {/* Step bars. The current one has a dark ring (a white gap, then ink). */}
          <div className="flex gap-2" aria-hidden="true">
            {steps.map((s, i) => (
              <span
                key={s.id}
                className={`flex-1 h-1.5 rounded-full bg-line ${
                  i === index ? 'shadow-[0_0_0_2px_#fff,0_0_0_4px_var(--color-ink)]' : ''
                }`}
              />
            ))}
          </div>
          {/* Warning signs link sits here on every step, so the bottom buttons never change shape. */}
          <div className="flex justify-between items-center gap-3 mt-1">
            <p className="m-0 text-ink-muted text-st-body" aria-live="polite">
              Step {index + 1} of {steps.length}
            </p>
            <button type="button" className={LINK} onClick={() => setView('warnings')}>
              Warning signs
            </button>
          </div>
          <div aria-live="polite">
            {/* The key makes each step a new element, so its animation starts over. */}
            <div
              key={step.id}
              className={
                slide === 'next'
                  ? 'motion-safe:animate-step-next'
                  : slide === 'back'
                    ? 'motion-safe:animate-step-back'
                    : ''
              }
              onAnimationEnd={() => setSlide(null)}
            >
              <h1 className={`${TITLE} mt-2 ${title.length > 60 ? 'text-[26px] leading-8' : STEP_TITLE_SIZE}`}>{title}</h1>
              {detail && <p className="m-0 mt-2.5 text-[22px] leading-[30px]">{detail}</p>}
            </div>
          </div>
          <p className={NOTE}>{disclaimer ?? "Follow your care team's instructions."}</p>
        </section>
      </div>

      <div className={ACTIONS}>
        <div className={NAV}>
          <button
            type="button"
            className={BACK_BUTTON}
            aria-label={isFirst && hasToday ? 'Back to today' : 'Back one step'}
            disabled={isFirst && !hasToday}
            onClick={goBack}
          >
            <svg
              aria-hidden="true"
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button type="button" className={PRIMARY_BUTTON} onClick={goNext}>
            {isLast ? (hasToday ? 'Back to today' : 'Check warning signs') : 'Next step'}
          </button>
        </div>
      </div>
    </article>
  )
}
