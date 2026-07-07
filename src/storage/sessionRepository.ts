import type { ArticleSession } from '../shared/types'
import {
  db,
  type ArticleSessionRecord,
  type ContentClassificationRecord,
  type NudgeHistoryRecord,
  type ShareEventRecord,
} from './db'

export function createArticleSessionId(
  session: Pick<ArticleSession, 'id'>,
): string {
  return session.id
}

/** Convert a content-script snapshot without retaining raw article text. */
export function toArticleSessionRecord(
  session: ArticleSession,
  topic = 'general',
): ArticleSessionRecord {
  return {
    id: createArticleSessionId(session),
    domain: session.domain,
    topic,
    openedAt: session.openedAt,
    closedAt: session.isActive ? null : Date.now(),
    activeReadingSeconds: session.activeReadingTimeSeconds,
    maxScrollDepthPercent: session.maximumScrollDepthPercentage,
    estimatedReadPercent: session.estimatedReadPercentage,
    wordCount: session.estimatedWordCount,
    createdAt: Date.now(),
  }
}

export async function saveArticleSession(session: ArticleSessionRecord): Promise<string> {
  const existing = await db.article_sessions.get(session.id)
  await db.article_sessions.put({
    ...session,
    createdAt: existing?.createdAt ?? session.createdAt,
  })
  return session.id
}

export async function updateArticleSession(
  id: string,
  changes: Partial<Omit<ArticleSessionRecord, 'id' | 'createdAt'>>,
): Promise<void> {
  await db.article_sessions.update(id, changes)
}

export async function saveClassification(
  classification: ContentClassificationRecord,
): Promise<number> {
  const id = await db.content_classifications.add(classification)
  if (id === undefined) throw new Error('Classification was saved without an id')
  return id
}

export async function saveShareEvent(event: ShareEventRecord): Promise<number> {
  const id = await db.share_events.add(event)
  if (id === undefined) throw new Error('Share event was saved without an id')
  return id
}

export async function saveNudgeHistory(history: NudgeHistoryRecord): Promise<number> {
  const id = await db.nudge_history.add(history)
  if (id === undefined) throw new Error('Nudge history was saved without an id')
  return id
}

export async function recordNudgeOutcome(
  articleSessionId: string,
  decisionId: string,
  userAction: 'accepted' | 'dismissed',
  occurredAt: number,
): Promise<void> {
  await db.transaction('rw', [db.article_sessions, db.nudge_history, db.share_events], async () => {
    const nudge = await db.nudge_history
      .where('articleSessionId')
      .equals(articleSessionId)
      .filter((item) => item.decisionId === decisionId)
      .last()
    const session = await db.article_sessions.get(articleSessionId)
    if (nudge?.id !== undefined) {
      await db.nudge_history.update(nudge.id, {
        userAction,
        ...(userAction === 'accepted'
          ? {
              acceptedAt: occurredAt,
              baselineReadPercent: session?.estimatedReadPercent ?? null,
              baselineReadingSeconds: session?.activeReadingSeconds ?? null,
              followUpReadPercent: session?.estimatedReadPercent ?? null,
              followUpReadingSeconds: session?.activeReadingSeconds ?? null,
            }
          : {}),
      })
    }

    const share = await db.share_events
      .where('articleSessionId')
      .equals(articleSessionId)
      .last()
    if (share?.id !== undefined && userAction === 'dismissed') {
      await db.share_events.update(share.id, { wasNudgeDismissed: true })
    }
  })
}

export async function updateAcceptedNudgeOutcome(
  articleSessionId: string,
  readPercent: number,
  readingSeconds: number,
): Promise<void> {
  const acceptedNudges = await db.nudge_history
    .where('articleSessionId')
    .equals(articleSessionId)
    .filter((item) => item.userAction === 'accepted')
    .toArray()

  await Promise.all(
    acceptedNudges
      .filter((item) => item.id !== undefined)
      .map((item) =>
        db.nudge_history.update(item.id as number, {
          followUpReadPercent: Math.max(item.followUpReadPercent ?? 0, readPercent),
          followUpReadingSeconds: Math.max(
            item.followUpReadingSeconds ?? 0,
            readingSeconds,
          ),
        }),
      ),
  )
}

export async function getRecentSessions(limit = 20): Promise<ArticleSessionRecord[]> {
  const safeLimit = Math.max(0, Math.floor(limit))
  return db.article_sessions.orderBy('openedAt').reverse().limit(safeLimit).toArray()
}
