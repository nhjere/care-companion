// Shared by the caregiver guide screens: Tailwind classes, using the design system tokens in src/index.css.
// m-0 on h1, p and ul: there's no Tailwind reset yet, so they still have the
// browser's default margins.
// Rule: one class per CSS property on an element. When two classes set the same
// property (two border colors, say), Tailwind's CSS order decides the winner, not
// the order in className. States use prefixes instead (has-checked:, disabled:).

// Hierarchy: bold is for titles, questions and the main button. Sizes are 28, 20, 17
// and 15px. Spacing is 12px inside a group and 32px between groups.

// The page: one phone-width column, white, 20px text.
export const PAGE = 'flex flex-col min-h-dvh max-w-[30rem] mx-auto bg-white text-ink font-sans text-cg-body'
// The area under the bar, on every screen but the error and loading ones.
export const CONTENT = 'flex-1 pt-6 px-6 pb-6'
// Headings: size is set separately, because step titles are larger.
export const TITLE = 'm-0 tracking-[-0.01em]'
export const TITLE_SIZE = 'text-cg-title'
export const STEP_TITLE_SIZE = 'text-[34px] leading-[38px]'
// Small grey text: notes and disclaimers.
export const NOTE = 'm-0 mt-3 text-ink-muted text-st-small'
// A grey line under a choice or question.
export const HINT = 'block m-0 mt-1 text-ink-muted text-st-body font-normal'
// Underlined teal text button, e.g. "Warning signs".
export const LINK = 'min-h-12 p-0 border-0 bg-transparent text-primary text-st-body underline underline-offset-3 cursor-pointer focus-ring'

// A big tappable row with a radio or checkbox in it. The whole row shows the focus ring.
export const CHOICE =
  'flex items-center gap-4 min-h-16 py-2.5 px-4 border border-line-strong rounded-md cursor-pointer press ' +
  'has-focus-visible:outline-3 has-focus-visible:outline-focus has-focus-visible:outline-offset-3'
export const CHOICE_INPUT = 'flex-none size-6 m-0 focus-ring'
// A full-width row between thin lines, with no box around it.
export const ROW = 'flex gap-4 w-full min-h-16 py-4 cursor-pointer press'
// A question: a fieldset with the browser's border, padding and margins removed.
export const QUESTION = 'mt-8 mx-0 mb-0 p-0 border-0 min-w-0'

// The bottom row, pinned to the bottom of the screen, and its buttons.
export const ACTIONS = 'sticky bottom-0 px-6 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] bg-white border-t border-line'
export const NAV = 'flex gap-3'
const NAV_BUTTON = 'min-h-14 border border-primary rounded-md cursor-pointer focus-ring press'
export const PRIMARY_BUTTON = `${NAV_BUTTON} flex-1 bg-primary text-white text-cg-body font-bold`
export const SECONDARY_BUTTON = `${NAV_BUTTON} flex-1 bg-white text-primary text-cg-body`
export const BACK_BUTTON =
  `${NAV_BUTTON} flex-none grid place-items-center w-16 p-0 bg-white text-primary ` +
  'disabled:border-line disabled:text-line-strong disabled:cursor-default'
