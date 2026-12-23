// Caregiver guide, education mode. Schedule and logs stay on this phone.
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import { apiGet } from '../../api/client.ts'
import './EducationGuide.css'

// Matches the JSON from GET /api/education/guides/<id>/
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

type View = 'steps' | 'warnings'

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

// One entry per guide per day, so each day starts with no ticks.
function ticksKey(code: string) {
  const d = new Date()
  return `ticks:${code}:${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

function loadTicks(code: string): Set<string> {
  const text = localStorage.getItem(ticksKey(code))
  if (text === null || text === '') {
    return new Set()
  } else {
    return new Set(text.split(','))
  }
}

// Spec C6: 911 and the center's contact on every screen, loading and errors included.
function EmergencyBar({ site }: { site?: Guide['site'] }) {
  return (
    <div className="cg-bar" role="region" aria-label="Emergency contacts">
      <a className="cg-bar-911" href="tel:911">
        Emergency? Call 911
      </a>
      {site && (
        <a
          className="cg-bar-center"
          href={`tel:${site.callback_number}`}
          aria-label={`Call the center: ${site.name}, ${formatPhone(site.callback_number)}`}
        >
          Call the center
        </a>
      )}
    </div>
  )
}

export default function EducationGuide() {
  const { code } = useParams()
  const [guide, setGuide] = useState<Guide | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<View>('steps')
  const [stepIndex, setStepIndex] = useState(0)
  const [doneSteps, setDoneSteps] = useState<Set<string>>(() => loadTicks(code ?? ''))
  const [checkedSigns, setCheckedSigns] = useState<Set<string>>(new Set())
  
  
  useEffect(() => {
    if (!code) return
    apiGet<Guide>(`/education/guides/${code}/`)
      .then(setGuide)
      .catch((e: Error) => setError(e.message))
  }, [code])

  // Start each new screen at the top.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [view, stepIndex])

  useEffect(() => {
    if (!code) return
    localStorage.setItem(ticksKey(code), Array.from(doneSteps).join(','))
  }, [code, doneSteps])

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

  if (view === 'warnings') {
    const emergencies = warning_signs.filter((w) => w.action === 'call_911')
    const signs = warning_signs.filter((w) => w.action === 'call_center')
    const any911 = emergencies.some((w) => checkedSigns.has(w.id))
    const anyCenter = signs.some((w) => checkedSigns.has(w.id))

    const signRow = (w: WarningSign) => (
      <li key={w.id}>
        <label className={w.action === 'call_911' ? 'cg-sign emergency' : 'cg-sign'}>
          <input
            type="checkbox"
            checked={checkedSigns.has(w.id)}
            onChange={() => setCheckedSigns((prev) => toggled(prev, w.id))}
          />
          <span>
            {w.action === 'call_911' && <strong className="cg-sign-911">Call 911 for this</strong>}
            {w.text}
          </span>
        </label>
      </li>
    )

    return (
      <article className="cg">
        <EmergencyBar site={site} />
        <div className="cg-warnings">
          <header className="cg-warnings-head">
            <button type="button" className="cg-link" onClick={() => setView('steps')}>
              Back to care steps
            </button>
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

        {/* 911 wins when both kinds of sign are ticked. */}
        {any911 ? (
          <div className="cg-alert" role="alert">
            <strong>Call 911 now</strong>
            <span>This could be an emergency.</span>
            <a href="tel:911">Call 911</a>
          </div>
        ) : anyCenter ? (
          <div className="cg-alert" role="alert">
            <strong>Call the center now</strong>
            <span>{site.name}</span>
            <a href={`tel:${site.callback_number}`}>Call {formatPhone(site.callback_number)}</a>
          </div>
        ) : null}
      </article>
    )
  }

  const step = steps[stepIndex]
  const { title, detail } = splitStep(step)
  const isDone = doneSteps.has(step.id)
  const isLast = stepIndex === steps.length - 1

  return (
    <article className="cg">
      <EmergencyBar site={site} />

      <div className="cg-picture">
        {step.image ? <img src={step.image} alt="" /> : <span>Picture of this step goes here</span>}
        <span className="cg-badge">{label}</span>
      </div>

      <section className="cg-step">
        <div className="cg-progress" aria-hidden="true">
          {steps.map((s, i) => (
            <span
              key={s.id}
              className={[doneSteps.has(s.id) && 'done', i === stepIndex && 'current'].filter(Boolean).join(' ')}
            />
          ))}
        </div>
        <div aria-live="polite">
          <p className="cg-count">
            Step {stepIndex + 1} of {steps.length}, {doneSteps.size} ticked
          </p>
          <h1 className={title.length > 60 ? 'cg-title long' : 'cg-title'}>{title}</h1>
          {detail && <p className="cg-detail">{detail}</p>}
        </div>
        <p className="cg-note">{disclaimer ?? "Follow your care team's instructions."}</p>
      </section>

      <div className="cg-actions">
        {/* Ticking records the step. It never moves the caregiver on. */}
        <label className={isDone ? 'cg-ack done' : 'cg-ack'}>
          <input
            type="checkbox"
            checked={isDone}
            onChange={() => setDoneSteps((prev) => toggled(prev, step.id))}
          />
          <span>{step.kind === 'rule' ? 'I understand this' : 'I did this step'}</span>
        </label>

        <div className="cg-nav">
          <button
            type="button"
            className="cg-back"
            aria-label="Back one step"
            disabled={stepIndex === 0}
            onClick={() => setStepIndex((i) => i - 1)}
          >
            <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button
            type="button"
            className="cg-next"
            onClick={() => (isLast ? setView('warnings') : setStepIndex((i) => i + 1))}
          >
            {isLast ? 'Check warning signs' : 'Next step'}
          </button>
        </div>

        {!isLast && (
          <button type="button" className="cg-link centered" onClick={() => setView('warnings')}>
            Check warning signs
          </button>
        )}
      </div>
    </article>
  )
}
