import { db } from './db'
import { clearSettings } from './settingsRepository'

export interface ProfileSummary {
  totalArticles: number
  totalShares: number
  totalNudges: number
  dismissedNudges: number
  averageReadPercent: number
  averageSecondsBeforeShare: number
  dominantTopics: Array<{ topic: string; count: number }>
}

export interface TodayPopupSummary {
  articlesViewed: number
  averageReadDepth: number
  fastShareAttempts: number
  mostCommonEmotionalFrame: string
  topSensitiveTopic: string
}

function mostCommon(values: string[], fallback: string): string {
  const counts = new Map<string, number>()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  return (
    Array.from(counts.entries()).sort((left, right) => right[1] - left[1])[0]?.[0] ??
    fallback
  )
}

export async function getTodayPopupSummary(now = new Date()): Promise<TodayPopupSummary> {
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const sessions = await db.article_sessions
    .where('createdAt')
    .aboveOrEqual(startOfDay)
    .toArray()
  const sessionIds = new Set(sessions.map((session) => session.id))
  const [classifications, shares] = await Promise.all([
    db.content_classifications.where('createdAt').aboveOrEqual(startOfDay).toArray(),
    db.share_events.where('createdAt').aboveOrEqual(startOfDay).toArray(),
  ])
  const relevantClassifications = classifications.filter((item) =>
    sessionIds.has(item.articleSessionId),
  )
  const relevantShares = shares.filter((item) => sessionIds.has(item.articleSessionId))
  const averageReadDepth =
    sessions.length === 0
      ? 0
      : Math.round(
          sessions.reduce((total, session) => total + session.estimatedReadPercent, 0) /
            sessions.length,
        )

  return {
    articlesViewed: sessions.length,
    averageReadDepth,
    fastShareAttempts: relevantShares.filter((share) => share.secondsBeforeHover <= 30).length,
    mostCommonEmotionalFrame: mostCommon(
      relevantClassifications
        .map((classification) => classification.dominantFrame)
        .filter((frame) => frame !== 'neutral'),
      'None yet',
    ),
    topSensitiveTopic: mostCommon(
      sessions.map((session) => session.topic).filter((topic) => topic !== 'general'),
      'None yet',
    ),
  }
}

export async function getProfileSummary(): Promise<ProfileSummary> {
  const [sessions, shares, nudges] = await Promise.all([
    db.article_sessions.toArray(),
    db.share_events.toArray(),
    db.nudge_history.toArray(),
  ])
  const topicCounts = new Map<string, number>()

  for (const session of sessions) {
    topicCounts.set(session.topic, (topicCounts.get(session.topic) ?? 0) + 1)
  }

  const average = (values: number[]) =>
    values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length

  return {
    totalArticles: sessions.length,
    totalShares: shares.length,
    totalNudges: nudges.length,
    dismissedNudges: nudges.filter((nudge) => nudge.userAction === 'dismissed').length,
    averageReadPercent: Math.round(average(sessions.map((session) => session.estimatedReadPercent))),
    averageSecondsBeforeShare: Math.round(average(shares.map((share) => share.secondsBeforeHover))),
    dominantTopics: Array.from(topicCounts, ([topic, count]) => ({ topic, count }))
      .sort((left, right) => right.count - left.count)
      .slice(0, 5),
  }
}

export async function clearAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.article_sessions,
      db.content_classifications,
      db.share_events,
      db.nudge_history,
      db.feedback_events,
      db.settings,
    ],
    async () => {
      await Promise.all([
        db.article_sessions.clear(),
        db.content_classifications.clear(),
        db.share_events.clear(),
        db.nudge_history.clear(),
        db.feedback_events.clear(),
        db.settings.clear(),
      ])
    },
  )
  await clearSettings()
}

export async function enforceDataRetention(dataRetentionDays: number): Promise<void> {
  const safeDays = Math.min(3650, Math.max(1, Math.floor(dataRetentionDays)))
  const cutoff = Date.now() - safeDays * 24 * 60 * 60 * 1000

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
      await Promise.all([
        db.article_sessions.where('createdAt').below(cutoff).delete(),
        db.content_classifications.where('createdAt').below(cutoff).delete(),
        db.share_events.where('createdAt').below(cutoff).delete(),
        db.nudge_history.where('createdAt').below(cutoff).delete(),
        db.feedback_events.where('createdAt').below(cutoff).delete(),
      ])
    },
  )
}
