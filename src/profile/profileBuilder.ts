import { db } from '../storage/db'

export interface UserBehaviorProfile {
  recentSessionCount: number
  recentShareCount: number
  similarTopicShareCount: number
  averageSecondsBeforeShare: number | null
  averageReadPercentBeforeShare: number | null
  topicVulnerabilityScore: number
  repeatedPatternScore: number
  currentHourRiskScore: number
  calibrationAdjustment: number
  calibrationFeedbackCount: number
  helpfulFeedbackCount: number
  notRelevantFeedbackCount: number
}

function average(values: number[]): number | null {
  return values.length === 0
    ? null
    : values.reduce((total, value) => total + value, 0) / values.length
}

/** Build a compact behavioral profile from local records only. */
export async function buildBehaviorProfile(
  topic: string,
  dominantFrame: string,
  currentTime = new Date(),
): Promise<UserBehaviorProfile> {
  const [sessions, shares, classifications, feedback] = await Promise.all([
    db.article_sessions.orderBy('openedAt').reverse().limit(100).toArray(),
    db.share_events.orderBy('createdAt').reverse().limit(100).toArray(),
    db.content_classifications.orderBy('createdAt').reverse().limit(100).toArray(),
    db.feedback_events.orderBy('createdAt').reverse().limit(100).toArray(),
  ])
  const sessionsById = new Map(sessions.map((session) => [session.id, session]))
  const similarTopicShares = shares.filter(
    (share) => sessionsById.get(share.articleSessionId)?.topic === topic,
  )
  const riskySimilarShares = similarTopicShares.filter(
    (share) => share.readPercentBeforeShare < 40 || share.secondsBeforeHover < 20,
  )
  const sameFrameCount = classifications.filter(
    (classification) => classification.dominantFrame === dominantFrame,
  ).length
  const hour = currentTime.getHours()
  const sameHourShares = shares.filter(
    (share) => new Date(share.createdAt).getHours() === hour,
  )
  const riskySameHourShares = sameHourShares.filter(
    (share) => share.readPercentBeforeShare < 40 || share.secondsBeforeHover < 20,
  )
  const averageSeconds = average(shares.map((share) => share.secondsBeforeHover))
  const averageReadPercent = average(shares.map((share) => share.readPercentBeforeShare))
  const relevantFeedback = feedback.filter((item) => {
    const topicMatches = topic !== 'general' && item.topic === topic
    const frameMatches = dominantFrame !== 'neutral' && item.frame === dominantFrame
    return topicMatches || frameMatches
  })
  const helpfulFeedbackCount = relevantFeedback.filter(
    (item) => item.rating === 'helpful',
  ).length
  const notRelevantFeedbackCount = relevantFeedback.filter(
    (item) => item.rating === 'not-relevant',
  ).length
  const calibrationAdjustment = Math.max(
    -15,
    Math.min(10, helpfulFeedbackCount * 2 - notRelevantFeedbackCount * 4),
  )

  return {
    recentSessionCount: sessions.length,
    recentShareCount: shares.length,
    similarTopicShareCount: similarTopicShares.length,
    averageSecondsBeforeShare: averageSeconds === null ? null : Math.round(averageSeconds),
    averageReadPercentBeforeShare:
      averageReadPercent === null ? null : Math.round(averageReadPercent),
    topicVulnerabilityScore:
      similarTopicShares.length === 0
        ? 0
        : Math.round((riskySimilarShares.length / similarTopicShares.length) * 100),
    repeatedPatternScore: Math.min(
      100,
      riskySimilarShares.length * 18 + Math.max(0, sameFrameCount - 1) * 8,
    ),
    currentHourRiskScore:
      sameHourShares.length === 0
        ? 0
        : Math.round((riskySameHourShares.length / sameHourShares.length) * 100),
    calibrationAdjustment,
    calibrationFeedbackCount: relevantFeedback.length,
    helpfulFeedbackCount,
    notRelevantFeedbackCount,
  }
}
