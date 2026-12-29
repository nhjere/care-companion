import { useState } from 'react'
import type { CenterStatus } from '../lib/center.ts'
import { CheckupForm, Countdown } from '../components/CheckupCountdown.tsx'
import { daysBetween } from '../lib/checkup.ts'
import type { CheckupDates } from '../lib/checkup.ts'
import type { DailyCheck } from '../lib/dailyCheck.ts'
import EmergencyBar from '../components/EmergencyBar.tsx'
import UpdatedGuideNote from '../components/UpdatedGuideNote.tsx'
import {
  ACTIONS, CHOICE, CHOICE_INPUT, CONTENT, HINT, NAV, NOTE, PAGE,
  PRIMARY_BUTTON, QUESTION, ROW, SECONDARY_BUTTON, TITLE, TITLE_SIZE,
} from '../styles.ts'
import type { Guide, View } from '../types.ts'

// The short daily check, with the check-up countdown above it. Incision guide only.
export default function TodayScreen({
  site, status, updated, date, check, answer, checkupDates, editingDates, onEditDates, onSaveDates, setView,
}: {
  site: Guide['site']
  status: CenterStatus
  updated: boolean
  date: string
  check: DailyCheck
  answer: (change: DailyCheck) => void
  checkupDates: CheckupDates | null
  editingDates: boolean
  onEditDates: () => void
  onSaveDates: (dates: CheckupDates) => void
  setView: (view: View) => void
}) {
  // Set by the tap and cleared when the animation ends, so coming back to this
  // screen doesn't play it again.
  const [revealing, setRevealing] = useState(false)
  const checkup = checkupDates?.checkup ?? null
  const checkupSoon = checkup !== null && daysBetween(date, checkup) <= 3
  return (
    <article className={PAGE}>
      <EmergencyBar site={site} status={status} />
      {updated && <UpdatedGuideNote />}
      <section className={CONTENT}>
        <h1 className={`${TITLE} ${TITLE_SIZE}`}>Today's check</h1>
        {checkupDates && !editingDates ? (
          <Countdown dates={checkupDates} today={date} onChange={onEditDates} />
        ) : (
          <CheckupForm
            initial={checkupDates}
            today={date}
            onSave={onSaveDates}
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
