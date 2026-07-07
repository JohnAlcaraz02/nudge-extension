export type ExtensionContext = 'background' | 'content' | 'popup' | 'dashboard'

export interface NudgeSettings {
  enabled: boolean
  sensitivity: 'low' | 'medium' | 'high'
}

export interface ReadingSignal {
  capturedAt: number
  readingDurationMs: number
  emotionalFramingScore: number
  shareSpeedMs?: number
  topicSensitivityScore: number
}

export interface ArticleSession {
  id: string
  url: string
  domain: string
  title: string
  headline: string
  articleText: string
  estimatedWordCount: number
  openedAt: number
  activeReadingTimeSeconds: number
  maximumScrollDepthPercentage: number
  estimatedReadPercentage: number
  isActive: boolean
}

export type SharePlatform = 'facebook' | 'x' | 'whatsapp' | 'messenger' | 'generic'

export interface ShareHoveredMessage {
  type: 'SHARE_HOVERED'
  payload: ArticleSession & { sharePlatform: SharePlatform }
}

export interface ReadingUpdate {
  articleSessionId: string
  activeReadingTimeSeconds: number
  maximumScrollDepthPercentage: number
  estimatedReadPercentage: number
  isActive: boolean
}

export interface EmotionalClassification {
  score: number
  signals: string[]
  fearScore: number
  outrageScore: number
  urgencyScore: number
  authorityScore: number
  scarcityScore: number
  usVsThemScore: number
  clickbaitScore: number
  dominantFrame: string
  confidenceScore: number
}

export interface TopicClassification {
  topic: string
  sensitivityScore: number
  matchedKeywords: number
  confidenceScore: number
}

export interface NudgeDecision {
  decisionId: string
  shouldNudge: boolean
  riskScore: number
  riskLevel: 'low' | 'medium' | 'high'
  nudgeMessage: string
  reasons: RiskContribution[]
  emotionalFramingScore: number
  topic: string
  topicSensitivityScore: number
}

export type RiskSignal =
  | 'emotional-framing'
  | 'reading-depth'
  | 'share-speed'
  | 'topic-pattern'
  | 'repeated-pattern'
  | 'time-of-day'

export interface RiskContribution {
  signal: RiskSignal
  label: string
  contribution: number
  detail: string
}

export interface NudgeInteraction {
  decisionId: string
  occurredAt: number
  articleSessionId: string
}

export interface ManipulationLensMatch {
  category: string
  count: number
}

export interface ManipulationLensStatus {
  available: boolean
  enabled: boolean
  totalMatches: number
  matches: ManipulationLensMatch[]
}

export type BackgroundMessage =
  | { type: 'ARTICLE_DETECTED'; payload: ArticleSession }
  | { type: 'READING_UPDATED'; payload: ReadingUpdate }
  | ShareHoveredMessage
  | { type: 'NUDGE_DISMISSED'; payload: NudgeInteraction }
  | { type: 'NUDGE_ACCEPTED'; payload: NudgeInteraction }
  | { type: 'GET_DEBUG_MODE'; payload: Record<string, never> }

export interface BackgroundResponse {
  ok: boolean
  decision?: NudgeDecision
  debugMode?: boolean
  error?: string
}

export interface DebugTabStatus {
  isArticle: boolean
  domain: string
  title: string
  readingSeconds: number
  scrollDepthPercent: number
  estimatedReadPercent: number
}
