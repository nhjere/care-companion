import { Route, Routes } from 'react-router-dom'
import NurseHandoff from './NurseHandoff.tsx'

// Staff area, under /staff. TODO: clinic dashboard and site settings.
export default function StaffHome() {
  return (
    <Routes>
      <Route index element={<NurseHandoff />} />
    </Routes>
  )
}
