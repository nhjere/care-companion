// Anonymous usage counts. The phone tells the server "opened" or "daily check
// done" for this guide, and the server adds 1 to that day's total.
// Only the event name is sent: never the answers, and no cookies.

type UsageEvent = 'guide_opened' | 'log_saved'

// Events being sent right now, so two quick calls (or React's dev mode running
// an effect twice) don't send the same event twice.
const sending = new Set<string>()

// Sends `event` once per `flag`. The flag is saved on this phone only after the
// server says OK, so a send that fails offline is tried again next time.
async function sendOnce(flag: string, code: string, event: UsageEvent) {
  try {
    if (localStorage.getItem(flag) || sending.has(flag)) return
  } catch {
    return // Storage blocked: we couldn't tell if it was counted, so don't count it.
  }
  sending.add(flag)
  try {
    const response = await fetch(`/api/education/g/${encodeURIComponent(code)}/events/`, {
      method: 'POST',
      credentials: 'omit', // no session cookie: the count can't be tied to anyone
      keepalive: true, // finishes even if the caregiver closes the tab
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event }),
    })
    if (response.ok) localStorage.setItem(flag, '1')
  } catch {
    // Offline, server down or storage full: a missed count must never break the guide.
  } finally {
    sending.delete(flag)
  }
}

// Once per phone, ever: one family refreshing shouldn't look like ten families.
export function countOpen(code: string) {
  return sendOnce(`opened:${code}`, code, 'guide_opened')
}

// Once per phone per day, however often the answers change that day.
export function countDailyCheck(code: string, date: string) {
  return sendOnce(`logged:${code}:${date}`, code, 'log_saved')
}
