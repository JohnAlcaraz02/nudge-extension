import type { EmotionalClassification, TopicClassification } from '../shared/types'

export interface RiskScoreInput {
  emotion: EmotionalClassification
  topic: TopicClassification
  estimatedReadPercent: number
  secondsBeforeShare: number
  threshold?: number
}

export interface RiskScoreResult {
  riskScore: number
  shouldNudge: boolean
  reasons: string[]
}

export function calculateRiskScore(input: RiskScoreInput): RiskScoreResult {
  const unreadRisk = 100 - Math.min(100, Math.max(0, input.estimatedReadPercent))
  const speedRisk = input.secondsBeforeShare <= 10 ? 100 : input.secondsBeforeShare <= 30 ? 60 : 0
  const riskScore = Math.round(
    input.emotion.score * 0.4 +
      input.topic.sensitivityScore * 0.25 +
      unreadRisk * 0.25 +
      speedRisk * 0.1,
  )
  const reasons: string[] = []

  if (input.estimatedReadPercent < 35) reasons.push('You may be sharing before reading much of the article.')
  if (input.secondsBeforeShare <= 15) reasons.push('This share decision happened quickly.')
  if (input.emotion.score >= 35) reasons.push('The article uses emotionally charged framing.')
  if (input.topic.sensitivityScore >= 50) {
    reasons.push(`This appears to be a sensitive ${input.topic.topic} topic.`)
  }

  return { riskScore, shouldNudge: riskScore >= (input.threshold ?? 55), reasons }
}

/*
Unit-like example:
const result = calculateRiskScore({ emotion, topic, estimatedReadPercent: 10, secondsBeforeShare: 5 })
console.assert(result.riskScore >= 0 && result.riskScore <= 100)
*/
