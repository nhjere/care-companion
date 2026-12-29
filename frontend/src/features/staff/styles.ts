// Shared Tailwind classes for the staff pages, using the tokens in src/index.css.
// m-0 on each h1 and p: there's no Tailwind reset yet, so they still have the
// browser's default margins.
// Bold is for titles, labels and the main button; spacing is 12px inside a
// group and 32px between groups.

// The page column. The header uses it too, so its text lines up with the content.
export const COLUMN = 'w-full max-w-[560px] mx-auto px-6'

// The whole staff page: header on top, content filling the rest.
export const PAGE = 'flex flex-col min-h-dvh bg-surface text-ink font-sans text-st-body'

// Primary button, used for "Make QR code" and the "Sign in" link.
export const BUTTON =
  'inline-flex items-center justify-center gap-2 min-h-12 w-full sm:w-auto px-6 py-0 ' +
  'border border-primary rounded-md bg-primary text-on-primary ' +
  'font-sans text-st-body font-bold no-underline cursor-pointer focus-ring press disabled:cursor-progress'

// A message with an optional button under it, e.g. "Sign in to hand off guides."
export const MESSAGE = 'flex flex-col items-start gap-3'

// Where DRF's sign-in page sends staff back to afterwards.
export function signInUrl(next: string) {
  return `/api/auth/login/?next=${encodeURIComponent(next)}`
}
