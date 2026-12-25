// The daily check answers and the caregiver's place in the steps, saved on this phone.
import { addDays, daysBetween } from './checkup.ts'

// The daily check answers. A key is left out until the caregiver answers it.
export type DailyCheck = { incision?: 'fine' | 'off'; dressingChanged?: boolean }

// The phone's local date as "YYYY-MM-DD". Saved data is kept per guide per day,
// so each day starts fresh.
export function localDate(d = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function placeKey(code: string) {
  return `place:${code}:${localDate()}`
}

function dailyKey(code: string, date: string) {
  return `daily:${code}:${date}`
}

// Today's answers, or {} when there are none. Anything missing, broken or
// unexpected counts as "not answered" instead of crashing the page.
export function loadDaily(code: string, date: string): DailyCheck {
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
export function saveDaily(code: string, date: string, check: DailyCheck) {
  try {
    localStorage.setItem(dailyKey(code, date), JSON.stringify(check))
  } catch {
    // Storage full or blocked (some private modes): the answer still shows, it just isn't kept.
  }
}

// The step the caregiver was on earlier today, or 0 (the first step).
export function loadPlace(code: string): number {
  const n = Number(localStorage.getItem(placeKey(code)))
  return Number.isInteger(n) && n >= 0 ? n : 0
}

export type SummaryDay = { day: number; date: string; check: DailyCheck }

// Every day from the day they came home (day 0) up to and including today.
export function summaryDays(code: string, home: string, today: string): SummaryDay[] {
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
export function summaryLine(days: SummaryDay[]): string {
  const checked = days.filter((d) => d.check.incision !== undefined)
  const off = days.filter((d) => d.check.incision === 'off')

  const start = `Checked ${checked.length} of ${days.length} ${days.length === 1 ? 'day' : 'days'}`
  if (off.length === 0) return `${start}.`

  const offDays = off.map((d) => d.day).join(', ')
  return `${start}, looked off on ${off.length === 1 ? 'day' : 'days'} ${offDays}.`
}
