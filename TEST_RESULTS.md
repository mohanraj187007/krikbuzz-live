# Krikbuzz Live — Test Results

Accurate separation between **verified passing checks**, **earlier runs**, and **pending/blocked checks**.

## Verified Passing (Latest Local Run)

- **Backend suite (`npm test` with `--test-concurrency=1`):**
  - **38/38 passed** (0 failed, 0 cancelled, 0 skipped) in `18.38s` across 8 suites:
    - `auth.test.js` — 10/10 (signup/login, duplicate email, invalid inputs, role enforcement, Google mocked verification/collisions/503, persistence across restart)
    - `chat-ratelimit.test.js` — 1/1 (UTC clock fix, 5 allowed / 6th blocked with `retryAfterMs`, per-user isolation, expiry recovery)
    - `matches.test.js` — 5/5 (match list, admin-only simulate, `since` validation & ordered replay, WS replay-before-live handoff, monotonic `seq` across restart)
    - `moderation-scheduler.test.js` — 6/6 (RPM & RPD interactive reservation, provider `429` `Retry-After` cooldown, `503` distinct outage handling, daily quota pause without 30s countdown, nested `err.details` detection beyond 260-char truncation)
    - `phase3.test.js` — 9/9 (predictions scoring, concurrent duplicates, stale `cycleId`, first-delivery wide/no-ball locks, live Over 2→3 transition, exactly-once settlement & leaderboard without emails, chat 422/429/503, delayed-mock non-blocking commentary outbox, grounded Ask fallback & prompt-injection refusal, non-ball WS events leaving `seq` untouched)
    - `prod-serving.test.js` — 2/2 (missing-build startup error, real `frontend/dist` HTML + JS/CSS MIME types with `Origin` header, `404` missing assets, `403` untrusted CORS, `401` protected API, GIS `style-src` CSP)
    - `scoring.test.js` — 5/5 (overs notation, RR/RRR/SR/Econ, strike/bowler rotation, wides/no-balls/free hit, wickets & run-out rules, innings/chase/tie transitions)

## Earlier Verified Local Runs (Not Re-Run After Latest Edits)

- **Frontend production build (`npm run build:prod`):** Passed previously (`vite build` succeeded; real `frontend/dist` verified by `prod-serving.test.js`).
- **50-client localhost WebSocket load & reconnect test (`npm run test:load`):**
  - 50 clients (10 disconnected & reconnected mid-test), 10 deliveries, 300 live latency samples
  - Commit-to-receive latency (localhost loopback): `min=5 ms`, `p50=9 ms`, `p95=14 ms`, `max=15 ms`
  - Missing events: `0`, Duplicate events: `0`
  - **Disclaimer:** Localhost loopback results do **not** prove deployed network performance.
- **Frontend pure helper tests (`predictionTarget.test.js`):** 4/4 passed previously.

## Pending / Blocked Verification

- **International Match Centre UI upgrade (latest edits):**
  - `frontend/src/styles/tokens.css`, `frontend/src/styles/app.css`, `frontend/src/App.jsx`, `frontend/src/components/MatchCentre.jsx`, `frontend/src/components/DashboardPage.jsx`, `frontend/src/components/TeamBadge.jsx`, `frontend/src/components/Icons.jsx`, `frontend/src/components/AskMatchCard.jsx`, plus new components (`internationalTeams.js`, `PlayerSpotlight.jsx`, `MatchAnalytics.jsx`, `InternationalTeams.jsx`, `InningsSummaryCard.jsx`).
  - **Build & browser verification:** Pending local run (`npm run build:prod` and desktop/360px mobile checks). Shell execution in this agent environment is blocked (`Access is denied.`), so no build or screenshots were captured after these edits.
- **Real Gemini live smoke test (`npm --prefix backend run test:gemini-smoke`):** **Blocked** by provider HTTP `429` daily quota exhaustion on the current AI Studio key (`15 RPM / 500 RPD`). Code updated to detect nested `PerDay` details and pause without retry storms, awaiting quota reset for one real re-run.
- **Windows `UV_HANDLE_CLOSING` shutdown fix in `gemini-smoke.js`:** Code updated (`process.exitCode = 1` instead of `process.exit(1)`); **unverified** until next real smoke test run.
- **Frontend `retryCountdown.test.js`:** Written; **pending** local run.
- **Cloud deployment verification (HTTPS, WSS, Google prod origin, 50-client deployed latency, always-on demo with laptop off):** **Pending** hosting selection and deployment.

## Bonus Feature Audit

| Bonus Feature | Status | Notes |
| --- | --- | --- |
| Offline PWA (`manifest.webmanifest` + Service Worker) | **FAIL / Not Implemented** | No web app manifest or service worker exists yet. |
| Voice Ask & Text-to-Speech | **PARTIAL** | Implemented in `AskMatchCard.jsx` (`SpeechRecognition` / `webkitSpeechRecognition` + `speechSynthesis`) with graceful unsupported-browser handling; pending real browser check. |
| Wicket Push Notifications | **PARTIAL** | Implemented via browser `Notification` API toggle in navbar with deduplicated tags (`krikbuzz-wicket-${seq}`); pending real browser check (Web Push / VAPID server push not implemented). |
| Innings Summary | **PARTIAL** | Implemented as deterministic `InningsSummaryCard.jsx` derived from real `matchState` (zero extra Gemini quota usage); not a live LLM-generated summary. |
| Redis WebSocket Scaling | **FAIL / Not Implemented** | Single-process native `ws` hub only. Multi-instance pub/sub scaling is documented as future work. |
