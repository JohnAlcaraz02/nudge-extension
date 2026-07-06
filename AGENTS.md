# AGENTS.md

## Project

**NUDGE — Know How You're Being Manipulated** is a local-first Chrome browser extension. It helps users notice potentially manipulative content and reflect on their reading and sharing behavior without preventing any action.

This is a browser extension, not a conventional website. Design and implementation decisions must account for Chrome Extension Manifest V3 contexts, permissions, lifecycle, and content-security restrictions.

## Non-negotiable rules

1. Run all analysis and storage locally in the user's browser.
2. Do not create or depend on a backend, remote API, telemetry service, or cloud database.
3. Never transmit article text, page content, URLs, browsing behavior, derived behavioral signals, or user profile data to a server.
4. Use TypeScript for application and extension code.
5. Use Chrome Extension Manifest V3.
6. Use React for the popup and dashboard interfaces.
7. Store local behavioral events in IndexedDB through Dexie.
8. Use `chrome.storage.local` only for lightweight settings and preferences, not event history or article content.
9. Track only the signals needed to assess reading behavior, emotional framing, share speed, and topic sensitivity.
10. Nudges must be dismissible and non-blocking. Never prevent navigation, reading, clicking, copying, or sharing.

Do not add analytics, tracking pixels, remote fonts, remote scripts, or dependencies that send usage data. Avoid requesting Chrome permissions beyond those required by the implemented feature.

## MVP architecture

- **Content script:** Observe supported article pages and relevant user interactions. Extract the minimum text needed for in-browser classification. Render or mount the nudge overlay without breaking the host page.
- **Background service worker:** Coordinate extension events, tab/content-script messaging, settings, and extension lifecycle tasks. Treat it as ephemeral; do not rely on in-memory state surviving suspension.
- **Local storage:** Define a typed Dexie database for behavioral events and derived results. Keep settings in `chrome.storage.local`. Include schema versions and explicit migrations when schemas change.
- **Rule-based NLP classifier:** Analyze content locally using deterministic, explainable rules. Detect emotional framing and topic sensitivity without network calls or downloaded models.
- **Risk scorer:** Combine classifier output and behavioral signals into a typed, explainable score. Keep thresholds and weights centralized, testable, and easy to tune.
- **Popup:** Show a concise current-page status and provide links or controls for settings and the dashboard.
- **Dashboard:** Show locally computed trends and history. Clearly explain that data remains on the device and provide a way to clear it.
- **Nudge overlay:** Display a brief, accessible, dismissible reminder when a threshold is reached. It must not cover essential controls or trap focus.

Keep collection, classification, scoring, persistence, and presentation separate. Share data through typed messages rather than importing UI or storage concerns into content analysis.

## Suggested folder structure

```text
src/
  background/       # Manifest V3 service worker and event coordination
  content/          # Page observation, signal collection, and overlay mount
  popup/            # React popup entry point and components
  dashboard/        # React dashboard entry point and components
  components/       # Shared React UI components
  nlp/              # Local rule-based classifier and dictionaries
  scoring/          # Risk scoring rules, thresholds, and explanations
  storage/           # Dexie database, repositories, schemas, migrations
  messaging/         # Typed Chrome runtime message contracts
  settings/          # chrome.storage.local settings access
  shared/            # Shared types, constants, and pure utilities
  styles/            # Shared extension styles
public/
  manifest.json      # Manifest V3 declaration
  icons/             # Packaged extension icons
tests/               # Unit and integration tests mirroring src domains
```

The exact layout may evolve, but boundaries between extension contexts and core domains should remain explicit.

## Data and privacy requirements

- Minimize collected data. Prefer derived numeric or categorical signals over retaining raw page text.
- Do not persist full article text. Process it in memory and discard it after local classification.
- Store only data needed for user-facing history and scoring, with timestamps and clear retention behavior.
- Do not treat URLs or page titles as harmless metadata; they can reveal sensitive browsing activity. Store them only when the feature explicitly requires it and document the reason.
- Provide local deletion controls for event history and settings.
- Keep logs free of article text, URLs, profiles, and behavioral history. Remove debug logging before release.
- Any export must be initiated explicitly by the user and generated entirely on-device.

## Extension implementation guidance

- Define the manifest with `manifest_version: 3` and use the narrowest possible `permissions`, `host_permissions`, and content-script matches.
- Bundle all executable code with the extension. Manifest V3 forbids remotely hosted code and unsafe dynamic execution.
- Use typed `chrome.runtime` messages between the content script, service worker, popup, and dashboard. Validate incoming message shapes at context boundaries.
- Expect tabs to disappear and messages to fail; handle Chrome runtime errors without losing unrelated local data.
- Use alarms or persisted state for work that must survive service-worker suspension.
- Isolate injected styles to avoid collisions with host pages. Prefer a Shadow DOM root for the nudge overlay when practical.
- Clean up observers, timers, and listeners when content-script work is no longer needed.
- Make UI accessible: keyboard-operable dismissal, visible focus, semantic controls, readable contrast, and reduced-motion support.
- Do not use blocking dialogs, forced delays, click interception, navigation cancellation, or overlays that require interaction before continuing.

## Analysis and scoring guidance

- Keep classifier and scorer functions pure where possible.
- Return evidence labels or reason codes with results so every nudge can explain why it appeared.
- Avoid presenting the score as proof that an article is false or malicious. It indicates risk patterns, not factual truth.
- Use conservative defaults to reduce noisy or repetitive nudges.
- Record dismissals and cooldown state locally so the extension does not nag the user.
- Test boundary conditions for score thresholds, missing content, short pages, rapid shares, sensitive topics, and classifier false positives.

## Development workflow

Use the existing project scripts:

```sh
npm run lint
npm run build
```

Before completing a change:

- Run lint and a production build.
- Add or update tests for classifier, scorer, storage, and message-contract changes when a test setup exists.
- Confirm generated extension assets contain no remote runtime dependency.
- Load the built extension as an unpacked extension and manually verify affected Chrome contexts when behavior cannot be covered by automated tests.
- Check that the nudge remains dismissible and that core page interactions still work.

## Change discipline

- Preserve the local-only privacy model even if a hosted service would be easier.
- Do not add a backend scaffold, authentication, accounts, synchronization, or telemetry unless the project requirements are explicitly changed.
- Keep dependencies minimal and inspect new dependencies for network behavior and Manifest V3 compatibility.
- Update this file, the manifest, and user-facing privacy documentation when data collection or permissions change.
