import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.tsx'
import Home from './features/Home.tsx'
import EducationGuide from './features/education/EducationGuide.tsx'
import ConnectedToday from './features/connected/ConnectedToday.tsx'
import StaffHome from './features/staff/StaffHome.tsx'
import DraftReview from './features/drafting/DraftReview.tsx'
 
// Route map. Each page is a placeholder for you to build out.
export default function App() {
  return (
    <Routes>
      {/* Caregiver, education mode: opened from the nurse's QR code, no account.
          Outside Layout because it draws its own emergency bar. */}
      <Route path="guide/:code" element={<EducationGuide />} />
      {/* Staff: nurse QR handoff (dashboard, site settings later). Outside Layout:
          it has its own header, and the caregiver emergency banner doesn't apply. */}
      <Route path="staff/*" element={<StaffHome />} />
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        {/* Caregiver, connected mode: personalized care plan (synthetic patients). */}
        <Route path="care/:enrollmentCode" element={<ConnectedToday />} />
        {/* Admin: drafting agent review-and-approve. */}
        <Route path="drafts/:draftId?" element={<DraftReview />} />
      </Route>
    </Routes>
  )
}
 