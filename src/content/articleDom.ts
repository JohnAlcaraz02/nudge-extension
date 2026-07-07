const CONTENT_ROOT_SELECTORS = [
  '[itemprop="articleBody"]',
  '.entry-content',
  '.post-content',
  '.article-content',
  '.elementor-widget-theme-post-content',
  'article:not([role="listitem"])',
  'article',
  'main',
] as const

const EXCLUDED_ANCESTORS =
  'nav, aside, footer, form, [role="navigation"], [aria-hidden="true"]'
const MINIMUM_SUBSTANTIVE_WORDS = 40

export function normalizedText(value: string | null | undefined): string {
  return value?.replace(/\s+/g, ' ').trim() ?? ''
}

export function paragraphText(root: HTMLElement): string {
  const paragraphs = Array.from(root.querySelectorAll('p'))
    .filter((paragraph) => !paragraph.closest(EXCLUDED_ANCESTORS))
    .map((paragraph) => normalizedText(paragraph.textContent))
    .filter(Boolean)

  return normalizedText(
    paragraphs.length > 0 ? paragraphs.join(' ') : root.textContent,
  )
}

function wordCount(root: HTMLElement): number {
  const text = paragraphText(root)
  return text ? text.split(/\s+/).length : 0
}

/**
 * Publisher templates often reserve <article> for related-story cards while
 * rendering the primary story in a CMS-specific content container. Prefer
 * explicit article-body selectors and require substantive paragraph content.
 */
export function findArticleContentRoot(): HTMLElement | null {
  let bestFallback: { root: HTMLElement; words: number } | null = null

  for (const selector of CONTENT_ROOT_SELECTORS) {
    const candidates = Array.from(
      document.querySelectorAll<HTMLElement>(selector),
    )
      .filter((candidate) => !candidate.closest('nav, aside, footer'))
      .map((root) => ({ root, words: wordCount(root) }))
      .sort((left, right) => right.words - left.words)
    const best = candidates[0]
    if (!best) continue
    if (!bestFallback || best.words > bestFallback.words) bestFallback = best
    if (best.words >= MINIMUM_SUBSTANTIVE_WORDS) return best.root
  }

  return bestFallback?.root ?? document.body
}
