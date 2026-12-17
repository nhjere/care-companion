import { useEffect, useState } from 'react'
import { apiGet } from '../api/client.ts'

type Health = { status: string; database: boolean }

export default function Home() {
  const [health, setHealth] = useState<Health | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    apiGet<Health>('/health/').then(setHealth).catch((e: Error) => setError(e.message))
  }, [])

  return (
    <section>
      <h1>Care Companion</h1>
      <p>Scaffold is running. Pages are placeholders.</p>
      <p className="muted">
        API: {error ? `unreachable (${error})` : health ? `${health.status}, database ${health.database ? 'up' : 'down'}` : 'checking…'}
      </p>
    </section>
  )
}
