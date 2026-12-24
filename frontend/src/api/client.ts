// Thin wrapper around fetch for the Django API. Same origin in production;
// Vite proxies /api to Django in development.

// A failed request. `status` lets a page tell "signed out" (403) from other errors.
export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function apiGet<T>(path: string): Promise<T> {
  const response = await fetch(`/api${path}`, { credentials: 'include' })
  if (!response.ok) {
    throw new ApiError(`GET ${path} failed: ${response.status}`, response.status)
  }
  return response.json() as Promise<T>
}

// Reads one cookie by name, or null if it isn't set.
function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : null
}

// Django's CSRF token. Logging in sets the cookie; if it's missing, ask
// Django for one first.
async function csrfToken(): Promise<string> {
  let token = getCookie('csrftoken')
  if (!token) {
    await fetch('/api/core/csrf/', { credentials: 'include' })
    token = getCookie('csrftoken')
  }
  if (!token) throw new Error('Could not get a CSRF token')
  return token
}

// POST JSON for staff (session-authenticated) requests. Django rejects a POST
// from a logged-in session without the X-CSRFToken header.
export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRFToken': await csrfToken(),
    },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    // DRF errors come back as {"detail": "..."}; show it when there is one.
    const data = await response.json().catch(() => null)
    throw new ApiError(data?.detail ?? `POST ${path} failed: ${response.status}`, response.status)
  }
  return response.json() as Promise<T>
}
