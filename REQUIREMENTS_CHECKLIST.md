# Krikbuzz Live — Requirements Audit Checklist

This checklist maps every Phase 1–4 requirement to its implementation files, verification evidence, and honest current status.

> **Legend:** `verified` = confirmed by passing local test or manual run prior to Phase 4 edits (re-run required after Phase 4 changes); `partially verified` = code complete and unit/integration tested locally, pending deployed/production check; `pending` = awaiting Phase 4 re-run or live deployment.

## Phase 1: Auth, Roles, Database & UI Foundation

| Requirement | Implementation Files | Evidence | Status |
| --- | --- | --- | --- |
| Responsive light/dark theme (`#F3EFE9`/`#FFFFFF` & `#0E0D0D`/`#171514`) | `frontend/src/styles/tokens.css`, `frontend/src/styles/app.css`, `frontend/src/hooks/useTheme.js` | Built & visually inspected on desktop; 360px/390px Phase 4 re-check pending | partially verified |
| `GET /api/health` → `{"status":"ok"}` | `backend/src/app.js` | `auth.test.js` (previous pass) | verified |
| `POST /api/auth/signup` → `{token,user}` (always `fan`) | `backend/src/routes/auth.js` | `auth.test.js` (previous pass) | verified |
| `POST /api/auth/login` → `{token,user}` (generic errors, rate limited) | `backend/src/routes/auth.js` | `auth.test.js` (previous pass) | verified |
| `POST /api/auth/google` (official server ID-token verification) | `backend/src/utils/googleAuth.js`, `backend/src/routes/auth.js`, `frontend/src/components/GoogleSignInButton.jsx` | Mocked tests passed; real Google origin tested locally (prod origin pending) | partially verified |
| `GET /api/auth/me` & `GET /api/admin/check` (403 for fans) | `backend/src/middleware/auth.js`, `backend/src/routes/admin.js` | `auth.test.js` (previous pass) | verified |
| Dedicated MySQL DB `krikbuzz_live`, migrations, parameterized queries | `backend/src/db/pool.js`, `backend/src/db/migrate.js`, `backend/src/db/migrations/001_create_users.sql` | `npm run migrate` & `npm run migrate:test` passed | verified |
| Admin CLI without default admin credentials | `backend/src/scripts/set-admin.js` | Implemented & documented | verified |

## Phase 2: Demo Simulator, Scoring Engine & Native WebSockets

| Requirement | Implementation Files | Evidence | Status |
| --- | --- | --- | --- |
| Demo match ID exactly `"demo"` | `backend/src/cricket/demoData.js`, `backend/src/cricket/matchService.js` | `matches.test.js` (previous pass) | verified |
| `GET /api/matches` | `backend/src/routes/matches.js` | `matches.test.js` (previous pass) | verified |
| `GET /api/matches/:id/balls?since=<seq>` → `{"balls":[...]}` | `backend/src/routes/matches.js`, `backend/src/cricket/matchService.js` | `matches.test.js` (previous pass) | verified |
| Native WebSocket `GET /ws?matchId=<id>&since=<seq>` (`ws`) | `backend/src/ws/hub.js`, `backend/src/server.js` | `matches.test.js` & 50-client `ws-load.test.js` (0 missing, 0 dup, p95=14ms localhost) | verified |
| `POST /api/matches/:id/simulate` (admin only) | `backend/src/routes/matches.js` | `matches.test.js` (previous pass) | verified |
| T20 scoring engine (overs notation, RR, RRR, wides/no-balls/free hit, wickets, ties) | `backend/src/cricket/scoringEngine.js` | `scoring.test.js` (previous pass) | verified |
| Continuous >=1 ball / 3s, cycle rollover, monotonic `seq` across restarts | `backend/src/cricket/matchService.js` | `matches.test.js` (previous pass) | verified |
| Replay-before-live buffering handoff & client deduplication | `backend/src/ws/hub.js`, `frontend/src/hooks/useLiveMatch.js` | `matches.test.js`, `ws-load.test.js` (previous pass) | verified |

## Phase 3: Predictions, Leaderboard, Chat & Gemini AI

| Requirement | Implementation Files | Evidence | Status |
| --- | --- | --- | --- |
| `POST /api/matches/:id/predictions` `{innings,over,bucket}` | `backend/src/routes/phase3.js`, `backend/src/cricket/predictionsService.js` | `phase3.test.js` (previous pass) | verified |
| Locks on first delivery (including wide/no-ball) & live UI advances target | `backend/src/cricket/predictionsService.js`, `frontend/src/lib/predictionTarget.js`, `frontend/src/hooks/useLiveMatch.js`, `frontend/src/components/PredictionsCard.jsx` | `predictionTarget.test.js` + `phase3.test.js` regression added (Phase 4 re-run pending) | partially verified |
| Exact (10) / Adjacent (3) / Miss (0), shortened final over, unplayed void, recovery | `backend/src/cricket/predictionsService.js` | `phase3.test.js` (previous pass) | verified |
| `GET /api/matches/:id/leaderboard` (cycle-scoped, no emails, deterministic ties) | `backend/src/cricket/predictionsService.js`, `frontend/src/components/LeaderboardCard.jsx` | `phase3.test.js` (previous pass) | verified |
| `POST /api/matches/:id/chat` (5 attempts/10s → `429`, Gemini moderation → `422`, outage → `503`) | `backend/src/chat/chatService.js`, `backend/src/ai/moderationService.js`, `frontend/src/components/ChatCard.jsx` | `phase3.test.js` (mocked) + real Gemini smoke test reported passed | partially verified |
| Async AI commentary outbox (never blocks ball broadcast; prompt hardened against invented directions/lines) | `backend/src/ai/commentaryWorker.js`, `backend/src/db/migrations/010_create_commentary_jobs.sql` | `phase3.test.js` delayed-mock test (previous pass); Phase 4 prompt tightened | partially verified |
| `POST /api/matches/:id/ask` → `{"answer":"..."}` (grounded, refuses unsupported) | `backend/src/ai/askMatchService.js`, `frontend/src/components/AskMatchCard.jsx` | `phase3.test.js` hallucination fallback + injection tests (previous pass) | verified |

## UI & Design System Upgrade: International Cricket Match Centre

| Requirement | Implementation Files | Evidence | Status |
| --- | --- | --- | --- |
| Midnight Navy broadcast palette (`#0B1224` / `#111D32` / `#2563EB` / `#7C3AED` / `#22D3EE` / `#FBBF24`) | `frontend/src/styles/tokens.css`, `frontend/src/styles/app.css` | Implemented; build & visual screenshot check pending | pending |
| Sticky horizontal navbar with metallic 3D logo, active links, notification toggle, theme switch, profile menu & mobile bottom nav | `frontend/src/App.jsx`, `frontend/src/components/Icons.jsx` | Implemented; desktop/mobile verification pending | pending |
| Approved login/registration UI preserved untouched | `frontend/src/components/AuthPage.jsx`, `frontend/src/styles/auth-arena.css`, `frontend/src/components/KrikbuzzShieldLogo.jsx`, `frontend/src/assets/krikbuzz-logo.png` | Not modified during Match Centre upgrade | verified |
| Non-destructive `IND` vs `AUS` Wankhede `SIMULATED MATCH` display mapping (preserving DB `demo` & API contracts) | `frontend/src/lib/internationalTeams.js`, `frontend/src/components/TeamBadge.jsx`, `frontend/src/components/InternationalTeams.jsx` | Implemented; build & backend test re-run pending | pending |
| Player Spotlight, live SVG Match Analytics, Deterministic Innings Summary | `frontend/src/components/PlayerSpotlight.jsx`, `frontend/src/components/MatchAnalytics.jsx`, `frontend/src/components/InningsSummaryCard.jsx`, `frontend/src/components/MatchCentre.jsx` | Implemented; build & browser check pending | pending |
| Voice Ask & TTS + Wicket browser notifications | `frontend/src/components/AskMatchCard.jsx`, `frontend/src/components/MatchCentre.jsx`, `frontend/src/components/DashboardPage.jsx` | Implemented; browser verification pending | pending |
| Offline PWA (`manifest.webmanifest` + Service Worker) | — | Not implemented | pending |
| Redis WebSocket horizontal scaling | — | Not implemented (future work) | pending |

## Production Mode & Deployment

| Requirement | Implementation Files | Evidence | Status |
| --- | --- | --- | --- |
| Production single-origin serving (`frontend/dist`, `/api`, `/ws`) + bounded `TRUST_PROXY` | `backend/src/app.js`, `backend/src/config/env.js`, `Dockerfile`, `.dockerignore` | `prod-serving.test.js` passed (2/2) previously; re-run pending after latest UI build | partially verified |
| Submission docs (`REQUIREMENTS_CHECKLIST.md`, `TEST_RESULTS.md`, `DEPLOYMENT.md`, `DEMO_WALKTHROUGH.md`) | Root `.md` files | Updated | verified |
| Cloud hosting deployment (HTTPS, WSS, always-on, managed MySQL) | Pending user hosting selection & approval | Not deployed yet | pending |
| Public GitHub repository & form submission | Manual user action | Not pushed/submitted | pending |
