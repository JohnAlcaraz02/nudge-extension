import type {
  ArticleSession,
  BackgroundMessage,
  BackgroundResponse,
  DebugTabStatus,
  ManipulationLensStatus,
  ReadingUpdate,
  SharePlatform,
  ShareHoveredMessage,
} from '../shared/types'
import { showNudgeOverlay, type NudgeOverlayAction } from './nudgeOverlay'
import {
  findArticleContentRoot,
  normalizedText,
  paragraphText,
} from './articleDom'
import {
  getManipulationLensStatus,
  toggleManipulationLens,
} from './manipulationLens'

// Keep the local Chrome declaration narrow until @types/chrome is available.
declare const chrome: {
  runtime: {
    id?: string
    lastError?: { message?: string }
    sendMessage(
      message: BackgroundMessage,
      callback?: (response?: BackgroundResponse) => void,
    ): void
    onMessage: {
      addListener(
        callback: (
          message: unknown,
          sender: unknown,
          sendResponse: (
            response: DebugTabStatus | ManipulationLensStatus | BackgroundResponse,
          ) => void,
        ) => boolean | void,
      ): void
    }
  }
}

const CONTENT_SCRIPT_MARKER = 'data-nudge-content-script'
const WORDS_PER_MINUTE = 200
const SHARE_TEXT_PATTERN = /\b(share|post|send|tweet|repost)\b/i
const SHARE_HREF_PATTERNS = [
  'facebook.com/sharer',
  'twitter.com/intent',
  'x.com',
  'whatsapp',
  'messenger',
]
let debugMode = false
let currentSessionSnapshot: (() => ArticleSession) | null = null

/** Old content scripts survive an extension reload until their tab refreshes. */
function safeSendMessage(
  message: BackgroundMessage,
  callback?: (response?: BackgroundResponse) => void,
): void {
  try {
    if (!chrome.runtime.id) {
      callback?.()
      return
    }
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) callback?.()
      else callback?.(response)
    })
  } catch {
    // The extension was reloaded or removed. The stale script becomes inert
    // until the user refreshes this tab and Chrome injects the new version.
    callback?.()
  }
}

function debugLog(label: string, value?: unknown): void {
  if (!debugMode) return
  if (value === undefined) console.debug(`[NUDGE debug] ${label}`)
  else console.debug(`[NUDGE debug] ${label}`, value)
}

/** Normalize visible page text before measuring or sending it internally. */
function normalizeText(value: string | null | undefined): string {
  return normalizedText(value)
}

function countWords(text: string): number {
  return text ? text.split(/\s+/).length : 0
}

/**
 * Prefer semantic article containers. Read paragraph nodes directly instead
 * of cloning a potentially huge document tree.
 */
function extractArticleText(): string {
  const source = findArticleContentRoot()
  if (!source) return ''
  return paragraphText(source)
}

function getMetaContent(selector: string): string {
  return normalizeText(document.querySelector<HTMLMetaElement>(selector)?.content)
}

/** Use multiple weak signals because publisher markup varies substantially. */
function isProbablyArticle(articleText: string): boolean {
  const contentRoot = findArticleContentRoot()
  const hasSemanticArticleRoot =
    contentRoot?.matches('article:not([role="listitem"])') === true
  const hasExplicitArticleBody =
    contentRoot?.matches(
      '[itemprop="articleBody"], .entry-content, .post-content, .article-content, .elementor-widget-theme-post-content',
    ) === true
  const hasArticleSchema = Array.from(
    document.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]'),
  ).some((script) => /"@type"\s*:\s*"(?:News)?Article"/i.test(script.textContent ?? ''))
  const declaresArticle =
    getMetaContent('meta[property="og:type"]').toLowerCase() === 'article' ||
    document.querySelector('[itemtype*="schema.org/Article"]') !== null ||
    hasArticleSchema
  const hasHeadline = document.querySelector('h1') !== null
  const hasPublicationDate =
    document.querySelector(
      'meta[property="article:published_time"], meta[name="date"], time[datetime]',
    ) !== null
  const hasAuthor =
    document.querySelector(
      'meta[name="author"], [rel="author"], [itemprop="author"], [class*="author"]',
    ) !== null
  const paragraphCount = contentRoot
    ? Array.from(contentRoot.querySelectorAll('p')).filter(
        (paragraph) =>
          !paragraph.closest(
            'nav, aside, footer, form, [role="navigation"], [aria-hidden="true"]',
          ),
      ).length
    : 0
  const wordCount = countWords(articleText)
  const isInteractiveApplication =
    !declaresArticle &&
    !hasExplicitArticleBody &&
    !hasSemanticArticleRoot &&
    document.querySelector(
      '[role="application"], [role="feed"], [contenteditable="true"]',
    ) !== null

  if (isInteractiveApplication) return false

  return (
    (declaresArticle && hasHeadline && wordCount >= 80) ||
    (hasExplicitArticleBody && hasHeadline && paragraphCount >= 2 && wordCount >= 120) ||
    (hasSemanticArticleRoot && hasHeadline && paragraphCount >= 3 && wordCount >= 150) ||
    (hasHeadline &&
      hasPublicationDate &&
      hasAuthor &&
      paragraphCount >= 3 &&
      wordCount >= 250)
  )
}

function getHeadline(): string {
  return (
    normalizeText(document.querySelector('h1')?.textContent) ||
    getMetaContent('meta[property="og:title"]') ||
    normalizeText(document.title)
  )
}

function calculateScrollDepth(): number {
  const root = document.documentElement
  const pageHeight = Math.max(root.scrollHeight, document.body?.scrollHeight ?? 0)
  if (pageHeight <= window.innerHeight) return 100

  const viewportBottom = window.scrollY + window.innerHeight
  return Math.min(100, Math.max(0, (viewportBottom / pageHeight) * 100))
}

function isShareControl(element: Element): boolean {
  const text = normalizeText(element.textContent)
  const ariaLabel = normalizeText(element.getAttribute('aria-label'))
  const href = element instanceof HTMLAnchorElement ? element.href.toLowerCase() : ''

  return (
    SHARE_TEXT_PATTERN.test(text) ||
    /share/i.test(ariaLabel) ||
    SHARE_HREF_PATTERNS.some((pattern) => href.includes(pattern))
  )
}

function detectSharePlatform(element: Element): SharePlatform {
  const href = element instanceof HTMLAnchorElement ? element.href.toLowerCase() : ''
  const label = `${normalizeText(element.textContent)} ${normalizeText(element.getAttribute('aria-label'))}`.toLowerCase()

  if (href.includes('facebook.com/sharer') || label.includes('facebook')) return 'facebook'
  if (href.includes('twitter.com/intent') || href.includes('x.com') || /\b(tweet|repost)\b/.test(label)) return 'x'
  if (href.includes('whatsapp') || label.includes('whatsapp')) return 'whatsapp'
  if (href.includes('messenger') || label.includes('messenger')) return 'messenger'
  return 'generic'
}

function initializeArticleTracking(articleText: string): void {
  const articleSessionId = crypto.randomUUID()
  const openedAt = Date.now()
  const estimatedWordCount = countWords(articleText)
  let maximumScrollDepth = calculateScrollDepth()
  let lastLoggedScrollDepth = Math.floor(maximumScrollDepth / 5) * 5
  let accumulatedActiveMs = 0
  let activeStartedAt: number | null = null
  const hoveredControls = new WeakSet<Element>()

  const isPageActive = () => document.visibilityState === 'visible' && document.hasFocus()

  // Active time is accumulated only while the document is visible and focused.
  const updateActiveState = () => {
    const now = performance.now()
    if (isPageActive() && activeStartedAt === null) {
      activeStartedAt = now
    } else if (!isPageActive() && activeStartedAt !== null) {
      accumulatedActiveMs += now - activeStartedAt
      activeStartedAt = null
    }
  }

  const getActiveReadingSeconds = () => {
    const currentActiveMs =
      activeStartedAt === null ? 0 : performance.now() - activeStartedAt
    return Math.round((accumulatedActiveMs + currentActiveMs) / 1000)
  }

  const createSessionSnapshot = (): ArticleSession => {
    const activeReadingTimeSeconds = getActiveReadingSeconds()
    const estimatedReadingSeconds = Math.max(1, (estimatedWordCount / WORDS_PER_MINUTE) * 60)
    const timeBasedProgress = (activeReadingTimeSeconds / estimatedReadingSeconds) * 100

    return {
      id: articleSessionId,
      url: window.location.href,
      domain: window.location.hostname,
      title: normalizeText(document.title),
      headline: getHeadline(),
      articleText,
      estimatedWordCount,
      openedAt,
      activeReadingTimeSeconds,
      maximumScrollDepthPercentage: Math.round(maximumScrollDepth),
      // Reaching text requires both time and scroll progress, so use the more
      // conservative signal rather than overstating how much was read.
      estimatedReadPercentage: Math.round(
        Math.min(100, maximumScrollDepth, timeBasedProgress),
      ),
      isActive: isPageActive(),
    }
  }
  currentSessionSnapshot = createSessionSnapshot
  debugLog('article detected', {
    domain: window.location.hostname,
    wordCount: estimatedWordCount,
  })

  const sendReadingUpdate = () => {
    const snapshot = createSessionSnapshot()
    const payload: ReadingUpdate = {
      articleSessionId: snapshot.id,
      activeReadingTimeSeconds: snapshot.activeReadingTimeSeconds,
      maximumScrollDepthPercentage: snapshot.maximumScrollDepthPercentage,
      estimatedReadPercentage: snapshot.estimatedReadPercentage,
      isActive: snapshot.isActive,
    }
    safeSendMessage(
      { type: 'READING_UPDATED', payload },
    )
  }

  safeSendMessage(
    { type: 'ARTICLE_DETECTED', payload: createSessionSnapshot() },
  )

  const handleScroll = () => {
    maximumScrollDepth = Math.max(maximumScrollDepth, calculateScrollDepth())
    const scrollBucket = Math.floor(maximumScrollDepth / 5) * 5
    if (scrollBucket > lastLoggedScrollDepth) {
      lastLoggedScrollDepth = scrollBucket
      debugLog('scroll depth', `${Math.round(maximumScrollDepth)}%`)
    }
  }

  const handlePossibleShareIntent = (target: EventTarget | null) => {
    if (!(target instanceof Element)) return

    const control = target.closest('button, a, [role="button"]')
    if (!control || hoveredControls.has(control) || !isShareControl(control)) return

    hoveredControls.add(control)
    debugLog('share button detected', {
      text: normalizeText(control.textContent).slice(0, 80),
      ariaLabel: normalizeText(control.getAttribute('aria-label')),
    })
    const message: ShareHoveredMessage = {
      type: 'SHARE_HOVERED',
      payload: {
        ...createSessionSnapshot(),
        sharePlatform: detectSharePlatform(control),
      },
    }

    // This message stays inside the extension. Reading lastError in the
    // callback prevents a noisy console error if the extension is reloaded.
    safeSendMessage(message, (response) => {
      if (!response?.ok || !response.decision) return
      const decision = response.decision
      debugLog('risk score result', {
        riskScore: decision.riskScore,
        riskLevel: decision.riskLevel,
        shouldNudge: decision.shouldNudge,
      })
      if (!decision.shouldNudge) return

      showNudgeOverlay(
        control,
        decision,
        (action: NudgeOverlayAction) => {
          const interaction: BackgroundMessage = {
            type: action === 'accepted' ? 'NUDGE_ACCEPTED' : 'NUDGE_DISMISSED',
            payload: {
              decisionId: decision.decisionId,
              occurredAt: Date.now(),
              articleSessionId: message.payload.id,
            },
          }
          safeSendMessage(interaction)
        },
        (rating) => {
          safeSendMessage({
            type: 'RECORD_ANALYSIS_FEEDBACK',
            payload: {
              articleSessionId: message.payload.id,
              context: 'nudge',
              topic: decision.topic,
              frame: decision.dominantFrame,
              rating,
              occurredAt: Date.now(),
            },
          })
        },
      )
    })
  }

  updateActiveState()
  window.addEventListener('focus', updateActiveState)
  window.addEventListener('blur', updateActiveState)
  document.addEventListener('visibilitychange', updateActiveState)
  document.addEventListener('scroll', handleScroll, { passive: true })
  document.addEventListener('pointerover', (event) => handlePossibleShareIntent(event.target))
  document.addEventListener('focusin', (event) => handlePossibleShareIntent(event.target))
  window.addEventListener('pagehide', sendReadingUpdate)
  window.setInterval(sendReadingUpdate, 15000)
  window.setInterval(() => {
    debugLog('reading seconds', getActiveReadingSeconds())
  }, 5000)
}

function initialize(): void {
  if (document.documentElement.hasAttribute(CONTENT_SCRIPT_MARKER)) return
  document.documentElement.setAttribute(CONTENT_SCRIPT_MARKER, 'active')

  const articleText = extractArticleText()
  if (isProbablyArticle(articleText)) {
    initializeArticleTracking(articleText)
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (typeof message === 'object' && message !== null && 'type' in message) {
    if (message.type === 'GET_CURRENT_PAGE_ANALYSIS') {
      const snapshot = currentSessionSnapshot?.()
      if (!snapshot) {
        sendResponse({ ok: false, error: 'No article detected on this page.' })
        return
      }
      safeSendMessage(
        { type: 'ANALYZE_CURRENT_PAGE', payload: snapshot },
        (response) =>
          sendResponse(
            response ?? { ok: false, error: 'Current-page analysis is unavailable.' },
          ),
      )
      return true
    }
    if (message.type === 'SET_DEBUG_MODE' && 'payload' in message) {
      const payload = message.payload
      if (typeof payload === 'object' && payload !== null && 'enabled' in payload) {
        debugMode = payload.enabled === true
      }
    }
    if (message.type === 'GET_DEBUG_STATUS') {
      const snapshot = currentSessionSnapshot?.()
      sendResponse({
        isArticle: Boolean(snapshot),
        domain: snapshot?.domain ?? window.location.hostname,
        title: snapshot?.title ?? normalizeText(document.title),
        readingSeconds: snapshot?.activeReadingTimeSeconds ?? 0,
        scrollDepthPercent: snapshot?.maximumScrollDepthPercentage ?? 0,
        estimatedReadPercent: snapshot?.estimatedReadPercentage ?? 0,
      })
    }
    if (message.type === 'GET_MANIPULATION_LENS_STATUS') {
      const status = getManipulationLensStatus()
      sendResponse({ ...status, available: Boolean(currentSessionSnapshot) && status.available })
    }
    if (message.type === 'TOGGLE_MANIPULATION_LENS') {
      if (!currentSessionSnapshot) {
        sendResponse({ available: false, enabled: false, totalMatches: 0, matches: [] })
      } else {
        sendResponse(toggleManipulationLens())
      }
    }
  }
})

const debugModeRequest: BackgroundMessage = { type: 'GET_DEBUG_MODE', payload: {} }
initialize()
safeSendMessage(debugModeRequest, (response) => {
  debugMode = response?.debugMode === true
})
