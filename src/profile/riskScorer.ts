import type { EmotionalClassification } from '../shared/types'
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

  // Formula weights total exactly 100%.
  const riskScore = Math.round(
    emotionalManipulationScore * 0.25 +
      lowReadingDepthScore * 0.25 +
      sharingSpeedScore * 0.2 +
      topicVulnerabilityScore * 0.15 +
      repeatedPatternScore * 0.1 +
      timeOfDayRiskScore * 0.05,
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

  return { riskScore, riskLevel, shouldNudge, nudgeMessage }
}
