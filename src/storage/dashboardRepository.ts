import {
  db,
  type ArticleSessionRecord,
  type ContentClassificationRecord,
  type FeedbackEventRecord,
  type NudgeHistoryRecord,
  type ShareEventRecord,
} from './db'
import { getSettings, saveSettings } from './settingsRepository'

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
  acceptedNudges: number
  successfulNudges: number
  additionalReadingSeconds: number
  averageReadDepthGain: number
  hasDemoData: boolean
  topics: TopicInsight[]
  emotions: EmotionalInsight[]
  nudgeHistory: NudgeHistoryRecord[]
  feedbackRatings: number
  helpfulFeedback: number
  notRelevantFeedback: number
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
  const [sessions, classifications, shares, nudges, feedback] = await Promise.all([
    db.article_sessions.orderBy('openedAt').reverse().toArray(),
    db.content_classifications.toArray(),
    db.share_events.toArray(),
    db.nudge_history.orderBy('createdAt').reverse().limit(50).toArray(),
    db.feedback_events.orderBy('createdAt').reverse().toArray(),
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
  const acceptedNudges = nudges.filter((nudge) => nudge.userAction === 'accepted')
  const outcomeGains = acceptedNudges.map((nudge) => ({
    seconds: Math.max(
      0,
      (nudge.followUpReadingSeconds ?? 0) - (nudge.baselineReadingSeconds ?? 0),
    ),
    readPercent: Math.max(
      0,
      (nudge.followUpReadPercent ?? 0) - (nudge.baselineReadPercent ?? 0),
    ),
  }))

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
    latestDomain:
      sessions.find((session) => !session.id.startsWith('demo:'))?.domain ?? null,
    weeklyFearPercentage:
      weeklyClassifications.length === 0
        ? 0
        : Math.round((fearCount / weeklyClassifications.length) * 100),
    acceptedNudges: acceptedNudges.length,
    successfulNudges: outcomeGains.filter(
      (gain) => gain.seconds >= 15 || gain.readPercent >= 5,
    ).length,
    additionalReadingSeconds: Math.round(
      outcomeGains.reduce((total, gain) => total + gain.seconds, 0),
    ),
    averageReadDepthGain: Math.round(
      average(outcomeGains.map((gain) => gain.readPercent)) ?? 0,
    ),
    hasDemoData: sessions.some((session) => session.id.startsWith('demo:')),
    topics: Array.from(topicMap, ([topic, values]) => ({
      topic,
      articles: values.articles,
      shares: values.shareSeconds.length,
      averageShareSeconds: average(values.shareSeconds),
    })).sort((left, right) => right.articles - left.articles),
    emotions: emotions.sort((left, right) => right.percentage - left.percentage),
    nudgeHistory: nudges,
    feedbackRatings: feedback.length,
    helpfulFeedback: feedback.filter((item) => item.rating === 'helpful').length,
    notRelevantFeedback: feedback.filter((item) => item.rating === 'not-relevant').length,
  }
}

export async function exportLocalData(): Promise<Record<string, unknown>> {
  const [articleSessions, contentClassifications, shareEvents, nudgeHistory, feedbackEvents, settings] =
    await Promise.all([
      db.article_sessions.toArray(),
      db.content_classifications.toArray(),
      db.share_events.toArray(),
      db.nudge_history.toArray(),
      db.feedback_events.toArray(),
      getSettings(),
    ])

  return {
    exportedAt: new Date().toISOString(),
    article_sessions: articleSessions,
    content_classifications: contentClassifications,
    share_events: shareEvents,
    nudge_history: nudgeHistory,
    feedback_events: feedbackEvents,
    settings,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function recordArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value.filter(isRecord) as T[]) : []
}

async function storeLocalData(data: unknown): Promise<void> {
  if (!isRecord(data)) throw new Error('The selected file is not a valid NUDGE data file.')

  const sessions = recordArray<ArticleSessionRecord>(data.article_sessions)
  const classifications = recordArray<ContentClassificationRecord>(
    data.content_classifications,
  )
  const shares = recordArray<ShareEventRecord>(data.share_events)
  const nudges = recordArray<NudgeHistoryRecord>(data.nudge_history)
  const feedback = recordArray<FeedbackEventRecord>(data.feedback_events)

  if (
    sessions.length + classifications.length + shares.length + nudges.length +
      feedback.length ===
    0
  ) {
    throw new Error('The selected file contains no NUDGE records.')
  }

  await db.transaction(
    'rw',
    [
      db.article_sessions,
      db.content_classifications,
      db.share_events,
      db.nudge_history,
      db.feedback_events,
    ],
    async () => {
      await db.article_sessions.bulkPut(sessions)
      await db.content_classifications.bulkPut(
        classifications.map(({ id: _id, ...record }) => record),
      )
      await db.share_events.bulkPut(shares.map(({ id: _id, ...record }) => record))
      await db.nudge_history.bulkPut(nudges.map(({ id: _id, ...record }) => record))
      await db.feedback_events.bulkPut(
        feedback.map(({ id: _id, ...record }) => record),
      )
    },
  )

  if (isRecord(data.settings)) {
    const { id: _id, ...settings } = data.settings
    await saveSettings(settings)
  }
}

export function createSampleData(now = Date.now()): Record<string, unknown> {
  const day = 24 * 60 * 60 * 1000
  const session = (
    suffix: string,
    topic: string,
    readPercent: number,
    age: number,
  ): ArticleSessionRecord => ({
    id: `demo:${suffix}`,
    domain: 'demo.local',
    topic,
    openedAt: now - age,
    closedAt: now - age + 120000,
    activeReadingSeconds: Math.round(readPercent * 1.2),
    maxScrollDepthPercent: Math.min(100, readPercent + 15),
    estimatedReadPercent: readPercent,
    wordCount: 900,
    createdAt: now - age,
  })
  const sessions = [
    session('health-1', 'health', 12, 2 * 60 * 60 * 1000),
    session('health-2', 'health', 18, day * 2),
    session('health-3', 'health', 25, day * 3),
    session('politics-1', 'politics', 58, day * 4),
    session('finance-1', 'finance', 72, day * 5),
  ]
  const frameScores = [
    { fear: 78, outrage: 12, urgency: 44, frame: 'fear' },
    { fear: 66, outrage: 0, urgency: 52, frame: 'fear' },
    { fear: 71, outrage: 18, urgency: 35, frame: 'fear' },
    { fear: 20, outrage: 74, urgency: 22, frame: 'outrage' },
    { fear: 8, outrage: 0, urgency: 30, frame: 'urgency' },
  ]
  const classifications: ContentClassificationRecord[] = sessions.map((item, index) => ({
    articleSessionId: item.id,
    fearScore: frameScores[index].fear,
    outrageScore: frameScores[index].outrage,
    urgencyScore: frameScores[index].urgency,
    authorityScore: index < 3 ? 38 : 12,
    scarcityScore: index === 4 ? 45 : 0,
    usVsThemScore: index === 3 ? 55 : 0,
    clickbaitScore: index < 3 ? 42 : 20,
    dominantFrame: frameScores[index].frame,
    confidenceScore: 82,
    createdAt: item.createdAt + 1000,
  }))
  const shareSeconds = [5, 7, 6, 42, 68]
  const shares: ShareEventRecord[] = sessions.map((item, index) => ({
    articleSessionId: item.id,
    platform: index % 2 === 0 ? 'facebook' : 'x',
    secondsBeforeHover: shareSeconds[index],
    secondsBeforeClick: null,
    readPercentBeforeShare: item.estimatedReadPercent,
    wasNudgeShown: index < 4,
    wasNudgeDismissed: index === 1,
    createdAt: item.createdAt + shareSeconds[index] * 1000,
  }))
  const nudgeHistory: NudgeHistoryRecord[] = sessions.slice(0, 4).map((item, index) => {
    const userAction = index === 0 || index === 2
      ? 'accepted'
      : index === 1
        ? 'dismissed'
        : 'pending'
    const baselineReadPercent = userAction === 'accepted' ? item.estimatedReadPercent : null
    const baselineReadingSeconds = userAction === 'accepted'
      ? item.activeReadingSeconds
      : null
    return {
      articleSessionId: item.id,
      decisionId: `${item.openedAt}-${item.openedAt + 5000}`,
      nudgeType: 'share-risk',
      nudgeMessage:
        index < 3
          ? 'You’ve shared similar health content quickly before. Want to finish the article first?'
          : 'This article uses outrage framing. Want a moment to reflect before sharing?',
      riskScore: index < 3 ? 78 - index * 4 : 64,
      userAction,
      acceptedAt: userAction === 'accepted' ? item.createdAt + 7000 : null,
      baselineReadPercent,
      baselineReadingSeconds,
      followUpReadPercent:
        baselineReadPercent === null ? null : Math.min(100, baselineReadPercent + 32),
      followUpReadingSeconds:
        baselineReadingSeconds === null ? null : baselineReadingSeconds + 58,
      createdAt: item.createdAt + 6000,
    }
  })

  return {
    exportedAt: new Date(now).toISOString(),
    article_sessions: sessions,
    content_classifications: classifications,
    share_events: shares,
    nudge_history: nudgeHistory,
  }
}

export async function loadSampleData(): Promise<void> {
  const demoSessionIds = (await db.article_sessions.toArray())
    .filter((session) => session.id.startsWith('demo:'))
    .map((session) => session.id)
  if (demoSessionIds.length > 0) {
    const demoIds = new Set(demoSessionIds)
    await db.transaction(
      'rw',
      [db.article_sessions, db.content_classifications, db.share_events, db.nudge_history],
      async () => {
        await Promise.all([
          db.article_sessions.bulkDelete(demoSessionIds),
          db.content_classifications.filter((item) => demoIds.has(item.articleSessionId)).delete(),
          db.share_events.filter((item) => demoIds.has(item.articleSessionId)).delete(),
          db.nudge_history.filter((item) => demoIds.has(item.articleSessionId)).delete(),
        ])
      },
    )
  }
  await storeLocalData(createSampleData())
}
