# NUDGE

**Know How You're Being Manipulated**

NUDGE is a local-first Chrome extension that helps you reflect before sharing emotionally framed content. It observes reading behavior, analyzes article language with local rules, and may show a small, dismissible reminder near a share button.

NUDGE does not determine whether an article is true or false. It never blocks sharing, and it does not send article text or browsing activity to a server.

## 1. Install the project

Requirements:

- Node.js 20 or newer
- npm
- Google Chrome

Install dependencies:

```sh
npm install
```

## 2. Build the extension

Run:

```sh
npm run build
```

The production extension is generated in `dist/`.

Run these checks after making changes:

```sh
npm run lint
npm run build
```

## 3. Load NUDGE in Chrome

1. Open `chrome://extensions`.
2. Enable **Developer mode** in the upper-right corner.
3. Click **Load unpacked**.
4. Select this project's `dist/` folder.
5. Pin NUDGE from Chrome's Extensions menu if you want quick access to the popup.

After rebuilding the project:

1. Return to `chrome://extensions`.
2. Click the reload button on the NUDGE extension card.
3. Refresh any article tabs that were already open.

Content scripts are injected when a matching page loads. Reloading the extension alone does not update a content script already running in an existing tab.

## 4. Test article detection

Open an individual article on an `http` or `https` website. Use an actual article page, not a homepage, search page, category page, or article directory.

NUDGE considers several local signals:

- Article or main-content markup
- Article metadata
- Presence of a headline
- Amount of paragraph text

When a page is probably an article, NUDGE extracts the following in memory:

- URL and domain
- Page title and headline
- Article text
- Estimated word count

The full article text is used only for local classification. It is not saved to IndexedDB and is not sent to a server.

## 5. Understand reading tracking

For a detected article, the content script tracks:

1. When the article was opened.
2. How many seconds the tab is visible and focused.
3. The maximum scroll depth reached.
4. An estimated read percentage based on both reading time and scroll depth.

Reading progress is sent to the background service worker periodically and stored locally. If the tab is hidden or the window loses focus, active reading time stops increasing.

Open the popup after visiting an article to see today's summary:

- Articles viewed
- Average read depth
- Fast share intents
- Most common emotional frame
- Top sensitive topic

## 6. Understand share intent

NUDGE looks for possible share controls using:

- Text such as `share`, `post`, `send`, `tweet`, or `repost`
- An `aria-label` containing `share`
- Links associated with Facebook, X/Twitter, WhatsApp, or Messenger sharing
- Keyboard focus on a recognized share control

When you hover over a detected share control, NUDGE records **share intent**. This means you considered using a share control; it does not mean that a post was published.

The popup always shows whether the current tab was recognized as an article, making detection problems visible without enabling Debug mode.

A **fast share intent** is currently a share-control hover within 30 seconds of opening the article.

On hover, the content script sends the current article session to the extension's background service worker. This is internal Chrome extension messaging, not a network request.

## 7. Understand local classification

The background service worker analyzes the headline and article text with local keyword and phrase dictionaries.

Emotional framing categories include:

- Fear
- Outrage
- Urgency
- Authority
- Scarcity
- Us-versus-them framing
- Clickbait

Headline matches have more weight than body-text matches. Each category receives a score from 0 to 100, along with a dominant frame and confidence score.

NUDGE also classifies sensitive topics such as politics, health, finance, conflict, and identity. These classifications are behavioral context, not factual judgments about the article.

## 8. Understand the personal risk score

The personal risk score combines:

- 25% emotional manipulation score
- 25% low reading-depth score
- 20% fast-sharing score
- 15% topic-vulnerability score
- 10% repeated-pattern score
- 5% time-of-day risk score

The output includes:

- A score from 0 to 100
- A low, medium, or high risk level
- Whether to show a nudge
- A reflective message based on locally recorded behavior

The selected sensitivity setting changes the nudge threshold:

- **Low sensitivity:** 70
- **Medium sensitivity:** 55
- **High sensitivity:** 40

NUDGE never says an article is fake, never tells you that you are wrong, and never prevents sharing.

## 9. Use the nudge overlay

If the calculated score reaches the selected threshold, a small card appears near the hovered share control.

The card includes an expandable **Why am I seeing this?** explanation. It shows the largest weighted contributions from reading depth, decision speed, emotional framing, topic patterns, repeated patterns, and time of day.

The card provides two choices:

- **Finish article first:** closes the card, records acceptance, and scrolls slightly back into the article.
- **Share anyway:** closes the card and records dismissal. It does not block or automatically activate the website's share button.

The overlay uses Shadow DOM so its styles remain isolated from the website. It also closes when the page scrolls, the window resizes, or you press `Escape`.

If you choose **Finish article first**, later local reading updates measure whether reading time or depth increased. The dashboard reports aggregate continued-reading outcomes without claiming that a nudge caused a change.

## 10. Use the popup

Click the NUDGE toolbar icon to open the popup.

From the popup you can:

- Review today's activity
- Turn nudges on or off
- Enable development debug mode
- Open the full dashboard
- Turn on the Manipulation Lens for the current article

The **Manipulation Lens** highlights locally matched fear, outrage, urgency, authority, scarcity, divisive, and clickbait phrases directly in the article. It is user-initiated, reversible, capped at 200 highlights, and describes framing signals rather than making a truth judgment.

Turning nudges off suppresses the overlay. Local reading and share-intent analysis can still be recorded for your dashboard.

## 11. Use the dashboard

Click **Open Dashboard** in the popup.

The dashboard contains:

1. Overview
2. My Vulnerability Fingerprint
3. Topic Sensitivity
4. Emotional Triggers
5. Reading Depth
6. Sharing Speed
7. Nudge History
8. Privacy Settings

Dashboard insights become more useful after you have read several detected articles and hovered over share controls.

## 12. Manage privacy settings

The dashboard privacy section allows you to:

- Pause NUDGE
- Disable nudges for the most recently viewed domain
- Select sensitivity level
- Set data-retention days
- Export your local data as a readable text report
- Load sample data to preview dashboard insights
- Delete all local data

Exports are created on-device only after you click **Export readable report**.

Use **Load guided demo** if you want to preview the complete dashboard story before collecting your own activity. Demo records use fixed `demo:` identifiers and the `demo.local` domain, are visibly labeled, and can be refreshed without duplicating them.

Persisted article-session records contain a random session identifier, domain, topic, timestamps, reading measurements, and word count. Full URLs, page titles, headlines, and article text are not persisted. Schema version 3 removes URLs and titles from records created by earlier versions.


## 13. Use debug mode

Enable **Debug mode** from the popup while developing.

The popup displays current-tab status, including:

- Whether an article was detected
- Active reading seconds
- Scroll depth
- Estimated read percentage

The article page's DevTools console also logs:

- Article detection
- Reading seconds
- Scroll depth
- Share-control detection
- Risk-score results

Debug mode is off by default. To inspect the article console, open DevTools on the article tab, not on the popup.

## 14. How data moves through NUDGE

```text
Article page
  → content script detects and measures the article
  → typed Chrome runtime message
  → background service worker classifies and scores locally
  → Dexie stores sanitized events in IndexedDB
  → popup and dashboard read local summaries
  → optional Shadow DOM nudge appears on the article page
```

Settings are stored in `chrome.storage.local`. Event history and derived classifications are stored in IndexedDB through Dexie. Raw article text is not persisted.

## 15. Troubleshooting

### The popup still shows zero articles

- Confirm you opened an individual article rather than an article directory.
- Run `npm run build`.
- Reload NUDGE from `chrome://extensions`.
- Refresh the article tab.
- Enable Debug mode and look for `article detected` in the article's DevTools console.

### No share intent appears

- Confirm the page was detected as an article.
- Hover over a visible share control.
- Check Debug mode for `share button detected`.
- Some websites use custom controls that do not expose recognizable text, labels, or links.

### No nudge appears

- Confirm **Nudges** is on.
- Confirm the domain is not ignored.
- Detected share intent does not always require a nudge; the risk score must reach the selected threshold.
- Use Debug mode to inspect the risk score result.

### The dashboard has limited insights

The dashboard only uses locally recorded activity. Read several individual articles and interact with share controls to build a useful history.

## Project structure

```text
public/
  manifest.json
  icons/
src/
  background/   # MV3 service worker and message routing
  content/      # Article tracking and nudge overlay
  dashboard/    # React dashboard
  nlp/          # Local dictionaries and classifiers
  popup/        # React popup
  profile/      # Personal behavior profile and risk scoring
  shared/       # Shared TypeScript contracts
  storage/      # Dexie and settings repositories
```
