import { useCallback, useEffect, useState } from 'react'
import {
  getDashboardData,
  loadSampleData,
  type DashboardData,
} from '../storage/dashboardRepository'
import { DemoExperience } from './DemoExperience'
import { EmotionalTriggers } from './EmotionalTriggers'
import { Fingerprint } from './Fingerprint'
import { NudgeHistory } from './NudgeHistory'
import { Overview } from './Overview'
import { PrivacySettings } from './PrivacySettings'
import { Topics } from './Topics'
import './dashboard.css'

const EMPTY_DATA: DashboardData = {
  totalArticles: 0,
  totalShares: 0,
  averageReadDepth: 0,
  averageShareSeconds: null,
  fastestShareSeconds: null,
  fastestSharingPeriod: 'not enough data yet',
  latestDomain: null,
  weeklyFearPercentage: 0,
  acceptedNudges: 0,
  successfulNudges: 0,
  additionalReadingSeconds: 0,
  averageReadDepthGain: 0,
  hasDemoData: false,
  topics: [],
  emotions: [],
  nudgeHistory: [],
  feedbackRatings: 0,
  helpfulFeedback: 0,
  notRelevantFeedback: 0,
}

const NAV_ITEMS = [
  ['overview', 'Overview'],
  ['fingerprint', 'My Fingerprint'],
  ['topics', 'Topic Sensitivity'],
  ['emotions', 'Emotional Triggers'],
  ['reading', 'Reading Depth'],
  ['sharing', 'Sharing Speed'],
  ['history', 'Nudge History'],
  ['privacy', 'Privacy Settings'],
] as const

export function Dashboard() {
  const [data, setData] = useState(EMPTY_DATA)
  const [loading, setLoading] = useState(true)
  const [demoLoading, setDemoLoading] = useState(false)

  const refresh = useCallback(async () => {
    setData(await getDashboardData())
    setLoading(false)
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const launchDemo = async () => {
    setDemoLoading(true)
    try {
      await loadSampleData()
      await refresh()
      document.querySelector('#overview')?.scrollIntoView({ behavior: 'smooth' })
    } finally {
      setDemoLoading(false)
    }
  }

  return (
    <div className="dashboard-shell">
      <aside className="dashboard-sidebar">
        <a className="dashboard-brand" href="#overview" aria-label="NUDGE dashboard home">
          <span>N</span>
          NUDGE
        </a>
        <nav aria-label="Dashboard sections">
          {NAV_ITEMS.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
        </nav>
        <p>Private by design.<br />All data stays on this device.</p>
      </aside>

      <main className="dashboard-main" aria-busy={loading}>
        <header className="page-header">
          <div><p>PERSONAL MEDIA AWARENESS</p><h1>Your NUDGE Dashboard</h1></div>
          <span className="local-badge">Local data only</span>
        </header>
        <DemoExperience active={data.hasDemoData} loading={demoLoading} onLaunch={launchDemo} />
        <Overview data={data} loading={loading} />
        <Fingerprint data={data} />
        <Topics topics={data.topics} />
        <EmotionalTriggers emotions={data.emotions} weeklyFearPercentage={data.weeklyFearPercentage} />

        <section id="reading" className="dashboard-section">
          <div className="section-heading"><div><span>05</span><h2>Reading Depth</h2></div><p>How much you read before deciding to share.</p></div>
          <div className="feature-card">
            <strong className="feature-number">{data.averageReadDepth}%</strong>
            <div><h3>Average article depth</h3><p>You read an average of {data.averageReadDepth}% of articles before sharing.</p></div>
          </div>
        </section>

        <section id="sharing" className="dashboard-section">
          <div className="section-heading"><div><span>06</span><h2>Sharing Speed</h2></div><p>The pace of your sharing decisions.</p></div>
          <div className="two-column-cards">
            <article className="metric-card"><span>Average time before share</span><strong>{data.averageShareSeconds === null ? '—' : `${Math.round(data.averageShareSeconds)}s`}</strong></article>
            <article className="insight-card"><p>Your fastest sharing behavior happens <strong>{data.fastestSharingPeriod}</strong>.</p></article>
          </div>
        </section>

        <NudgeHistory history={data.nudgeHistory} />
        <PrivacySettings latestDomain={data.latestDomain} onDataChanged={refresh} />
      </main>
    </div>
  )
}
