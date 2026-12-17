import { Outlet } from 'react-router-dom'
import SafetyBanner from './SafetyBanner.tsx'

export default function Layout() {
  return (
    <div className="app">
      <SafetyBanner />
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  )
}
