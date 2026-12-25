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
// Same rules as the caregiver guide: bold is for titles, labels and the main button;
// spacing is 12px inside a group and 32px between groups.

// The page column. The header uses it too, so its text lines up with the content.
const COLUMN = 'w-full max-w-[560px] mx-auto px-6'

// Primary button, used for "Make QR code" and the "Sign in" link.
const BUTTON =
  'inline-flex items-center justify-center gap-2 min-h-12 w-full sm:w-auto px-6 py-0 ' +
  'border border-primary rounded-md bg-primary text-on-primary ' +
  'font-sans text-st-body font-bold no-underline cursor-pointer focus-ring press disabled:cursor-progress'

// A message with an optional button under it, e.g. "Sign in to hand off guides."
const MESSAGE = 'flex flex-col items-start gap-3'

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
      <header className="border-b border-line bg-surface-raised">
        <div className={`${COLUMN} flex flex-wrap justify-between items-center gap-x-6 gap-y-1 py-4`}>
          <span className="font-bold">Care Companion</span>
          {me && (
            <span className="text-st-small text-ink-muted">
              {me.name}
              {me.site && ` · ${me.site}`}
            </span>
          )}
        </div>
      </header>

      <main className={`${COLUMN} flex flex-col flex-1 gap-8 py-8`}>
        <div>
          <h1 className="m-0 text-cg-title font-bold tracking-[-0.01em]">Hand off a guide</h1>
          <p className="m-0 mt-1 text-ink-muted">Sample, not for clinical use</p>
        </div>

        {load.state === 'loading' && <p className="m-0 text-ink-muted">Loading your guides…</p>}

        {load.state === 'signed-out' && (
          <section className={MESSAGE}>
            <p className="m-0">Sign in to hand off guides.</p>
            <a className={BUTTON} href={SIGN_IN_URL}>
              Sign in
            </a>
          </section>
        )}

        {load.state === 'error' && (
          <section className={MESSAGE} role="alert">
            <p className="m-0">Couldn't load your guides. Refresh to try again.</p>
            <p className="m-0 text-st-small text-ink-muted">({load.message})</p>
          </section>
        )}

        {load.state === 'ready' && load.guides.length === 0 && (
          <section className={MESSAGE}>
            <p className="m-0">No approved guides at {load.me.site ?? 'your site'} yet.</p>
            <p className="m-0 text-st-small text-ink-muted">A guide shows up here once an approver approves it.</p>
          </section>
        )}

        {load.state === 'ready' && load.guides.length > 0 && (
          <>
            <div className="flex flex-col items-start gap-3">
              <label className="w-full font-bold">
                Guide
                <span className="relative block mt-2">
                  {/* appearance-none hides the browser's arrow, which sits too close to the edge. */}
                  <select
                    className="appearance-none w-full h-14 pl-4 pr-12 py-0 border border-line-strong rounded-md bg-surface-raised text-ink font-sans text-st-body font-normal text-ellipsis cursor-pointer focus-ring"
                    value={guideId ?? ''}
                    onChange={(e) => pick(Number(e.target.value))}
                  >
                    {load.guides.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title} (v{g.version})
                      </option>
                    ))}
                  </select>
                  <svg
                    aria-hidden="true"
                    className="absolute right-4 top-[18px] text-primary pointer-events-none"
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 9l7 7 7-7" />
                  </svg>
                </span>
              </label>
              <button type="button" className={`${BUTTON} sm:min-w-[180px]`} onClick={make} disabled={making}>
                {making && (
                  <span
                    aria-hidden="true"
                    className="size-4 border-2 border-current border-t-transparent rounded-full motion-safe:animate-spin"
                  />
                )}
                {making ? 'Making…' : 'Make QR code'}
              </button>
            </div>

            {/* Always on the page, so screen readers announce the code when it appears. */}
            <section aria-live="polite">
              {handoff ? (
                <div className="flex flex-col items-center p-6 border border-line rounded-md bg-surface-raised text-center motion-safe:animate-fade-in">
                  {/* SVG built by our own backend (segno), not user input. */}
                  <div
                    className="w-80 max-w-full aspect-square [&_svg]:block [&_svg]:size-full"
                    role="img"
                    aria-label="QR code that opens the guide"
                    dangerouslySetInnerHTML={{ __html: handoff.qr_svg }}
                  />
                  <p className="m-0 mt-3 text-cg-body font-bold">Scan to open the guide</p>
                  <p className="m-0 mt-1 text-st-small text-ink-muted select-all wrap-anywhere">{handoff.url}</p>
                </div>
              ) : makeError ? (
                <p role="alert" className="m-0 text-critical font-bold">
                  {makeError}
                </p>
              ) : (
                <p className="m-0 text-ink-muted">The caregiver scans the code with their phone camera to open the guide.</p>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  )
}
