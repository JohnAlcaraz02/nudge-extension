import type { AnalysisFeedback, FeedbackContext, FeedbackRating } from '../shared/types'
import { db, type FeedbackEventRecord } from './db'

export async function saveAnalysisFeedback(
  feedback: AnalysisFeedback,
): Promise<FeedbackEventRecord> {
  return db.transaction('rw', db.feedback_events, async () => {
    const existing = await db.feedback_events
      .where('articleSessionId')
      .equals(feedback.articleSessionId)
      .filter((item) => item.context === feedback.context)
      .last()
    const record: FeedbackEventRecord = {
      articleSessionId: feedback.articleSessionId,
      context: feedback.context,
      topic: feedback.topic,
      frame: feedback.frame,
      rating: feedback.rating,
      createdAt: feedback.occurredAt,
    }

    if (existing?.id !== undefined) {
      await db.feedback_events.update(existing.id, record)
      return { ...record, id: existing.id }
    }
    const id = await db.feedback_events.add(record)
    return { ...record, id }
  })
}

export async function getAnalysisFeedback(
  articleSessionId: string,
  context: FeedbackContext,
): Promise<FeedbackRating | null> {
  const feedback = await db.feedback_events
    .where('articleSessionId')
    .equals(articleSessionId)
    .filter((item) => item.context === context)
    .last()
  return feedback?.rating ?? null
}

export async function clearAnalysisFeedback(): Promise<void> {
  await db.feedback_events.clear()
}
