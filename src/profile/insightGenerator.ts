import type { RiskLevel } from './riskScorer'
import type { UserBehaviorProfile } from './profileBuilder'

interface InsightInput {
  riskLevel: RiskLevel
  dominantFrame: string
  profile: UserBehaviorProfile
  activeReadingSeconds: number
  estimatedReadPercent: number
}

function frameLabel(frame: string): string {
  return frame === 'us-vs-them' ? 'us-versus-them' : frame
}

/** Generate reflective language without judging the article or the user. */
export function generateNudgeMessage(input: InsightInput): string {
  if (input.riskLevel === 'low') return ''

  const averageSeconds = input.profile.averageSecondsBeforeShare
  const hasRepeatedPattern = input.profile.similarTopicShareCount >= 2

  if (input.riskLevel === 'high') {
    if (hasRepeatedPattern && averageSeconds !== null) {
      return `You’ve shared similar content before. Average read time before sharing: ${averageSeconds} seconds. Want to finish the article first?`
    }

    if (input.estimatedReadPercent < 40) {
      return `You’ve read about ${Math.round(input.estimatedReadPercent)}% of this article. Want to read a little more before sharing?`
    }

    return 'This resembles a pattern that has prompted quick shares before. Want a moment to review it first?'
  }

  if (input.dominantFrame !== 'neutral') {
    if (hasRepeatedPattern && averageSeconds !== null) {
      return `This article uses ${frameLabel(input.dominantFrame)} framing. You often share similar topics in about ${averageSeconds} seconds.`
    }
    return `This article uses ${frameLabel(input.dominantFrame)} framing. Want a moment to reflect before sharing?`
  }

  return `You’ve spent ${Math.round(input.activeReadingSeconds)} seconds with this article. Want to read a little more before sharing?`
}
