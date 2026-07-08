import type {
  EmotionalClassification,
  RiskContribution,
} from '../shared/types'
import { generateNudgeMessage } from './insightGenerator'
import type { UserBehaviorProfile } from './profileBuilder'

export type RiskLevel = 'low' | 'medium' | 'high'

export interface PersonalRiskInput {
  articleClassification: EmotionalClassification
  topic: string
  activeReadingSeconds: number
  estimatedReadPercent: number
  behaviorHistory: UserBehaviorProfile
  currentTime: Date
}

export interface PersonalRiskResult {
  riskScore: number
  riskLevel: RiskLevel
  shouldNudge: boolean
  nudgeMessage: string
  reasons: RiskContribution[]
}

function clamp(value: number): number {
  return Math.min(100, Math.max(0, value))
}

function fastSharingScore(activeReadingSeconds: number): number {
  if (activeReadingSeconds <= 5) return 100
  if (activeReadingSeconds <= 15) return 80
  if (activeReadingSeconds <= 30) return 55
  if (activeReadingSeconds <= 60) return 25
  return 0
}

function fallbackTimeOfDayRisk(currentTime: Date): number {
  const hour = currentTime.getHours()
  if (hour >= 23 || hour < 5) return 70
  if (hour >= 20) return 35
  return 10
}

export function scorePersonalRisk(input: PersonalRiskInput): PersonalRiskResult {
  const emotionalManipulationScore = clamp(input.articleClassification.score)
  const lowReadingDepthScore = 100 - clamp(input.estimatedReadPercent)
  const sharingSpeedScore = fastSharingScore(input.activeReadingSeconds)
  const topicVulnerabilityScore = clamp(input.behaviorHistory.topicVulnerabilityScore)
  const repeatedPatternScore = clamp(input.behaviorHistory.repeatedPatternScore)
  const timeOfDayRiskScore =
    input.behaviorHistory.recentShareCount > 0
      ? clamp(input.behaviorHistory.currentHourRiskScore)
      : fallbackTimeOfDayRisk(input.currentTime)

  // Base formula weights total exactly 100%. Local feedback applies a bounded
  // transparent adjustment after the base score is calculated.
  const baseRiskScore = Math.round(
    emotionalManipulationScore * 0.25 +
      lowReadingDepthScore * 0.25 +
      sharingSpeedScore * 0.2 +
      topicVulnerabilityScore * 0.15 +
      repeatedPatternScore * 0.1 +
      timeOfDayRiskScore * 0.05,
  )
  const riskScore = Math.round(
    clamp(baseRiskScore + input.behaviorHistory.calibrationAdjustment),
  )
  const riskLevel: RiskLevel = riskScore >= 70 ? 'high' : riskScore >= 40 ? 'medium' : 'low'
  const shouldNudge = riskLevel !== 'low'
  const nudgeMessage = generateNudgeMessage({
    riskLevel,
    dominantFrame: input.articleClassification.dominantFrame,
    profile: input.behaviorHistory,
    activeReadingSeconds: input.activeReadingSeconds,
    estimatedReadPercent: input.estimatedReadPercent,
  })

  const allReasons: RiskContribution[] = [
    {
      signal: 'emotional-framing',
      label: 'Emotional framing',
      contribution: Math.round(emotionalManipulationScore * 0.25),
      detail:
        input.articleClassification.dominantFrame === 'neutral'
          ? 'No strong emotional frame detected'
          : `${input.articleClassification.dominantFrame.replace('us-vs-them', 'Us-versus-them')} framing detected`,
    },
    {
      signal: 'reading-depth',
      label: 'Reading depth',
      contribution: Math.round(lowReadingDepthScore * 0.25),
      detail: `${Math.round(input.estimatedReadPercent)}% read at share intent`,
    },
    {
      signal: 'share-speed',
      label: 'Decision speed',
      contribution: Math.round(sharingSpeedScore * 0.2),
      detail: `Share intent after ${Math.round(input.activeReadingSeconds)} seconds of active reading`,
    },
    {
      signal: 'topic-pattern',
      label: 'Topic pattern',
      contribution: Math.round(topicVulnerabilityScore * 0.15),
      detail: `${input.topic} sensitivity based on local history`,
    },
    {
      signal: 'repeated-pattern',
      label: 'Repeated pattern',
      contribution: Math.round(repeatedPatternScore * 0.1),
      detail: 'Similar local reading and sharing behavior',
    },
    {
      signal: 'time-of-day',
      label: 'Time pattern',
      contribution: Math.round(timeOfDayRiskScore * 0.05),
      detail: 'Time-of-day pattern from local activity',
    },
  ]
  if (input.behaviorHistory.calibrationAdjustment !== 0) {
    allReasons.push({
      signal: 'local-calibration',
      label: 'Your local feedback',
      contribution: input.behaviorHistory.calibrationAdjustment,
      detail: `${input.behaviorHistory.calibrationFeedbackCount} rating${input.behaviorHistory.calibrationFeedbackCount === 1 ? '' : 's'} on similar topics or framing`,
    })
  }
  const reasons = allReasons
    .filter((reason) => reason.contribution !== 0)
    .sort((left, right) => Math.abs(right.contribution) - Math.abs(left.contribution))

  return { riskScore, riskLevel, shouldNudge, nudgeMessage, reasons }
}
