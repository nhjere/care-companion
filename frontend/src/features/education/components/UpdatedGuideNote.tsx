// Shown under the emergency bar when the center has approved a newer version of
// this guide (an old QR code still opens the old one). Amber, not red: nothing is
// urgent, and the family keeps the guide and answers they've been using.
export default function UpdatedGuideNote() {
  return (
    <p role="note" className="m-0 px-6 py-3 border-b border-line bg-warning-soft text-ink text-st-small">
      <b className="text-warning">This guide has been updated.</b> Your care center has a newer version. If you're
      not sure which steps to follow, call the center.
    </p>
  )
}
