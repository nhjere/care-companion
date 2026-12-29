import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { signOut } from '../../api/client.ts'
import { COLUMN } from './styles.ts'

// GET /api/core/me/
export type Me = { name: string; role: string; site: string | null }

// The current page's link is bold with a teal underline; aria-current (set by
// NavLink) tells screen readers which page this is.
const NAV_LINK =
  'flex items-center min-h-11 px-1 border-b-3 border-transparent text-ink-muted no-underline ' +
  'focus-ring aria-[current=page]:border-primary aria-[current=page]:text-ink aria-[current=page]:font-bold'

// Looks like a link, but it's a button: signing out changes something (a POST).
const SIGN_OUT =
  'min-h-11 p-0 border-0 bg-transparent text-primary font-sans text-st-small underline underline-offset-3 ' +
  'cursor-pointer focus-ring disabled:cursor-progress'

// Top bar shared by the staff pages: name, the two pages, and who is signed in.
export default function StaffHeader({ me }: { me: Me | null }) {
  const { pathname } = useLocation()
  const [signingOut, setSigningOut] = useState(false)
  const [signOutFailed, setSignOutFailed] = useState(false)

  // Back to this same page, which then shows "Sign in" and returns here after.
  async function onSignOut() {
    setSigningOut(true)
    setSignOutFailed(false)
    try {
      await signOut(pathname)
    } catch {
      setSigningOut(false)
      setSignOutFailed(true)
    }
  }

  return (
    <header className="border-b border-line bg-surface-raised">
      <div className={`${COLUMN} flex flex-wrap justify-between items-center gap-x-6 gap-y-1 py-2`}>
        <span className="font-bold">Care Companion</span>
        <nav aria-label="Staff pages" className="flex gap-5">
          {/* end: only active on /staff itself, not on /staff/usage too. */}
          <NavLink to="/staff" end className={NAV_LINK}>
            Hand off
          </NavLink>
          <NavLink to="/staff/usage" className={NAV_LINK}>
            Usage
          </NavLink>
        </nav>
        {me && (
          <div className="basis-full flex flex-wrap items-center gap-x-4 text-st-small text-ink-muted">
            <span>
              {me.name}
              {me.site && ` · ${me.site}`}
            </span>
            <button type="button" className={SIGN_OUT} onClick={onSignOut} disabled={signingOut}>
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
            {signOutFailed && (
              <span role="alert" className="text-critical">
                Couldn't sign out. Try again.
              </span>
            )}
          </div>
        )}
      </div>
    </header>
  )
}
