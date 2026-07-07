import type { NudgeHistoryRecord } from '../storage/db'

export function NudgeHistory({ history }: { history: NudgeHistoryRecord[] }) {
  return (
    <section id="history" className="dashboard-section">
      <div className="section-heading"><div><span>07</span><h2>Nudge History</h2></div><p>Your recent reminders and responses.</p></div>
      <div className="history-list">
        {history.length === 0 && <p className="empty-state">No nudges yet.</p>}
        {history.slice(0, 10).map((item) => (
          <article key={`${item.id}-${item.createdAt}`}>
            <div>
              <strong>{item.nudgeType.replaceAll('-', ' ')}</strong>
              {item.articleSessionId.startsWith('demo:') && <span className="demo-pill">Demo</span>}
              <p>{item.nudgeMessage || 'Response recorded locally.'}</p>
              {item.userAction === 'accepted' && item.followUpReadPercent !== null && item.baselineReadPercent !== null && (
                <small className="outcome-note">Reading depth after reminder: +{Math.max(0, item.followUpReadPercent - item.baselineReadPercent)}%</small>
              )}
            </div>
            <div className="history-meta"><span className={`action-pill action-${item.userAction}`}>{item.userAction}</span><time>{new Date(item.createdAt).toLocaleDateString()}</time></div>
          </article>
        ))}
      </div>
    </section>
  )
}
