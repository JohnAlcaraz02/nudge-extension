import type { DashboardData } from '../storage/dashboardRepository'

export function Overview({ data, loading }: { data: DashboardData; loading: boolean }) {
  return (
    <section id="overview" className="dashboard-section overview-section">
      <div className="section-heading"><div><span>01</span><h2>Overview</h2></div><p>A summary of your local reading and sharing activity.</p></div>
      <div className="metric-grid">
        <article className="metric-card"><span>Articles viewed</span><strong>{loading ? '—' : data.totalArticles}</strong></article>
        <article className="metric-card"><span>Share intents</span><strong>{loading ? '—' : data.totalShares}</strong></article>
        <article className="metric-card"><span>Average read depth</span><strong>{loading ? '—' : `${data.averageReadDepth}%`}</strong></article>
        <article className="metric-card"><span>Average share speed</span><strong>{loading || data.averageShareSeconds === null ? '—' : `${Math.round(data.averageShareSeconds)}s`}</strong></article>
      </div>
      <article className="impact-card">
        <div>
          <span>NUDGE EFFECT</span>
          <strong>
            {loading ? 'Measuring…' : `${data.successfulNudges} continued-reading outcome${data.successfulNudges === 1 ? '' : 's'}`}
          </strong>
          <p>Counted when reading increased by at least 15 seconds or 5% after accepting a reminder.</p>
        </div>
        <dl>
          <div><dt>Accepted nudges</dt><dd>{loading ? '—' : data.acceptedNudges}</dd></div>
          <div><dt>Extra reading</dt><dd>{loading ? '—' : `${Math.round(data.additionalReadingSeconds / 60)}m`}</dd></div>
          <div><dt>Average depth gained</dt><dd>{loading ? '—' : `+${data.averageReadDepthGain}%`}</dd></div>
        </dl>
      </article>
      <article className="calibration-card">
        <div>
          <span>LOCAL CALIBRATION</span>
          <strong>{loading ? 'Learning locally…' : `${data.feedbackRatings} relevance rating${data.feedbackRatings === 1 ? '' : 's'}`}</strong>
          <p>Similar topic and framing scores adjust within a bounded −15 to +10 point range.</p>
        </div>
        <dl>
          <div><dt>Helpful</dt><dd>{loading ? '—' : data.helpfulFeedback}</dd></div>
          <div><dt>Not relevant</dt><dd>{loading ? '—' : data.notRelevantFeedback}</dd></div>
        </dl>
      </article>
    </section>
  )
}
