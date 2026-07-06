import type { DashboardData } from '../storage/dashboardRepository'

export function Overview({ data, loading }: { data: DashboardData; loading: boolean }) {
  return (
    <section id="overview" className="dashboard-section overview-section">
      <div className="section-heading"><div><span>01</span><h2>Overview</h2></div><p>A summary of your local reading and sharing activity.</p></div>
      <div className="metric-grid">
        <article className="metric-card"><span>Articles viewed</span><strong>{loading ? '—' : data.totalArticles}</strong></article>
        <article className="metric-card"><span>Share attempts</span><strong>{loading ? '—' : data.totalShares}</strong></article>
        <article className="metric-card"><span>Average read depth</span><strong>{loading ? '—' : `${data.averageReadDepth}%`}</strong></article>
        <article className="metric-card"><span>Average share speed</span><strong>{loading || data.averageShareSeconds === null ? '—' : `${Math.round(data.averageShareSeconds)}s`}</strong></article>
      </div>
    </section>
  )
}
