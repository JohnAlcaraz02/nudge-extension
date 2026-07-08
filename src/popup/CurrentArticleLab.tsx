import type { CurrentPageAnalysis, FeedbackRating } from '../shared/types'

function label(value: string): string {
  return value
    .replace('us-vs-them', 'Us vs. them')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export function CurrentArticleLab({
  analysis,
  loading,
  error,
  onRefresh,
  onFeedback,
  feedbackSaving,
}: {
  analysis: CurrentPageAnalysis | null
  loading: boolean
  error: string
  onRefresh: () => void
  onFeedback: (rating: FeedbackRating) => void
  feedbackSaving: boolean
}) {
  if (loading && !analysis) {
    return <section className="article-lab article-lab-loading">Analyzing locally…</section>
  }
  if (!analysis) {
    return error ? <p className="article-lab-error" role="status">{error}</p> : null
  }

  const framingScores = analysis.framingScores.filter((item) => item.score > 0).slice(0, 4)
  const evidence = analysis.evidence.slice(0, 6)

  return (
    <section className="article-lab" aria-label="Current Article Lab">
      <header className="lab-header">
        <div>
          <span>CURRENT ARTICLE LAB</span>
          <h2>Content nutrition label</h2>
        </div>
        <button type="button" onClick={onRefresh} disabled={loading}>
          {loading ? 'Updating…' : 'Refresh'}
        </button>
      </header>

      <div className="risk-summary">
        <div className={`risk-score risk-${analysis.riskLevel}`}>
          <strong>{analysis.riskScore}</strong>
          <span>/100</span>
        </div>
        <div>
          <strong>If shared now: {label(analysis.riskLevel)} pattern risk</strong>
          <p>This is not a truth or credibility rating.</p>
        </div>
      </div>

      <div className="feedback-control">
        <div>
          <strong>Does this analysis feel relevant?</strong>
          <span>Feedback calibrates similar topics and framing only on this device.</span>
        </div>
        <div>
          <button
            type="button"
            className={analysis.feedbackRating === 'helpful' ? 'feedback-selected' : ''}
            aria-pressed={analysis.feedbackRating === 'helpful'}
            disabled={feedbackSaving}
            onClick={() => onFeedback('helpful')}
          >
            Helpful
          </button>
          <button
            type="button"
            className={analysis.feedbackRating === 'not-relevant' ? 'feedback-selected' : ''}
            aria-pressed={analysis.feedbackRating === 'not-relevant'}
            disabled={feedbackSaving}
            onClick={() => onFeedback('not-relevant')}
          >
            Not relevant
          </button>
        </div>
        {analysis.calibrationFeedbackCount > 0 && (
          <small>
            Local calibration: {analysis.calibrationAdjustment > 0 ? '+' : ''}{analysis.calibrationAdjustment} points from {analysis.calibrationFeedbackCount} similar rating{analysis.calibrationFeedbackCount === 1 ? '' : 's'}.
          </small>
        )}
      </div>

      <dl className="nutrition-grid">
        <div><dt>Read</dt><dd>{analysis.estimatedReadPercentage}%</dd></div>
        <div><dt>Frame</dt><dd>{label(analysis.dominantFrame)}</dd></div>
        <div><dt>Topic</dt><dd>{label(analysis.topic)}</dd></div>
      </dl>

      <div className="lab-block">
        <h3>What drives the score</h3>
        <ul className="reason-breakdown">
          {analysis.reasons.slice(0, 3).map((reason) => (
            <li key={reason.signal}>
              <div><strong>{reason.label}</strong><span>{reason.contribution > 0 ? '+' : ''}{reason.contribution}</span></div>
              <small>{reason.detail}</small>
            </li>
          ))}
        </ul>
      </div>

      <div className="lab-block">
        <h3>Framing mix</h3>
        {framingScores.length === 0 ? (
          <p className="lab-empty">No dictionary-based framing signal found.</p>
        ) : (
          <div className="framing-bars">
            {framingScores.map((item) => (
              <div key={item.category}>
                <span>{label(item.category)}</span>
                <div><i style={{ width: `${item.score}%` }} /></div>
                <strong>{item.score}</strong>
              </div>
            ))}
          </div>
        )}
        {evidence.length > 0 && (
          <div className="evidence-list" aria-label="Matched framing phrases">
            {evidence.map((item) => (
              <span key={`${item.category}-${item.phrase}`}>
                “{item.phrase}”{item.count > 1 ? ` ×${item.count}` : ''}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="lab-block what-if-block">
        <div className="what-if-heading">
          <h3>What if?</h3>
          <span>Live counterfactuals</span>
        </div>
        <div className="scenario-list">
          {analysis.scenarios.map((scenario) => (
            <article key={scenario.id}>
              <div><strong>{scenario.label}</strong><small>{scenario.detail}</small></div>
              <div className="scenario-score">
                <strong>{scenario.riskScore}</strong>
                <span>{scenario.reduction > 0 ? `−${scenario.reduction}` : 'same'}</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
