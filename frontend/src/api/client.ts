// Thin wrapper around fetch for the Django API. Same origin in production;
// Vite proxies /api to Django in development.

export async function apiGet<T>(path: string): Promise<T> {
  const response = await fetch(`/api${path}`, { credentials: 'include' })
  if (!response.ok) {
    throw new Error(`GET ${path} failed: ${response.status}`)
  }
  return response.json() as Promise<T>
}

// TODO: apiPost with the CSRF token for staff (session-authenticated) requests.
