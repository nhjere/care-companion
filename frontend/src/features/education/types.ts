// Matches the JSON from GET /api/education/g/<code>/
export type Step = {
  id: string
  text: string
  source?: string
  // Optional display fields. Without them the screen falls back to `text`.
  title?: string
  detail?: string
  kind?: 'action' | 'rule'
  image?: string
}

export type LogField = {
  id: string
  label: string
  type: 'choice' | 'number'
  choices?: string[]
  min?: number
  max?: number
}

export type WarningSign = {
  id: string
  text: string
  action: 'call_center' | 'call_911'
  source?: string
}

// weekday: 0 = Monday ... 6 = Sunday (Django's SiteHours). Times are "HH:MM:SS".
export type SiteHours = { weekday: number; opens_at: string; closes_at: string }

export type Guide = {
  id: number
  title: string
  task_type: string
  version: number
  content: {
    label: string
    disclaimer?: string
    steps: Step[]
    log_fields: LogField[]
    warning_signs: WarningSign[]
  }
  site: {
    name: string
    callback_number: string
    time_zone: string
    after_hours_text: string
    hours: SiteHours[]
  }
  // The approved version that replaced this one, or null if this is the newest.
  newer_version: number | null
}

// today: the short daily check (incision guide only). steps: one step at a time.
// warnings: the warning-sign checklist. summary: every day's answers, to show at the check-up.
export type View = 'today' | 'steps' | 'warnings' | 'summary'
