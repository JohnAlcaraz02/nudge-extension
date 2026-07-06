import { db, type NudgeHistoryRecord } from './db'
import { getSettings } from './settingsRepository'

export interface TopicInsight {
  topic: string
  articles: number
  shares: number
  averageShareSeconds: number | null
}

export interface EmotionalInsight {
  frame: string
  count: number
  percentage: number
  averageScore: number
}

export interface DashboardData {
  totalArticles: number
  totalShares: number
  averageReadDepth: number
  averageShareSeconds: number | null
  fastestShareSeconds: number | null
  fastestSharingPeriod: string
  latestDomain: string | null
  weeklyFearPercentage: number
  topics: TopicInsight[]
  emotions: EmotionalInsight[]
  nudgeHistory: NudgeHistoryRecord[]
}

function average(values: number[]): number | null {
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length
}

function periodForHour(hour: number): string {
  if (hour < 6) return 'late at night'
  if (hour < 12) return 'in the morning'
  if (hour < 18) return 'in the afternoon'
  if (hour < 23) return 'in the evening'
  return 'late at night'
}

export async function getDashboardData(): Promise<DashboardData> {
  const [sessions, classifications, shares, nudges] = await Promise.all([
    db.article_sessions.orderBy('openedAt').reverse().toArray(),
    db.content_classifications.toArray(),
    db.share_events.toArray(),
    db.nudge_history.orderBy('createdAt').reverse().limit(50).toArray(),
  ])
  const sessionsById = new Map(sessions.map((session) => [session.id, session]))
  const topicMap = new Map<string, { articles: number; shareSeconds: number[] }>()

  for (const session of sessions) {
    const current = topicMap.get(session.topic) ?? { articles: 0, shareSeconds: [] }
    current.articles += 1
    topicMap.set(session.topic, current)
  }
  for (const share of shares) {
    const topic = sessionsById.get(share.articleSessionId)?.topic ?? 'general'
    const current = topicMap.get(topic) ?? { articles: 0, shareSeconds: [] }
    current.shareSeconds.push(share.secondsBeforeHover)
    topicMap.set(topic, current)
  }

  const frameFields = [
    ['fear', 'fearScore'],
    ['outrage', 'outrageScore'],
    ['urgency', 'urgencyScore'],
    ['authority', 'authorityScore'],
    ['scarcity', 'scarcityScore'],
    ['us-vs-them', 'usVsThemScore'],
    ['clickbait', 'clickbaitScore'],
  ] as const
  const emotions = frameFields.map(([frame, field]) => {
    const scores = classifications.map((classification) => classification[field])
    const positiveScores = scores.filter((score) => score > 0)
    return {
      frame,
      count: positiveScores.length,
      percentage:
        classifications.length === 0
          ? 0
          : Math.round((positiveScores.length / classifications.length) * 100),
      averageScore: Math.round(average(positiveScores) ?? 0),
    }
  })
  const weekStart = Date.now() - 7 * 24 * 60 * 60 * 1000
  const weeklyClassifications = classifications.filter((item) => item.createdAt >= weekStart)
  const fearCount = weeklyClassifications.filter((item) => item.fearScore > 0).length
  const fastestShare = [...shares].sort(
    (left, right) => left.secondsBeforeHover - right.secondsBeforeHover,
  )[0]

  return {
    totalArticles: sessions.length,
    totalShares: shares.length,
    averageReadDepth: Math.round(
      average(sessions.map((session) => session.estimatedReadPercent)) ?? 0,
    ),
    averageShareSeconds: average(shares.map((share) => share.secondsBeforeHover)),
    fastestShareSeconds: fastestShare?.secondsBeforeHover ?? null,
    fastestSharingPeriod: fastestShare
      ? periodForHour(new Date(fastestShare.createdAt).getHours())
      : 'not enough data yet',
    latestDomain: sessions[0]?.domain ?? null,
    weeklyFearPercentage:
      weeklyClassifications.length === 0
        ? 0
        : Math.round((fearCount / weeklyClassifications.length) * 100),
    topics: Array.from(topicMap, ([topic, values]) => ({
      topic,
      articles: values.articles,
      shares: values.shareSeconds.length,
      averageShareSeconds: average(values.shareSeconds),
    })).sort((left, right) => right.articles - left.articles),
    emotions: emotions.sort((left, right) => right.percentage - left.percentage),
    nudgeHistory: nudges,
  }
}

export async function exportLocalData(): Promise<Record<string, unknown>> {
  const [articleSessions, contentClassifications, shareEvents, nudgeHistory, settings] =
    await Promise.all([
      db.article_sessions.toArray(),
      db.content_classifications.toArray(),
      db.share_events.toArray(),
      db.nudge_history.toArray(),
      getSettings(),
    ])

  return {
    exportedAt: new Date().toISOString(),
    article_sessions: articleSessions,
    content_classifications: contentClassifications,
    share_events: shareEvents,
    nudge_history: nudgeHistory,
    settings,
  }
}
