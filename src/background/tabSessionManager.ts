import type { ArticleSession } from '../shared/types'

/**
 * A best-effort in-memory cache for fast updates. IndexedDB remains the source
 * of truth because a Manifest V3 service worker may be suspended at any time.
 */
class TabSessionManager {
  private readonly sessions = new Map<number, ArticleSession>()

  get(tabId: number | undefined): ArticleSession | undefined {
    return tabId === undefined ? undefined : this.sessions.get(tabId)
  }

  set(tabId: number | undefined, session: ArticleSession): void {
    if (tabId !== undefined) this.sessions.set(tabId, session)
  }

  update(tabId: number | undefined, session: ArticleSession): ArticleSession {
    const current = this.get(tabId)
    const updated = current ? { ...current, ...session } : session
    this.set(tabId, updated)
    return updated
  }

  remove(tabId: number): void {
    this.sessions.delete(tabId)
  }
}

export const tabSessionManager = new TabSessionManager()
