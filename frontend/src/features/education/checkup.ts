// Whole days from one "YYYY-MM-DD" date to another.
export function daysBetween(from: string, to: string): number {
  const dayNumber = (s: string) => {
    const [y, m, d] = s.split('-').map(Number)
    return Date.UTC(y, m - 1, d) / 86_400_000 // milliseconds in a day
  }
  return dayNumber(to) - dayNumber(from)
}

export type CheckupDates = { home: string; checkup: string | null}

function datesKey(code: string) {
  return `checkup:${code}`
}

export function loadDates(code: string): CheckupDates | null {

    try {
        if (!code) return null;
        const dates = localStorage.getItem(datesKey(code))
        if (!dates) return null;
        const { home, checkup } = JSON.parse(dates) as CheckupDates
        if (!home || typeof home !== 'string') return null
        // null is allowed: the caregiver has no check-up date yet.
        if (checkup !== null && (!checkup || typeof checkup !== 'string')) return null
        return { home, checkup }
            
    } catch {
        return null
    }
}

export function saveDates(code: string, dates: CheckupDates): boolean {
    const datesStr = JSON.stringify(dates) 
    try {
        localStorage.setItem(datesKey(code), datesStr)
        return true
    } catch (err) {
        console.log(err)
        return false
    }
   
}

// "2027-01-07" -> "Jan 7". Built from its parts, because new Date("2027-01-07")
// is UTC and shows the day before in US time zones.
export function shortDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// The date n days after a "YYYY-MM-DD" date.
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}