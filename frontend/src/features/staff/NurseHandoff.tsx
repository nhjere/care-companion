import { useEffect, useState } from 'react'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import { ApiError, apiGet, apiPost } from '../../api/client.ts'

// Nurse screen: pick an approved guide, make its QR code, the caregiver scans it.
// Design: "Nurse: hand off a guide" on the Care guide design directions canvas.

// GET /api/core/me/
type Me = { name: string; role: string; site: string | null }
// GET /api/education/guides/
type GuideSummary = { id: number; title: string; task_type: string; version: number }
// POST /api/education/handoffs/
type Handoff = { code: string; url: string; qr_svg: string }

type Load = | { state: 'loading' }
  | { state: 'signed-out' }
  | { state: 'error'; message: string }
  | { state: 'ready'; me: Me; guides: GuideSummary[] }

// Where DRF's sign-in page sends the nurse back to afterwards.
const SIGN_IN_URL = `/api/auth/login/?next=${encodeURIComponent('/staff')}`

// Styles: Tailwind classes, using the design system tokens in src/index.css.
// m-0 on each h1 and p: there's no Tailwind reset yet, so they still have the
// browser's default margins.

// Primary button, used for "Make QR code" and the "Sign in" link.
const BUTTON =
  'flex-none inline-flex items-center justify-center min-h-12 px-6 py-0 ' +
  'border-2 border-primary rounded-md bg-primary text-on-primary ' +
  'font-sans text-st-body font-bold no-underline cursor-pointer focus-ring ' +
  'disabled:bg-line disabled:border-line disabled:text-ink-muted disabled:cursor-progress'

// White card with a thin border, content centered.
const PANEL =
  'flex flex-col items-center justify-center gap-3 p-6 text-center ' +
  'border border-line rounded-lg bg-surface-raised'

export default function NurseHandoff() {
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [guideId, setGuideId] = useState<number | null>(null)
  const [handoff, setHandoff] = useState<Handoff | null>(null)
  const [making, setMaking] = useState(false)
  const [makeError, setMakeError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([apiGet<Me>('/core/me/'), apiGet<GuideSummary[]>('/education/guides/')])
      .then(([me, guides]) => {
        if (cancelled) return
        setLoad({ state: 'ready', me, guides })
        setGuideId(guides[0]?.id ?? null)
      }).catch((e: unknown) => {
        if (cancelled) return
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
          setLoad({ state: 'signed-out' })
        } else {
          setLoad({ state: 'error', message: e instanceof Error ? e.message : String(e) })
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  // A different guide means the QR on screen no longer matches it.
  function pick(id: number) {
    setGuideId(id)
    setHandoff(null)
    setMakeError(null)
  }

  async function make() {
    if (guideId === null) return
    setMaking(true)
    setMakeError(null)
    try {
      setHandoff(await apiPost<Handoff>('/education/handoffs/', { template_id: guideId }))
    } catch (e) {
      setHandoff(null)
      setMakeError(e instanceof Error ? e.message : String(e))
    } finally {
      setMaking(false)
    }
  }

  const me = load.state === 'ready' ? load.me : null

  return (
    <div className="flex flex-col min-h-dvh bg-surface text-ink font-sans text-st-body">
      <header className="flex flex-wrap justify-between items-center gap-x-6 gap-y-2 px-8 py-4 border-b border-line bg-surface-raised">
        <span className="font-bold">Care Companion</span>
        {me && (
          <span className="text-st-small text-ink-muted">
            {me.name}
            {me.site && ` · ${me.site}`}
          </span>
        )}
      </header>

      <main className="flex flex-col flex-1 gap-6 w-full max-w-[600px] mx-auto px-4 py-8">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <h1 className="m-0 text-st-title font-bold">Hand off a guide</h1>
          <span className="px-2 py-0.5 border border-current rounded-full bg-surface text-ink-muted text-chip font-bold whitespace-nowrap">
            Sample, not for clinical use
          </span>
        </div>

        {load.state === 'loading' && <p className="m-0 text-ink-muted">Loading your guides…</p>}

        {load.state === 'signed-out' && (
          <section className={PANEL}>
            <p className="m-0">Sign in to hand off guides.</p>
            <a className={BUTTON} href={SIGN_IN_URL}>
              Sign in
            </a>
          </section>
        )}

        {load.state === 'error' && (
          <section className={PANEL} role="alert">
            <p className="m-0">Couldn't load your guides. Refresh to try again.</p>
            <p className="m-0 text-st-small text-ink-muted">({load.message})</p>
          </section>
        )}

        {load.state === 'ready' && load.guides.length === 0 && (
          <section className={PANEL}>
            <p className="m-0">No approved guides at {load.me.site ?? 'your site'} yet.</p>
            <p className="m-0 text-st-small text-ink-muted">A guide shows up here once an approver approves it.</p>
          </section>
        )}

        {load.state === 'ready' && load.guides.length > 0 && (
          <>
            {/* The button drops under the picker on a phone (flex-wrap; the label wants 260px). */}
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col flex-[1_1_260px] gap-2 text-st-small font-bold">
                Guide
                <select
                  className="w-full h-12 px-3 py-0 border-2 border-line-strong rounded-md bg-surface-raised text-ink font-sans text-st-body font-normal focus-ring"
                  value={guideId ?? ''}
                  onChange={(e) => pick(Number(e.target.value))}
                >
                  {load.guides.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title} (v{g.version})
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" className={BUTTON} onClick={make} disabled={making}>
                {making ? 'Making…' : 'Make QR code'}
              </button>
            </div>

            <section className={`${PANEL} min-h-[440px]`} aria-live="polite">
              {handoff ? (
                <>
                  {/* SVG built by our own backend (segno), not user input. */}
                  <div
                    className="w-80 max-w-full aspect-square [&_svg]:block [&_svg]:size-full"
                    role="img"
                    aria-label="QR code that opens the guide"
                    dangerouslySetInnerHTML={{ __html: handoff.qr_svg }}
                  />
                  <p className="m-0 text-cg-heading font-bold">Scan to open the guide</p>
                  <p className="m-0 text-ink-muted select-all wrap-anywhere">{handoff.url}</p>
                </>
              ) : makeError ? (
                <p role="alert" className="m-0 text-critical font-bold">
                  {makeError}
                </p>
              ) : (
                <p className="m-0 text-ink-muted">Pick a guide, then make its QR code.</p>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  )
}
