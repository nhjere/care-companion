import { formatPhone } from '../lib/center.ts'
import type { CenterStatus } from '../lib/center.ts'
import type { Guide } from '../types.ts'

// The emergency bar's two links (colors are set on each). White focus ring: the bar is dark.
const BAR_LINK =
  'flex-auto flex flex-col items-center justify-center min-h-12 border rounded-sm ' +
  'text-[17px] leading-5 font-bold no-underline focus-visible:outline-3 focus-visible:outline-white focus-visible:outline-offset-2'

// Spec C6: 911 and the center's contact on every screen, loading and errors included.
// highlightCenter: a "call the center" warning sign is ticked, so that button stands out.
// status: when the center is closed, the button says so.
export default function EmergencyBar({
  site,
  status = null,
  highlightCenter = false,
}: {
  site?: Guide['site']
  status?: CenterStatus
  highlightCenter?: boolean
}) {
  const closed = status !== null && !status.open
  return (
    <div className="sticky top-0 z-2 flex gap-2 px-3 py-2 bg-ink" role="region" aria-label="Emergency contacts">
      <a className={`${BAR_LINK} border-critical bg-critical text-white`} href="tel:911">
        Emergency? Call 911
      </a>
      {site && (
        <a
          // Turns white when a "call the center" sign is ticked, so it stands out on the dark bar.
          className={`${BAR_LINK} ${highlightCenter ? 'border-white bg-white text-ink' : 'border-[#b3c0bc] text-white'}`}
          href={`tel:${site.callback_number}`}
          aria-label={`Call the center${closed ? ' (closed now)' : ''}: ${site.name}, ${formatPhone(site.callback_number)}`}
        >
          Call the center
          {closed && <span className="text-[15px] leading-[18px] font-normal">Closed now</span>}
        </a>
      )}
    </div>
  )
}
