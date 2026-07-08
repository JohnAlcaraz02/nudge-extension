import type { EmotionalClassification, FramingEvidence } from '../shared/types'
import { EMOTION_DICTIONARIES, type EmotionCategory } from './dictionaries'

const HEADLINE_MATCH_WEIGHT = 22
const BODY_MATCH_WEIGHT = 8

function normalize(text: string): string {
  return text.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim()
}

function countPhrase(text: string, phrase: string): number {
  if (!text || !phrase) return 0

  let count = 0
  let position = 0
  while ((position = text.indexOf(phrase, position)) !== -1) {
    count += 1
    position += phrase.length
  }
  return count
}

function categoryScore(
  category: EmotionCategory,
  headline: string,
  body: string,
): { score: number; matches: number } {
  let weightedScore = 0
  let matches = 0

  for (const phrase of EMOTION_DICTIONARIES[category]) {
    const headlineMatches = countPhrase(headline, phrase)
    const bodyMatches = countPhrase(body, phrase)
    matches += headlineMatches + bodyMatches
    weightedScore += headlineMatches * HEADLINE_MATCH_WEIGHT + bodyMatches * BODY_MATCH_WEIGHT
  }

  return { score: Math.min(100, weightedScore), matches }
}

export function findFramingEvidence(
  headline: string,
  bodyText: string,
): FramingEvidence[] {
  const normalizedHeadline = normalize(headline)
  const normalizedBody = normalize(bodyText)
  const evidence: FramingEvidence[] = []

  for (const [category, phrases] of Object.entries(EMOTION_DICTIONARIES) as Array<
    [EmotionCategory, readonly string[]]
  >) {
    for (const phrase of phrases) {
      const count =
        countPhrase(normalizedHeadline, phrase) + countPhrase(normalizedBody, phrase)
      if (count > 0) evidence.push({ category, phrase, count })
    }
  }

  return evidence.sort((left, right) =>
    right.count === left.count
      ? right.phrase.length - left.phrase.length
      : right.count - left.count,
  )
}

export function classifyEmotion(headline: string, bodyText: string): EmotionalClassification {
  const normalizedHeadline = normalize(headline)
  const normalizedBody = normalize(bodyText)
  const categories = (Object.keys(EMOTION_DICTIONARIES) as EmotionCategory[]).map((category) => ({
    category,
    ...categoryScore(category, normalizedHeadline, normalizedBody),
  }))
  const ranked = [...categories].sort((left, right) => right.score - left.score)
  const dominant = ranked[0]
  const totalMatches = categories.reduce((total, category) => total + category.matches, 0)
  const scoreMargin = (dominant?.score ?? 0) - (ranked[1]?.score ?? 0)
  const confidenceScore =
    totalMatches === 0 ? 0 : Math.min(100, 30 + totalMatches * 8 + scoreMargin * 0.3)
  const scoreFor = (category: EmotionCategory) =>
    categories.find((result) => result.category === category)?.score ?? 0

  return {
    score: dominant?.score ?? 0,
    signals: categories.filter((category) => category.score > 0).map((category) => category.category),
    fearScore: scoreFor('fear'),
    outrageScore: scoreFor('outrage'),
    urgencyScore: scoreFor('urgency'),
    authorityScore: scoreFor('authority'),
    scarcityScore: scoreFor('scarcity'),
    usVsThemScore: scoreFor('us-vs-them'),
    clickbaitScore: scoreFor('clickbait'),
    dominantFrame: dominant && dominant.score > 0 ? dominant.category : 'neutral',
    confidenceScore: Math.round(confidenceScore),
  }
}

/*
Unit-like examples:

const fear = classifyEmotion('Deadly crisis warning', 'Officials described a risk.')
console.assert(fear.fearScore > 50 && fear.dominantFrame === 'fear')

const authority = classifyEmotion('Scientists confirm a breakthrough', 'The study proves the result.')
console.assert(authority.authorityScore > 0)

const neutral = classifyEmotion('Community garden opens', 'Residents planted vegetables together.')
console.assert(neutral.dominantFrame === 'neutral' && neutral.confidenceScore === 0)
*/
