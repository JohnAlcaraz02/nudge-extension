import type { TopicClassification } from '../shared/types'
import { TOPIC_DICTIONARIES } from './dictionaries'

function countMatches(text: string, terms: readonly string[]): number {
  return terms.reduce((count, term) => count + (text.includes(term) ? 1 : 0), 0)
}

export function classifyTopic(headline: string, bodyText: string): TopicClassification {
  const headlineText = headline.toLowerCase()
  const body = bodyText.toLowerCase()
  const ranked = Object.entries(TOPIC_DICTIONARIES)
    .map(([topic, terms]) => {
      const headlineMatches = countMatches(headlineText, terms)
      const bodyMatches = countMatches(body, terms)
      return {
        topic,
        matchedKeywords: headlineMatches + bodyMatches,
        weightedMatches: headlineMatches * 2.5 + bodyMatches,
      }
    })
    .sort((left, right) => right.weightedMatches - left.weightedMatches)
  const strongest = ranked[0]

  if (!strongest || strongest.weightedMatches === 0) {
    return { topic: 'general', sensitivityScore: 0, matchedKeywords: 0, confidenceScore: 0 }
  }

  const runnerUpScore = ranked[1]?.weightedMatches ?? 0
  return {
    topic: strongest.topic,
    sensitivityScore: Math.min(100, Math.round(30 + strongest.weightedMatches * 12)),
    matchedKeywords: strongest.matchedKeywords,
    confidenceScore: Math.min(
      100,
      Math.round(35 + strongest.weightedMatches * 10 + (strongest.weightedMatches - runnerUpScore) * 5),
    ),
  }
}

/*
Unit-like example:
const result = classifyTopic('Election campaign begins', 'Voters will select the next president.')
console.assert(result.topic === 'politics' && result.sensitivityScore > 0)
*/
