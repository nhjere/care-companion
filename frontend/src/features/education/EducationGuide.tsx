// Caregiver guide, education mode. Schedule and logs stay on this phone.
// This file loads the guide, holds what the screens share, and picks the screen.
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import { apiGet } from '../../api/client.ts'
import { centerStatus, useNow } from './lib/center.ts'
import { loadDates, saveDates } from './lib/checkup.ts'
import { loadDaily, loadPlace, localDate, placeKey, saveDaily } from './lib/dailyCheck.ts'
import type { DailyCheck } from './lib/dailyCheck.ts'
import { countDailyCheck, countOpen } from './lib/usage.ts'
import EmergencyBar from './components/EmergencyBar.tsx'
import StepsScreen from './screens/StepsScreen.tsx'
import { PAGE } from './styles.ts'
import SummaryScreen from './screens/SummaryScreen.tsx'
import TodayScreen from './screens/TodayScreen.tsx'
import type { Guide, View } from './types.ts'
import WarningsScreen from './screens/WarningsScreen.tsx'

// Only this guide asks the daily check questions. Others open on the steps.
const DAILY_CHECK_TASK = 'incision_care'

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

  useEffect(() => {
    if (!code) return
    apiGet<Guide>(`/education/g/${code}/`)
      .then((loaded) => {
        setGuide(loaded)
        void countOpen(code) // only once the guide really loaded, not on "Guide not found"
      })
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
          <h1 className="m-0 pb-5">Guide not found</h1>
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

  const { site } = guide
  const status = centerStatus(site, now)

  const hasToday = guide.task_type === DAILY_CHECK_TASK
  const current: View = view ?? (hasToday ? 'today' : 'steps')

  const date = localDate(now)
  const check = daily.date === date ? daily.check : loadDaily(code ?? '', date)
  // Saves only here, when the caregiver answers: opening the page saves nothing.
  const answer = (change: DailyCheck) => {
    const next = { ...check, ...change }
    setDaily({ date, check: next })
    saveDaily(code ?? '', date, next)
    // "Did the check" means answered the incision question, the same rule the
    // summary uses for "Checked N of M days". Only that fact is sent, not the answer.
    if (code && next.incision !== undefined) void countDailyCheck(code, date)
  }

  if (current === 'today') {
    return (
      <TodayScreen
        site={site}
        status={status}
        updated={guide.newer_version !== null}
        date={date}
        check={check}
        answer={answer}
        checkupDates={checkupDates}
        editingDates={editingDates}
        onEditDates={() => setEditingDates(true)}
        onSaveDates={(dates) => {
          saveDates(code ?? '', dates)
          setCheckupDates(dates)
          setEditingDates(false)
        }}
        setView={setView}
      />
    )
  }

  if (current === 'summary' && checkupDates) {
    return (
      <SummaryScreen
        code={code ?? ''}
        site={site}
        status={status}
        home={checkupDates.home}
        date={date}
        setView={setView}
      />
    )
  }

  if (current === 'warnings') {
    return (
      <WarningsScreen
        guide={guide}
        status={status}
        hasToday={hasToday}
        checkedSigns={checkedSigns}
        setCheckedSigns={setCheckedSigns}
        setView={setView}
      />
    )
  }

  return (
    <StepsScreen
      guide={guide}
      status={status}
      hasToday={hasToday}
      stepIndex={stepIndex}
      setStepIndex={setStepIndex}
      setView={setView}
    />
  )
}
