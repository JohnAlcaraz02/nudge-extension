import type {
  AnalysisFeedback,
  ArticleSession,
  BackgroundMessage,
  CurrentPageAnalysis,
  EmotionalClassification,
  NudgeDecision,
  TopicClassification,
} from '../shared/types'
import { classifyEmotion, findFramingEvidence } from '../nlp/emotionClassifier'
import { classifyTopic } from '../nlp/topicClassifier'
import { buildBehaviorProfile } from '../profile/profileBuilder'
import { scorePersonalRisk } from '../profile/riskScorer'
import { enforceDataRetention } from '../storage/profileRepository'
import {
  recordNudgeOutcome,
  saveArticleSession,
  saveClassification,
  saveNudgeHistory,
  saveShareEvent,
  toArticleSessionRecord,
  updateArticleSession,
  updateAcceptedNudgeOutcome,
} from '../storage/sessionRepository'
import { getSettings } from '../storage/settingsRepository'
import {
  getAnalysisFeedback,
  saveAnalysisFeedback,
} from '../storage/feedbackRepository'
import { tabSessionManager } from './tabSessionManager'

let retentionCheck: Promise<void> | null = null

function isAnalysisFeedback(value: unknown): value is AnalysisFeedback {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Partial<AnalysisFeedback>
  return (
    typeof candidate.articleSessionId === 'string' &&
    candidate.articleSessionId.length > 0 &&
    candidate.articleSessionId.length <= 100 &&
    (candidate.context === 'article-lab' || candidate.context === 'nudge') &&
    typeof candidate.topic === 'string' &&
    candidate.topic.length <= 50 &&
    typeof candidate.frame === 'string' &&
    candidate.frame.length <= 50 &&
    (candidate.rating === 'helpful' || candidate.rating === 'not-relevant') &&
    typeof candidate.occurredAt === 'number' &&
    Number.isFinite(candidate.occurredAt)
  )
}

async function ensureRetentionPolicy(): Promise<void> {
  if (!retentionCheck) {
    retentionCheck = getSettings()
      .then((settings) => enforceDataRetention(settings.dataRetentionDays))
      .catch((error: unknown) => {
        retentionCheck = null
        throw error
      })
  }
  await retentionCheck
}

async function calculateNudgeDecision(
  session: ArticleSession,
  emotion: EmotionalClassification,
  topic: TopicClassification,
): Promise<NudgeDecision> {
  const profile = await buildBehaviorProfile(topic.topic, emotion.dominantFrame)
  const assessment = scorePersonalRisk({
    articleClassification: emotion,
    topic: topic.topic,
    activeReadingSeconds: session.activeReadingTimeSeconds,
    estimatedReadPercent: session.estimatedReadPercentage,
    behaviorHistory: profile,
    currentTime: new Date(),
  })

  return {
    decisionId: `${session.openedAt}-${Date.now()}`,
    shouldNudge: assessment.shouldNudge,
    riskScore: assessment.riskScore,
    riskLevel: assessment.riskLevel,
    nudgeMessage: assessment.nudgeMessage,
    reasons: assessment.reasons,
    emotionalFramingScore: emotion.score,
    dominantFrame: emotion.dominantFrame,
    topic: topic.topic,
    topicSensitivityScore: topic.sensitivityScore,
  }
}

async function analyzeCurrentPage(session: ArticleSession): Promise<CurrentPageAnalysis> {
  const emotion = classifyEmotion(session.headline, session.articleText)
  const topic = classifyTopic(session.headline, session.articleText)
  const [profile, feedbackRating] = await Promise.all([
    buildBehaviorProfile(topic.topic, emotion.dominantFrame),
    getAnalysisFeedback(session.id, 'article-lab'),
  ])
  const currentTime = new Date()
  const assess = (activeReadingSeconds: number, estimatedReadPercent: number) =>
    scorePersonalRisk({
      articleClassification: emotion,
      topic: topic.topic,
      activeReadingSeconds,
      estimatedReadPercent,
      behaviorHistory: profile,
      currentTime,
    })
  const current = assess(
    session.activeReadingTimeSeconds,
    session.estimatedReadPercentage,
  )
  const targetReadPercentage = Math.min(
    100,
    Math.max(50, session.estimatedReadPercentage + 20),
  )
  const pauseSeconds = session.activeReadingTimeSeconds + 30
  const scenarioInputs = [
    {
      id: 'read-more' as const,
      label: `Read to ${targetReadPercentage}%`,
      detail: 'Changes only the reading-depth signal',
      activeSeconds: session.activeReadingTimeSeconds,
      readPercentage: targetReadPercentage,
    },
    {
      id: 'pause' as const,
      label: 'Pause for 30 seconds',
      detail: 'Changes only the decision-speed signal',
      activeSeconds: pauseSeconds,
      readPercentage: session.estimatedReadPercentage,
    },
    {
      id: 'read-and-pause' as const,
      label: 'Read more and pause',
      detail: 'Changes reading depth and decision speed',
      activeSeconds: pauseSeconds,
      readPercentage: targetReadPercentage,
    },
  ]
  const framingScores = [
    ['fear', emotion.fearScore],
    ['outrage', emotion.outrageScore],
    ['urgency', emotion.urgencyScore],
    ['authority', emotion.authorityScore],
    ['scarcity', emotion.scarcityScore],
    ['us-vs-them', emotion.usVsThemScore],
    ['clickbait', emotion.clickbaitScore],
  ].map(([category, score]) => ({ category: String(category), score: Number(score) }))

  return {
    articleSessionId: session.id,
    analyzedAt: Date.now(),
    riskScore: current.riskScore,
    riskLevel: current.riskLevel,
    estimatedReadPercentage: session.estimatedReadPercentage,
    activeReadingSeconds: session.activeReadingTimeSeconds,
    emotionalFramingScore: emotion.score,
    dominantFrame: emotion.dominantFrame,
    topic: topic.topic,
    topicSensitivityScore: topic.sensitivityScore,
    confidenceScore: emotion.confidenceScore,
    reasons: current.reasons.map((reason) => {
      if (reason.signal === 'reading-depth') {
        return {
          ...reason,
          detail: `${Math.round(session.estimatedReadPercentage)}% currently read`,
        }
      }
      if (reason.signal === 'share-speed') {
        return {
          ...reason,
          detail: `${Math.round(session.activeReadingTimeSeconds)} seconds of active reading so far`,
        }
      }
      return reason
    }),
    framingScores: framingScores.sort((left, right) => right.score - left.score),
    evidence: findFramingEvidence(session.headline, session.articleText),
    scenarios: scenarioInputs.map((scenario) => {
      const result = assess(scenario.activeSeconds, scenario.readPercentage)
      return {
        id: scenario.id,
        label: scenario.label,
        detail: scenario.detail,
        riskScore: result.riskScore,
        reduction: Math.max(0, current.riskScore - result.riskScore),
      }
    }),
    feedbackRating,
    calibrationAdjustment: profile.calibrationAdjustment,
    calibrationFeedbackCount: profile.calibrationFeedbackCount,
  }
}

function isBackgroundMessage(value: unknown): value is BackgroundMessage {
  if (typeof value !== 'object' || value === null || !('type' in value) || !('payload' in value)) {
    return false
  }

  return [
    'ARTICLE_DETECTED',
    'READING_UPDATED',
    'SHARE_HOVERED',
    'NUDGE_DISMISSED',
    'NUDGE_ACCEPTED',
    'ANALYZE_CURRENT_PAGE',
    'RECORD_ANALYSIS_FEEDBACK',
    'GET_DEBUG_MODE',
  ].includes(String(value.type))
}

export async function routeEvent(message: unknown, tabId?: number): Promise<unknown> {
  if (!isBackgroundMessage(message)) return { ok: false, error: 'Unsupported message' }
  await ensureRetentionPolicy()

  switch (message.type) {
    case 'GET_DEBUG_MODE': {
      const settings = await getSettings()
      return { ok: true, debugMode: settings.debugMode }
    }

    case 'ARTICLE_DETECTED': {
      const session = tabSessionManager.update(tabId, message.payload)
      await saveArticleSession(toArticleSessionRecord(session))
      return { ok: true }
    }

    case 'ANALYZE_CURRENT_PAGE': {
      return { ok: true, analysis: await analyzeCurrentPage(message.payload) }
    }

    case 'RECORD_ANALYSIS_FEEDBACK': {
      if (!isAnalysisFeedback(message.payload)) {
        return { ok: false, error: 'Invalid feedback message' }
      }
      await saveAnalysisFeedback(message.payload)
      return { ok: true }
    }

    case 'READING_UPDATED': {
      const id = message.payload.articleSessionId
      await updateArticleSession(id, {
        activeReadingSeconds: message.payload.activeReadingTimeSeconds,
        maxScrollDepthPercent: message.payload.maximumScrollDepthPercentage,
        estimatedReadPercent: message.payload.estimatedReadPercentage,
        closedAt: message.payload.isActive ? null : Date.now(),
      })
      await updateAcceptedNudgeOutcome(
        id,
        message.payload.estimatedReadPercentage,
        message.payload.activeReadingTimeSeconds,
      )
      return { ok: true }
    }

    case 'SHARE_HOVERED': {
      const session = tabSessionManager.update(tabId, message.payload)
      const emotion = classifyEmotion(session.headline, session.articleText)
      const topic = classifyTopic(session.headline, session.articleText)
      const calculatedDecision = await calculateNudgeDecision(session, emotion, topic)
      const settings = await getSettings()
      const nudgesAllowed =
        settings.nudgesEnabled && !settings.ignoredDomains.includes(session.domain)
      const threshold = { low: 70, medium: 55, high: 40 }[settings.sensitivityLevel]
      const shouldNudge = nudgesAllowed && calculatedDecision.riskScore >= threshold
      const decision: NudgeDecision = {
        ...calculatedDecision,
        shouldNudge,
        nudgeMessage: shouldNudge ? calculatedDecision.nudgeMessage : '',
        reasons: shouldNudge ? calculatedDecision.reasons : [],
      }

      const articleSession = toArticleSessionRecord(session, topic.topic)
      const articleSessionId = await saveArticleSession(articleSession)
      const now = Date.now()

      await saveClassification({
        articleSessionId,
        fearScore: emotion.fearScore,
        outrageScore: emotion.outrageScore,
        urgencyScore: emotion.urgencyScore,
        authorityScore: emotion.authorityScore,
        scarcityScore: emotion.scarcityScore,
        usVsThemScore: emotion.usVsThemScore,
        clickbaitScore: emotion.clickbaitScore,
        dominantFrame: emotion.dominantFrame,
        confidenceScore: emotion.confidenceScore,
        createdAt: now,
      })
      await saveShareEvent({
        articleSessionId,
        platform: message.payload.sharePlatform,
        secondsBeforeHover: Math.max(0, Math.round((now - session.openedAt) / 1000)),
        secondsBeforeClick: null,
        readPercentBeforeShare: session.estimatedReadPercentage,
        wasNudgeShown: decision.shouldNudge,
        wasNudgeDismissed: false,
        createdAt: now,
      })
      if (decision.shouldNudge) {
        await saveNudgeHistory({
          articleSessionId,
          decisionId: decision.decisionId,
          nudgeType: 'share-risk',
          nudgeMessage: decision.nudgeMessage,
          riskScore: decision.riskScore,
          userAction: 'pending',
          acceptedAt: null,
          baselineReadPercent: null,
          baselineReadingSeconds: null,
          followUpReadPercent: null,
          followUpReadingSeconds: null,
          createdAt: now,
        })
      }
      return { ok: true, decision }
    }

    case 'NUDGE_DISMISSED':
    case 'NUDGE_ACCEPTED':
      {
        await recordNudgeOutcome(
          message.payload.articleSessionId,
          message.payload.decisionId,
          message.type === 'NUDGE_ACCEPTED' ? 'accepted' : 'dismissed',
          message.payload.occurredAt,
        )
      }
      return { ok: true }
  }
}
