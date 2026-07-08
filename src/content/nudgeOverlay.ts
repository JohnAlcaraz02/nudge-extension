import overlayStyles from './nudgeOverlay.css?inline'
import type { FeedbackRating, NudgeDecision } from '../shared/types'

export type NudgeOverlayAction = 'accepted' | 'dismissed'

let activeOverlay: HTMLElement | null = null
let removeActiveListeners: (() => void) | null = null

function placeNearAnchor(host: HTMLElement, anchor: Element): void {
  const anchorRect = anchor.getBoundingClientRect()
  const cardRect = host.getBoundingClientRect()
  const gap = 10
  const edge = 12
  const left = Math.min(
    window.innerWidth - cardRect.width - edge,
    Math.max(edge, anchorRect.left),
  )
  const fitsAbove = anchorRect.top >= cardRect.height + gap + edge
  const top = fitsAbove
    ? anchorRect.top - cardRect.height - gap
    : Math.min(window.innerHeight - cardRect.height - edge, anchorRect.bottom + gap)

  host.style.left = `${Math.max(edge, left)}px`
  host.style.top = `${Math.max(edge, top)}px`
}

export function closeNudgeOverlay(): void {
  removeActiveListeners?.()
  removeActiveListeners = null
  activeOverlay?.remove()
  activeOverlay = null
}

/** Render a small, non-modal card without changing or covering the share control. */
export function showNudgeOverlay(
  anchor: Element,
  decision: NudgeDecision,
  onAction: (action: NudgeOverlayAction) => void,
  onFeedback: (rating: FeedbackRating) => void,
): void {
  closeNudgeOverlay()

  const host = document.createElement('div')
  const shadow = host.attachShadow({ mode: 'closed' })
  const style = document.createElement('style')
  const card = document.createElement('section')
  const title = document.createElement('h2')
  const body = document.createElement('p')
  const actions = document.createElement('div')
  const feedback = document.createElement('div')
  const feedbackLabel = document.createElement('span')
  const helpfulButton = document.createElement('button')
  const notRelevantButton = document.createElement('button')
  const explanation = document.createElement('details')
  const explanationSummary = document.createElement('summary')
  const reasonList = document.createElement('ul')
  const finishButton = document.createElement('button')
  const shareButton = document.createElement('button')

  style.textContent = overlayStyles
  card.className = 'nudge-card'
  card.setAttribute('role', 'dialog')
  card.setAttribute('aria-label', 'NUDGE reminder')
  title.className = 'nudge-title'
  title.textContent = 'NUDGE'
  body.className = 'nudge-message'
  body.textContent = decision.nudgeMessage
  explanation.className = 'nudge-explanation'
  explanationSummary.textContent = `Why am I seeing this? · ${decision.riskScore}/100`
  reasonList.className = 'nudge-reasons'
  for (const reason of decision.reasons.slice(0, 3)) {
    const item = document.createElement('li')
    const row = document.createElement('div')
    const label = document.createElement('strong')
    const score = document.createElement('span')
    const detail = document.createElement('small')
    label.textContent = reason.label
    score.textContent = `${reason.contribution > 0 ? '+' : ''}${reason.contribution}`
    detail.textContent = reason.detail
    row.append(label, score)
    item.append(row, detail)
    reasonList.append(item)
  }
  explanation.append(explanationSummary, reasonList)
  feedback.className = 'nudge-feedback'
  feedbackLabel.textContent = 'Was this reminder relevant?'
  helpfulButton.type = 'button'
  helpfulButton.textContent = 'Helpful'
  helpfulButton.addEventListener('click', () => {
    helpfulButton.setAttribute('aria-pressed', 'true')
    notRelevantButton.setAttribute('aria-pressed', 'false')
    onFeedback('helpful')
  })
  notRelevantButton.type = 'button'
  notRelevantButton.textContent = 'Not relevant'
  notRelevantButton.addEventListener('click', () => {
    helpfulButton.setAttribute('aria-pressed', 'false')
    notRelevantButton.setAttribute('aria-pressed', 'true')
    onFeedback('not-relevant')
  })
  feedback.append(feedbackLabel, helpfulButton, notRelevantButton)
  actions.className = 'nudge-actions'

  finishButton.type = 'button'
  finishButton.className = 'nudge-button nudge-button-primary'
  finishButton.textContent = 'Finish article first'
  finishButton.addEventListener('click', () => {
    closeNudgeOverlay()
    onAction('accepted')
    window.scrollBy({ top: -Math.min(240, window.innerHeight * 0.25), behavior: 'smooth' })
  })

  shareButton.type = 'button'
  shareButton.className = 'nudge-button'
  shareButton.textContent = 'Share anyway'
  shareButton.addEventListener('click', () => {
    closeNudgeOverlay()
    onAction('dismissed')
  })

  actions.append(finishButton, shareButton)
  card.append(title, body, explanation, feedback, actions)
  shadow.append(style, card)
  document.documentElement.append(host)
  activeOverlay = host

  const closeOnScrollOrResize = () => closeNudgeOverlay()
  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key === 'Escape') closeNudgeOverlay()
  }
  window.addEventListener('scroll', closeOnScrollOrResize, { passive: true, once: true })
  window.addEventListener('resize', closeOnScrollOrResize, { once: true })
  document.addEventListener('keydown', closeOnEscape)
  removeActiveListeners = () => {
    window.removeEventListener('scroll', closeOnScrollOrResize)
    window.removeEventListener('resize', closeOnScrollOrResize)
    document.removeEventListener('keydown', closeOnEscape)
  }

  requestAnimationFrame(() => {
    if (host.isConnected && anchor.isConnected) placeNearAnchor(host, anchor)
    else closeNudgeOverlay()
  })
}
