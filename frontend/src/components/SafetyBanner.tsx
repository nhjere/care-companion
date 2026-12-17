// Spec C6: "Emergency? Call 911" and the center's contact on every screen.
// TODO: load the center's callback number from site settings.
export default function SafetyBanner() {
  return (
    <header className="safety-banner" role="banner">
      <strong>Emergency? Call 911</strong>
    </header>
  )
}
