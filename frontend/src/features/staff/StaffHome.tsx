import { Route, Routes } from 'react-router-dom'
import NurseHandoff from './NurseHandoff.tsx'
import UsagePage from './UsagePage.tsx'

// Staff area, under /staff. TODO: clinic dashboard and site settings.
export default function StaffHome() {
  return (
    <Routes>
      <Route index element={<NurseHandoff />} />
      <Route path="usage" element={<UsagePage />} />
    </Routes>
  )
}
