import type { TopicInsight } from '../storage/dashboardRepository'

function label(value: string): string { return value.replace(/\b\w/g, (letter) => letter.toUpperCase()) }

export function Topics({ topics }: { topics: TopicInsight[] }) {
  const maxArticles = Math.max(1, ...topics.map((topic) => topic.articles))
  return (
    <section id="topics" className="dashboard-section">
      <div className="section-heading"><div><span>03</span><h2>Topic Sensitivity</h2></div><p>Where your attention and quick-share patterns cluster.</p></div>
      <div className="bar-list">
        {topics.length === 0 && <p className="empty-state">No topic patterns yet.</p>}
        {topics.slice(0, 6).map((topic) => (
          <div className="bar-row" key={topic.topic}>
            <div><strong>{label(topic.topic)}</strong><span>{topic.articles} articles · {topic.shares} shares</span></div>
            <div className="bar-track"><span style={{ width: `${(topic.articles / maxArticles) * 100}%` }} /></div>
            <strong>{topic.averageShareSeconds === null ? '—' : `${Math.round(topic.averageShareSeconds)}s`}</strong>
          </div>
        ))}
      </div>
    </section>
  )
}
