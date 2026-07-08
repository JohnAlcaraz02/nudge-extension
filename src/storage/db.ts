import Dexie, { type EntityTable } from 'dexie'

export interface ArticleSessionRecord {
  id: string
  domain: string
  topic: string
  openedAt: number
  closedAt: number | null
  activeReadingSeconds: number
  maxScrollDepthPercent: number
  estimatedReadPercent: number
  wordCount: number
  createdAt: number
}

export interface ContentClassificationRecord {
  id?: number
  articleSessionId: string
  fearScore: number
  outrageScore: number
  urgencyScore: number
  authorityScore: number
  scarcityScore: number
  usVsThemScore: number
  clickbaitScore: number
  dominantFrame: string
  confidenceScore: number
  createdAt: number
}

export interface ShareEventRecord {
  id?: number
  articleSessionId: string
  platform: string
  secondsBeforeHover: number
  secondsBeforeClick: number | null
  readPercentBeforeShare: number
  wasNudgeShown: boolean
  wasNudgeDismissed: boolean
  createdAt: number
}

export interface NudgeHistoryRecord {
  id?: number
  articleSessionId: string
  decisionId?: string
  nudgeType: string
  nudgeMessage: string
  riskScore: number
  userAction: 'pending' | 'accepted' | 'dismissed' | 'ignored'
  acceptedAt: number | null
  baselineReadPercent: number | null
  baselineReadingSeconds: number | null
  followUpReadPercent: number | null
  followUpReadingSeconds: number | null
  createdAt: number
}

export interface SettingsRecord {
  id: string
  nudgesEnabled: boolean
  ignoredDomains: string[]
  sensitivityLevel: 'low' | 'medium' | 'high'
  dataRetentionDays: number
  debugMode: boolean
}

export interface FeedbackEventRecord {
  id?: number
  articleSessionId: string
  context: 'article-lab' | 'nudge'
  topic: string
  frame: string
  rating: 'helpful' | 'not-relevant'
  createdAt: number
}

class NudgeDatabase extends Dexie {
  article_sessions!: EntityTable<ArticleSessionRecord, 'id'>
  content_classifications!: EntityTable<ContentClassificationRecord, 'id'>
  share_events!: EntityTable<ShareEventRecord, 'id'>
  nudge_history!: EntityTable<NudgeHistoryRecord, 'id'>
  settings!: EntityTable<SettingsRecord, 'id'>
  feedback_events!: EntityTable<FeedbackEventRecord, 'id'>

  constructor() {
    super('nudge')
    this.version(1).stores({
      article_sessions: '&id, domain, topic, openedAt, createdAt',
      content_classifications: '++id, articleSessionId, dominantFrame, createdAt',
      share_events: '++id, articleSessionId, platform, createdAt',
      nudge_history: '++id, articleSessionId, nudgeType, userAction, createdAt',
      settings: '&id',
    })
    this.version(2).stores({
      article_sessions: '&id, domain, topic, openedAt, createdAt',
      content_classifications: '++id, articleSessionId, dominantFrame, createdAt',
      share_events: '++id, articleSessionId, platform, createdAt',
      nudge_history:
        '++id, articleSessionId, decisionId, nudgeType, userAction, createdAt',
      settings: '&id',
    })
    this.version(3)
      .stores({
        article_sessions: '&id, domain, topic, openedAt, createdAt',
        content_classifications: '++id, articleSessionId, dominantFrame, createdAt',
        share_events: '++id, articleSessionId, platform, createdAt',
        nudge_history:
          '++id, articleSessionId, decisionId, nudgeType, userAction, createdAt',
        settings: '&id',
      })
      .upgrade(async (transaction) => {
        await transaction
          .table('article_sessions')
          .toCollection()
          .modify((session: Record<string, unknown>) => {
            delete session.url
            delete session.title
          })
        await transaction
          .table('nudge_history')
          .toCollection()
          .modify((nudge: Record<string, unknown>) => {
            nudge.acceptedAt = null
            nudge.baselineReadPercent = null
            nudge.baselineReadingSeconds = null
            nudge.followUpReadPercent = null
            nudge.followUpReadingSeconds = null
          })
      })
    this.version(4).stores({
      article_sessions: '&id, domain, topic, openedAt, createdAt',
      content_classifications: '++id, articleSessionId, dominantFrame, createdAt',
      share_events: '++id, articleSessionId, platform, createdAt',
      nudge_history:
        '++id, articleSessionId, decisionId, nudgeType, userAction, createdAt',
      settings: '&id',
      feedback_events:
        '++id, articleSessionId, context, topic, frame, rating, createdAt',
    })
  }
}

export const db = new NudgeDatabase()
