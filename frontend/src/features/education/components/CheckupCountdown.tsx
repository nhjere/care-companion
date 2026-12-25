import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { daysBetween, shortDate } from '../lib/checkup.ts'
import type { CheckupDates } from '../lib/checkup.ts'
import { CHOICE, CHOICE_INPUT, LINK, SECONDARY_BUTTON } from '../styles.ts'

const DATE_INPUT =
  'block box-border w-full min-h-16 mt-1 px-4 border border-line-strong rounded-md bg-white text-ink ' +
  'font-sans text-cg-body focus-ring'

// Asks for the day the patient came home and the day of their check-up, if they have one.
export function CheckupForm({ initial, today, onSave }: {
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
export function Countdown({ dates, today, onChange }: {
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
