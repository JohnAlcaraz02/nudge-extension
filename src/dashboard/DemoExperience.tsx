export function DemoExperience({
  active,
  loading,
  onLaunch,
}: {
  active: boolean
  loading: boolean
  onLaunch: () => Promise<void>
}) {
  return (
    <section className="demo-experience" aria-label="Guided NUDGE demo">
      <div>
        <span>GUIDED DEMO</span>
        <h2>See the full detect → explain → intervene → measure story.</h2>
        <ol>
          <li>Review local behavioral patterns</li>
          <li>See which nudges changed reading behavior</li>
          <li>Open an article and try the Manipulation Lens</li>
        </ol>
      </div>
      <div className="demo-action">
        <button type="button" disabled={loading} onClick={() => void onLaunch()}>
          {loading ? 'Preparing demo…' : active ? 'Refresh demo data' : 'Load guided demo'}
        </button>
        {active && <strong className="demo-active">Demo records included</strong>}
        <small>Clearly labeled sample records. Existing personal data is preserved.</small>
      </div>
    </section>
  )
}
