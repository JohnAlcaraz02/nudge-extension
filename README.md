# NUDGE

**Know How You're Being Manipulated**

NUDGE is a local-first Chrome extension that helps you reflect before sharing emotionally framed content. It observes reading behavior, analyzes article language with local rules, and may show a small, dismissible reminder near a share button.

NUDGE does not determine whether an article is true or false. It never blocks sharing, and it does not send article text or browsing activity to a server.

## Complete feature overview

### Local article understanding

- Detects individual articles using Open Graph metadata, `NewsArticle`/`Article` structured data, headlines, semantic markup, and substantive paragraph length.
- Recognizes common publisher and CMS article-body containers, including `article`, `main`, `articleBody`, entry-content, post-content, article-content, and Elementor post-content layouts.
- Avoids mistaking navigation, sidebars, footers, forms, and related-story cards for the primary article body.
- Does not classify generic social feeds or application shells from headline and page-length signals alone.
- Does not inject the content script on Facebook, Messenger, Instagram, WhatsApp Web, X/Twitter, or TikTok.
- Extracts only the text required for classification and processes it inside the extension.
- Uses deterministic, packaged phrase dictionaries with no downloaded model or remote inference service.

### Reading-behavior signals

- Records when a detected article session begins.
- Counts active reading time only while the tab is visible and the window is focused.
- Tracks maximum scroll depth.
- Estimates read percentage conservatively from both active time and scroll progress.
- Sends periodic local updates that survive Manifest V3 service-worker suspension.
- Stops treating backgrounded or unfocused time as active reading.

### Share-intent detection

- Recognizes share controls from visible text, accessible labels, and known share-link patterns.
- Supports generic controls and Facebook, X/Twitter, WhatsApp, and Messenger share links.
- Detects pointer hover and keyboard focus without intercepting or cancelling the control.
- Distinguishes share intent from a confirmed published post.
- Identifies fast share intent when a recognized control is reached within 30 seconds.

### Local emotional-framing classifier

- Scores fear, outrage, urgency, authority, scarcity, us-versus-them, and clickbait framing.
- Weights headline matches more heavily than body matches.
- Returns a dominant frame, category scores, matched signals, and a confidence score.
- Exposes the exact packaged phrases that contributed to the analysis.
- Treats framing as a writing pattern, never as proof that content is false or malicious.

### Local topic classifier

- Classifies politics, health, finance, conflict, identity, or general content.
- Returns a topic-sensitivity score, match count, and confidence score.
- Uses the result only as behavioral context for reflection and personalization.

### Explainable personal risk scoring

- Combines emotional framing, unread depth, decision speed, topic vulnerability, repeated behavior, and time-of-day patterns.
- Produces a 0–100 score with low, medium, or high risk levels.
- Returns structured, weighted score contributions instead of a black-box result.
- Generates reflective messages from the user's own locally stored patterns.
- Supports low, medium, and high nudge-sensitivity thresholds.

### Privacy-preserving feedback calibration

- Adds **Helpful** and **Not relevant** controls to the Current Article Lab and share-time nudge.
- Stores only the random session ID, topic, framing category, context, rating, and timestamp.
- Updates an existing rating for the same session and context instead of inflating feedback counts.
- Applies feedback only to later analyses with a matching non-general topic or non-neutral frame.
- Gives **Not relevant** feedback more conservative influence than **Helpful** feedback.
- Bounds score adjustment between −15 and +10 points to prevent runaway personalization.
- Displays calibration as a signed score contribution with the number of relevant ratings.
- Supports a dedicated calibration reset without deleting reading or nudge history.
- Includes feedback in retention enforcement, local export, and full-data deletion.

### Current Article Lab

- Creates an on-demand content nutrition label when the popup opens on a detected article.
- Shows the current “if shared now” behavioral risk score without presenting it as a credibility score.
- Displays current read percentage, dominant frame, and topic.
- Shows the three largest weighted score contributors with human-readable explanations.
- Displays a framing-intensity mix and exact matched phrase chips.
- Provides a manual refresh to recompute the label from the latest reading state.
- Does not create a share-intent event or persist article text when analysis is requested.

### “What if?” decision simulator

- Recomputes the production risk scorer using transparent counterfactual inputs.
- Previews the score after reading further.
- Previews the score after pausing for 30 seconds.
- Previews the combined effect of reading further and pausing.
- Shows the projected score and reduction for each scenario.
- Changes only user-controlled behavioral inputs; it does not rewrite or judge the article.

### Manipulation Lens

- Highlights matched framing phrases directly inside the current article.
- Uses category-specific colors and an on-page count legend.
- Is activated explicitly from the popup and can be turned off immediately.
- Restores the original text nodes when disabled.
- Caps highlighting at 200 matches to avoid excessive page mutation.
- Uses isolated extension UI for the legend and avoids modifying interactive page controls.

### Non-blocking nudge overlay

- Appears beside a recognized share control only when the configured threshold is reached.
- Shows a personalized reflective message rather than a warning that the article is fake.
- Includes an expandable **Why am I seeing this?** breakdown with the top weighted reasons.
- Offers **Finish article first** and **Share anyway** actions.
- Never cancels clicks, navigation, copying, reading, or sharing.
- Is dismissible with its buttons or the `Escape` key and closes safely on scroll or resize.
- Uses Shadow DOM to isolate styles from the host page.

### Nudge-effect measurement

- Records accepted and dismissed reminders locally.
- Captures reading time and depth when **Finish article first** is selected.
- Measures later increases in reading time and depth without relying on service-worker memory.
- Counts a continued-reading outcome after at least 15 additional seconds or 5% additional depth.
- Reports accepted nudges, continued-reading outcomes, extra reading time, and average depth gained.
- Describes these as observed outcomes rather than claiming that NUDGE caused them.

### Popup

- Shows today's articles viewed, average read depth, and fast share intents.
- Shows the most common emotional frame and top sensitive topic for the day.
- Reports whether the current tab was recognized as an article.
- Hosts the Current Article Lab, “What if?” simulator, and Manipulation Lens control.
- Provides nudge and debug-mode switches.
- Opens the full local dashboard.

### Dashboard and personal insights

- Provides overview metrics for articles, share intents, reading depth, and sharing speed.
- Reports aggregate nudge-effect outcomes.
- Reports Helpful and Not relevant calibration totals.
- Builds a personal vulnerability fingerprint from local behavioral patterns.
- Compares topic-specific article counts, share counts, and average sharing speed.
- Shows emotional-trigger frequency and average intensity by category.
- Summarizes reading-depth and time-of-day sharing patterns.
- Lists recent nudge messages, responses, and measured follow-up depth.
- Visibly labels guided-demo records.

### Guided demo

- Loads a deterministic local sample dataset for immediate judging and product demonstrations.
- Demonstrates topic vulnerability, emotional framing, rapid sharing, nudge history, and continued-reading outcomes.
- Uses fixed `demo:` identifiers and the `demo.local` domain.
- Refreshes existing demo records instead of creating duplicates.
- Preserves real local activity while clearly indicating that demo records are included.

### Privacy and user controls

- Runs classification, scoring, personalization, export, and reporting entirely on-device.
- Stores event history and derived results in IndexedDB through Dexie.
- Stores only lightweight settings in `chrome.storage.local`.
- Does not persist article text, headlines, page titles, or full URLs.
- Uses random article-session identifiers and retains only domain, topic, timing, depth, and derived measurements needed by the product.
- Supports configurable retention from 1 to 365 days and automatically removes expired records.
- Allows nudges to be disabled globally or for the most recently viewed domain.
- Exports a human-readable local report only after an explicit user action.
- Deletes event history and settings locally on request.
- Includes IndexedDB schema versions, a migration that removes legacy URL and title fields, and a versioned feedback-event store.
- Contains no backend, accounts, authentication, synchronization, telemetry, remote fonts, or remote executable code.

### Accessibility and host-page safety

- Keeps nudges dismissible, keyboard operable, and non-modal.
- Provides visible focus indicators and semantic controls.
- Respects reduced-motion preferences.
- Avoids focus trapping, blocking dialogs, forced delays, and click interception.
- Isolates injected UI styling to reduce collisions with publisher pages.

### Extension engineering and diagnostics

- Uses Chrome Extension Manifest V3 with a suspendable background service worker.
- Uses typed runtime-message contracts between the content script, service worker, popup, and dashboard.
- Handles stale content scripts and failed Chrome message channels without breaking the page.
- Includes optional debug status for detection, reading time, scroll depth, and read estimate.
- Logs article, scroll, share-control, and score diagnostics only when debug mode is enabled.
- Builds the manifest content script separately as a self-contained classic IIFE.
- Fails the production build if ES-module syntax is accidentally emitted into the manifest content script.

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
- Common CMS article-body containers
- `Article` or `NewsArticle` JSON-LD

NUDGE intentionally requires strong publication evidence. A generic page with an `<h1>` and a large amount of interface or feed text is not enough to qualify as an article.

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

The weighted formula produces the base score. Relevant local feedback may then apply a transparent adjustment from −15 to +10 points. A **Helpful** rating contributes gradual positive calibration, while **Not relevant** contributes stronger negative calibration to reduce repeated false positives.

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

### Current Article Lab

When the popup is opened on a detected article, NUDGE creates a temporary, on-device content nutrition label. It shows current reading progress, framing mix, sensitive-topic classification, matched dictionary phrases, and the largest weighted contributors to the sharing-pattern risk score.

The **What if?** section recomputes the same scorer with isolated counterfactual inputs such as reading further, pausing for 30 seconds, or doing both. These previews explain which user-controlled behaviors can change the score. They do not predict whether an article is true, credible, or safe.

Current-page analysis is requested explicitly by opening the popup. Article text is passed only through internal extension messaging, processed in memory, and not added to IndexedDB by the analysis request.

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

The overview also reports:

- Accepted nudges
- Continued-reading outcomes
- Additional reading time after accepted nudges
- Average reading-depth gain

Nudge history labels demo entries and shows measured depth gained after accepted reminders when follow-up data exists.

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
- Reset feedback calibration without deleting other history

Exports are created on-device only after you click **Export readable report**.

Use **Load guided demo** if you want to preview the complete dashboard story before collecting your own activity. Demo records use fixed `demo:` identifiers and the `demo.local` domain, are visibly labeled, and can be refreshed without duplicating them.

Persisted article-session records contain a random session identifier, domain, topic, timestamps, reading measurements, and word count. Feedback records contain the random session identifier, topic, frame, context, rating, and timestamp. Full URLs, page titles, headlines, and article text are not persisted. Schema version 3 removes URLs and titles from records created by earlier versions; schema version 4 adds the local feedback store.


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

### The Current Article Lab does not appear

- Confirm the popup says **Article detected**.
- Refresh the article after reloading or rebuilding the extension.
- The lab appears only on detected individual article pages.
- Click **Refresh** inside the lab to recompute it from the latest reading state.

### Reveal framing finds no matches

- The Lens only highlights phrases contained in the packaged local dictionaries.
- A detected article can legitimately contain no matching framing phrases.
- Try an article containing terms such as `urgent`, `warning`, `crisis`, `experts say`, or `shocking` when demonstrating the feature.

### The dashboard has limited insights

The dashboard only uses locally recorded activity. Read several individual articles and interact with share controls to build a useful history.

## Project structure

```text
public/
  manifest.json
  icons/
scripts/
  verify-build.mjs # Rejects module syntax in the built content script
src/
  background/   # MV3 service worker and message routing
  content/      # Article extraction, tracking, Lens, and nudge overlay
  dashboard/    # React dashboard
  nlp/          # Local dictionaries and classifiers
  popup/        # React popup
  profile/      # Personal behavior profile and risk scoring
  shared/       # Shared TypeScript contracts
  storage/      # Dexie and settings repositories
vite.content.config.ts # Separate classic-script content build
```
