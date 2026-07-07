import {
  EMOTION_DICTIONARIES,
  type EmotionCategory,
} from '../nlp/dictionaries'
import type { ManipulationLensStatus } from '../shared/types'
import { findArticleContentRoot } from './articleDom'

const MARK_ATTRIBUTE = 'data-nudge-lens-category'
const MAX_HIGHLIGHTS = 200
const COLORS: Record<EmotionCategory, string> = {
  fear: '#ffd9d5',
  outrage: '#ffe0bf',
  urgency: '#fff0a8',
  authority: '#dce9ff',
  scarcity: '#e9ddff',
  'us-vs-them': '#f5d5ed',
  clickbait: '#d8f0dd',
}

const phrases = (Object.entries(EMOTION_DICTIONARIES) as Array<
  [EmotionCategory, readonly string[]]
>)
  .flatMap(([category, entries]) =>
    entries.map((phrase) => ({ category, phrase })),
  )
  .sort((left, right) => right.phrase.length - left.phrase.length)

let enabled = false
let currentMatches: ManipulationLensStatus['matches'] = []
let legendHost: HTMLElement | null = null

function articleRoot(): HTMLElement | null {
  return findArticleContentRoot()
}

function categoryForPhrase(value: string): EmotionCategory | null {
  const normalized = value.toLowerCase().replace(/[’‘]/g, "'")
  return phrases.find(({ phrase }) => phrase === normalized)?.category ?? null
}

function escaped(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const phrasePattern = new RegExp(
  `(${phrases.map(({ phrase }) => escaped(phrase)).join('|')})`,
  'gi',
)

function shouldSkipNode(node: Text): boolean {
  const parent = node.parentElement
  return (
    !parent ||
    !node.data.trim() ||
    Boolean(
      parent.closest(
        `script, style, noscript, textarea, input, select, option, button, nav, aside, footer, [contenteditable="true"], [aria-hidden="true"], [${MARK_ATTRIBUTE}]`,
      ),
    )
  )
}

function createMark(text: string, category: EmotionCategory): HTMLElement {
  const mark = document.createElement('mark')
  mark.setAttribute(MARK_ATTRIBUTE, category)
  mark.setAttribute('title', `NUDGE: ${category.replace('us-vs-them', 'us-versus-them')} framing signal`)
  mark.style.setProperty('background', COLORS[category], 'important')
  mark.style.setProperty('color', 'inherit', 'important')
  mark.style.setProperty('border-radius', '0.18em', 'important')
  mark.style.setProperty('box-shadow', `0 0 0 1px ${COLORS[category]}`, 'important')
  mark.style.setProperty('padding', '0 0.08em', 'important')
  mark.textContent = text
  return mark
}

function showLegend(matches: ManipulationLensStatus['matches']): void {
  legendHost?.remove()
  const host = document.createElement('div')
  host.setAttribute('data-nudge-lens-legend', '')
  host.style.cssText = 'all:initial;position:fixed;right:16px;bottom:16px;z-index:2147483646;'
  const shadow = host.attachShadow({ mode: 'closed' })
  const wrapper = document.createElement('section')
  wrapper.setAttribute('aria-label', 'NUDGE Manipulation Lens')
  wrapper.style.cssText = 'box-sizing:border-box;width:250px;padding:14px;border:1px solid #d9dedb;border-radius:12px;color:#20252c;background:#fff;box-shadow:0 10px 30px rgb(20 30 25 / 16%);font:12px/1.4 system-ui,sans-serif;'
  const heading = document.createElement('div')
  heading.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:9px;'
  const title = document.createElement('strong')
  title.textContent = 'Manipulation Lens'
  const close = document.createElement('button')
  close.type = 'button'
  close.textContent = 'Turn off'
  close.style.cssText = 'padding:4px 7px;border:1px solid #d5d9d6;border-radius:6px;color:#30373d;background:#fff;font:600 11px system-ui;cursor:pointer;'
  close.addEventListener('click', disableManipulationLens)
  heading.append(title, close)
  const note = document.createElement('p')
  note.textContent = 'Framing signals, not a truth verdict.'
  note.style.cssText = 'margin:0 0 9px;color:#68717a;'
  const list = document.createElement('div')
  list.style.cssText = 'display:grid;gap:5px;'
  for (const match of matches) {
    const row = document.createElement('div')
    row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;'
    const label = document.createElement('span')
    const category = match.category as EmotionCategory
    label.style.cssText = `padding:2px 6px;border-radius:999px;background:${COLORS[category]};text-transform:capitalize;`
    label.textContent = match.category.replace('us-vs-them', 'us vs. them')
    const count = document.createElement('strong')
    count.textContent = String(match.count)
    row.append(label, count)
    list.append(row)
  }
  wrapper.append(heading, note, list)
  shadow.append(wrapper)
  document.documentElement.append(host)
  legendHost = host
}

export function disableManipulationLens(): ManipulationLensStatus {
  const marks = Array.from(document.querySelectorAll<HTMLElement>(`[${MARK_ATTRIBUTE}]`))
  const parents = new Set<Node>()
  for (const mark of marks) {
    const parent = mark.parentNode
    if (parent) parents.add(parent)
    mark.replaceWith(document.createTextNode(mark.textContent ?? ''))
  }
  for (const parent of parents) parent.normalize()
  legendHost?.remove()
  legendHost = null
  enabled = false
  currentMatches = []
  return getManipulationLensStatus()
}

export function enableManipulationLens(): ManipulationLensStatus {
  if (enabled) return getManipulationLensStatus()
  const root = articleRoot()
  if (!root) return getManipulationLensStatus()

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const textNodes: Text[] = []
  while (walker.nextNode()) {
    const node = walker.currentNode as Text
    if (!shouldSkipNode(node) && phrasePattern.test(node.data)) textNodes.push(node)
    phrasePattern.lastIndex = 0
  }

  const counts = new Map<EmotionCategory, number>()
  let highlightCount = 0
  for (const node of textNodes) {
    if (highlightCount >= MAX_HIGHLIGHTS) break
    const fragment = document.createDocumentFragment()
    let cursor = 0
    phrasePattern.lastIndex = 0
    for (const match of node.data.matchAll(phrasePattern)) {
      if (highlightCount >= MAX_HIGHLIGHTS || match.index === undefined) break
      const category = categoryForPhrase(match[0])
      if (!category) continue
      fragment.append(document.createTextNode(node.data.slice(cursor, match.index)))
      fragment.append(createMark(match[0], category))
      cursor = match.index + match[0].length
      counts.set(category, (counts.get(category) ?? 0) + 1)
      highlightCount += 1
    }
    if (cursor > 0) {
      fragment.append(document.createTextNode(node.data.slice(cursor)))
      node.replaceWith(fragment)
    }
  }

  enabled = highlightCount > 0
  currentMatches = Array.from(counts, ([category, count]) => ({ category, count })).sort(
    (left, right) => right.count - left.count,
  )
  if (enabled) showLegend(currentMatches)
  return getManipulationLensStatus()
}

export function toggleManipulationLens(): ManipulationLensStatus {
  return enabled ? disableManipulationLens() : enableManipulationLens()
}

export function getManipulationLensStatus(): ManipulationLensStatus {
  return {
    available: articleRoot() !== null,
    enabled,
    totalMatches: currentMatches.reduce((total, match) => total + match.count, 0),
    matches: currentMatches,
  }
}
