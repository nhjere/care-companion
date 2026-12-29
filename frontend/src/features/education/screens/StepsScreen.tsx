import { useRef, useState } from 'react'
import type { TouchEvent } from 'react'
import type { CenterStatus } from '../lib/center.ts'
import EmergencyBar from '../components/EmergencyBar.tsx'
import UpdatedGuideNote from '../components/UpdatedGuideNote.tsx'
import {
  ACTIONS, BACK_BUTTON, CONTENT, LINK, NAV, NOTE, PAGE, PRIMARY_BUTTON, STEP_TITLE_SIZE, TITLE,
} from '../styles.ts'
import type { Guide, Step, View } from '../types.ts'

// A sideways swipe at least this long (px) moves one step.
const SWIPE_MIN = 60

// A step's headline and detail. Older guides only have `text`, so use its
// first sentence as the headline and the rest as the detail.
function splitStep(step: Step) {
  if (step.title) return { title: step.title, detail: step.detail ?? '' }
  const m = step.text.match(/^(.+?[.!?])\s+(.+)$/s)
  return m ? { title: m[1], detail: m[2] } : { title: step.text, detail: '' }
}

// The care steps, one at a time.
export default function StepsScreen({ guide, status, hasToday, stepIndex, setStepIndex, setView }: {
  guide: Guide
  status: CenterStatus
  hasToday: boolean
  stepIndex: number
  setStepIndex: (index: number) => void
  setView: (view: View) => void
}) {
  // Set by a tap or swipe and cleared when its animation ends, so coming back to
  // this screen doesn't play it again.
  const [slide, setSlide] = useState<'next' | 'back' | null>(null)
  const touchStart = useRef<{ x: number; y: number } | null>(null)

  const { steps, label, disclaimer } = guide.content
  const { site } = guide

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
      {guide.newer_version !== null && <UpdatedGuideNote />}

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
