import { NavLink } from 'react-router-dom'
import { COLUMN } from './styles.ts'

// GET /api/core/me/
export type Me = { name: string; role: string; site: string | null }

// The current page's link is bold with a teal underline; aria-current (set by
// NavLink) tells screen readers which page this is.
const NAV_LINK =
  'flex items-center min-h-11 px-1 border-b-3 border-transparent text-ink-muted no-underline ' +
  'focus-ring aria-[current=page]:border-primary aria-[current=page]:text-ink aria-[current=page]:font-bold'

// Top bar shared by the staff pages: name, the two pages, and who is signed in.
export default function StaffHeader({ me }: { me: Me | null }) {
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
          <span className="basis-full text-st-small text-ink-muted">
            {me.name}
            {me.site && ` · ${me.site}`}
          </span>
        )}
      </div>
    </header>
  )
}
