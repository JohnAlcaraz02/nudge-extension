import type { DashboardData } from '../storage/dashboardRepository'

export function Fingerprint({ data }: { data: DashboardData }) {
  const comparableTopics = data.topics.filter((topic) => topic.averageShareSeconds !== null)
  const fastest = [...comparableTopics].sort((a, b) => (a.averageShareSeconds ?? Infinity) - (b.averageShareSeconds ?? Infinity))[0]
  const others = comparableTopics.filter((topic) => topic !== fastest)
  const otherAverage = others.length ? others.reduce((sum, topic) => sum + (topic.averageShareSeconds ?? 0), 0) / others.length : null
  const multiplier = fastest?.averageShareSeconds && otherAverage ? Math.max(1, otherAverage / fastest.averageShareSeconds) : null

  return (
    <section id="fingerprint" className="dashboard-section">
      <div className="section-heading"><div><span>02</span><h2>My Vulnerability Fingerprint</h2></div><p>Patterns from your own behavior—not judgments about content.</p></div>
      <div className="fingerprint-card">
        <div className="fingerprint-ring"><span>{data.weeklyFearPercentage}%</span><small>fear-framed</small></div>
        <div>
          <h3>Your current pattern</h3>
          <p>{data.weeklyFearPercentage}% of content you engaged with this week used fear-based language.</p>
          <p>{fastest && multiplier ? `You share ${fastest.topic} content ${multiplier.toFixed(1)}x faster than other categories.` : 'More local activity will reveal category-specific sharing patterns.'}</p>
        </div>
      </div>
    </section>
  )
}
