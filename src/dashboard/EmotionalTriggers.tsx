import type { EmotionalInsight } from '../storage/dashboardRepository'

function label(value: string): string { return value.replace('us-vs-them', 'Us vs. them').replace(/\b\w/g, (letter) => letter.toUpperCase()) }

export function EmotionalTriggers({ emotions, weeklyFearPercentage }: { emotions: EmotionalInsight[]; weeklyFearPercentage: number }) {
  return (
    <section id="emotions" className="dashboard-section">
      <div className="section-heading"><div><span>04</span><h2>Emotional Triggers</h2></div><p>Framing patterns found by the local classifier.</p></div>
      <div className="trigger-layout">
        <article className="insight-card"><p><strong>{weeklyFearPercentage}%</strong> of content you engaged with this week used fear-based language.</p></article>
        <div className="trigger-grid">
          {emotions.map((emotion) => <article key={emotion.frame}><span>{label(emotion.frame)}</span><strong>{emotion.percentage}%</strong><small>Avg. intensity {emotion.averageScore}</small></article>)}
        </div>
      </div>
    </section>
  )
}
