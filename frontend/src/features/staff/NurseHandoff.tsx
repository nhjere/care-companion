import { useEffect, useState } from 'react'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import { ApiError, apiGet, apiPost } from '../../api/client.ts'
import './NurseHandoff.css'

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
    <div className="nh">
      <header className="nh-header">
        <span className="nh-brand">Care Companion</span>
        {me && (
          <span className="nh-small nh-muted">
            {me.name}
            {me.site && ` · ${me.site}`}
          </span>
        )}
      </header>

      <main className="nh-main">
        <div className="nh-title-row">
          <h1 className="nh-title">Hand off a guide</h1>
          <span className="nh-chip">Sample, not for clinical use</span>
        </div>

        {load.state === 'loading' && <p className="nh-muted">Loading your guides…</p>}

        {load.state === 'signed-out' && (
          <section className="nh-panel">
            <p>Sign in to hand off guides.</p>
            <a className="nh-btn" href={SIGN_IN_URL}>
              Sign in
            </a>
          </section>
        )}

        {load.state === 'error' && (
          <section className="nh-panel" role="alert">
            <p>Couldn't load your guides. Refresh to try again.</p>
            <p className="nh-small nh-muted">({load.message})</p>
          </section>
        )}

        {load.state === 'ready' && load.guides.length === 0 && (
          <section className="nh-panel">
            <p>No approved guides at {load.me.site ?? 'your site'} yet.</p>
            <p className="nh-small nh-muted">A guide shows up here once an approver approves it.</p>
          </section>
        )}

        {load.state === 'ready' && load.guides.length > 0 && (
          <>
            <div className="nh-picker">
              <label className="nh-label">
                Guide
                <select
                  className="nh-select"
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
              <button type="button" className="nh-btn" onClick={make} disabled={making}>
                {making ? 'Making…' : 'Make QR code'}
              </button>
            </div>

            <section className="nh-panel nh-result" aria-live="polite">
              {handoff ? (
                <>
                  {/* SVG built by our own backend (segno), not user input. */}
                  <div
                    className="nh-qr"
                    role="img"
                    aria-label="QR code that opens the guide"
                    dangerouslySetInnerHTML={{ __html: handoff.qr_svg }}
                  />
                  <p className="nh-scan">Scan to open the guide</p>
                  <p className="nh-link">{handoff.url}</p>
                </>
              ) : makeError ? (
                <p role="alert" className="nh-error">
                  {makeError}
                </p>
              ) : (
                <p className="nh-muted">Pick a guide, then make its QR code.</p>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  )
}
