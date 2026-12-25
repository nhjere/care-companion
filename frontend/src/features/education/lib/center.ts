// The center's phone number and opening hours.
import { useEffect, useState } from 'react'
import type { Guide } from '../types.ts'

// "+13125550142" -> "(312) 555-0142". Leaves other formats as they are.
export function formatPhone(e164: string) {
  const m = e164.match(/^\+1(\d{3})(\d{3})(\d{4})$/)
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : e164
}

const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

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

// open: whether the center is open now. null when the site has no hours on file,
// so the screen says nothing about hours.
export type CenterStatus = { open: boolean } | null

export function centerStatus(site: Guide['site'], now: Date): CenterStatus {
  if (site.hours.length === 0) return null
  const { weekday, time } = centerClock(site.time_zone, now)
  if (weekday < 0) return null

  // "07:00" <= "08:30" < "17:00": "HH:MM" strings compare correctly as text.
  const hhmm = (t: string) => t.slice(0, 5)
  const open = site.hours.some(
    (h) => h.weekday === weekday && hhmm(h.opens_at) <= time && time < hhmm(h.closes_at),
  )
  return { open }
}

// The time now, updated every minute so "Closed now" changes at closing time.
export function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])
  return now
}
