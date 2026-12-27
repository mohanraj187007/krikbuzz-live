# Krikbuzz Live

- **UI & Broadcast Design:** Premium Midnight Navy International Cricket Match Centre (`IND` vs `AUS` at Wankhede Stadium, clearly labeled `SIMULATED MATCH`, non-destructive display mapping preserving backend `demo` data), 8-nation team directory with original SVG flags, Player Spotlight, live SVG Match Analytics, deterministic Innings Summary, Voice Ask / TTS, and Wicket browser notifications.
- **Auth & Roles:** Email/password authentication, Google Identity Services sign-in (ID-token verification), server-enforced Fan/Admin roles, and protected dashboard.
- **Real-Time Engine:** Always-live T20 demo cricket simulator (`demo`), accurate scoring engine, incremental MySQL event store, native WebSocket delivery (`/ws`), and replay/live handoff with reconnect recovery.
- **Engagement & AI:** Over run predictions & settlement, live cycle-scoped leaderboard, moderated live fan chat (English/Tamil/Tanglish), async Gemini AI ball commentary (transactional outbox), and grounded “Ask the Match”.
- **Production Serving:** Single-origin production serving (`frontend/dist`, `/api`, `/ws`), bounded `TRUST_PROXY`, `Dockerfile`, and full documentation pack.

## Documentation Pack

- [REQUIREMENTS_CHECKLIST.md](file:///c:/Users/mohan/Downloads/mohan%20projects/krikbuzz/REQUIREMENTS_CHECKLIST.md) — Requirement-by-requirement audit and status.
- [TEST_RESULTS.md](file:///c:/Users/mohan/Downloads/mohan%20projects/krikbuzz/TEST_RESULTS.md) — Previous local test runs and pending Phase 4 checks.
- [DEPLOYMENT.md](file:///c:/Users/mohan/Downloads/mohan%20projects/krikbuzz/DEPLOYMENT.md) — Hosting comparison (Railway, Fly.io, Render), env vars, TLS, and Google prod origin setup.
- [DEMO_WALKTHROUGH.md](file:///c:/Users/mohan/Downloads/mohan%20projects/krikbuzz/DEMO_WALKTHROUGH.md) — Demo script, replay/grounding explanations, and 100k-fan scaling design (future work).

## Production Build & Start (Single Origin)

```powershell
npm run build:prod
npm run start:prod
```

*(Set `NODE_ENV=production`, `SERVE_FRONTEND=true`, and `TRUST_PROXY=1` when running behind a managed HTTPS proxy. Rotate any credentials previously exposed in local screenshots before deploying. See [TEST_RESULTS.md](file:///c:/Users/mohan/Downloads/mohan%20projects/krikbuzz/TEST_RESULTS.md) for current `38/38` verified passes and pending items.)*

---

## Project Structure

```text
krikbuzz/
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── config/env.js
│   │   ├── db/
│   │   │   ├── migrate.js
│   │   │   ├── pool.js
│   │   │   └── migrations/001_create_users.sql
│   │   ├── middleware/auth.js
│   │   ├── routes/
│   │   │   ├── admin.js
│   │   │   └── auth.js
│   │   ├── scripts/set-admin.js
│   │   └── utils/
│   │       ├── googleAuth.js
│   │       ├── tokens.js
│   │       └── validation.js
│   └── test/auth.test.js
├── frontend/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── main.jsx
│       ├── components/
│       │   ├── AuthPage.jsx
│       │   ├── DashboardPage.jsx
│       │   └── GoogleSignInButton.jsx
│       ├── context/AuthContext.jsx
│       ├── hooks/useTheme.js
│       ├── lib/api.js
│       └── styles/
│           ├── app.css
│           └── tokens.css
├── .gitignore
└── package.json
```

---

## Prerequisites

- **Node.js** 18+ (20+ recommended for built-in `node --test` and `--watch`)
- **npm** 9+
- **MySQL** 8.0+ running locally (or reachable via `DB_HOST` / `DB_PORT`)

---

## 1. Install Dependencies

From the project root:

```powershell
npm run install:all
```

This installs root (`concurrently`), `backend/`, and `frontend/` dependencies.

---

## 2. Environment Configuration

Copy the example files (do **not** commit real `.env` files):

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

### `backend/.env`

| Variable | Description |
| --- | --- |
| `PORT` | Backend server port (default `3000`). |
| `DB_HOST` | MySQL host (e.g. `127.0.0.1`). |
| `DB_PORT` | MySQL port (e.g. `3306`). |
| `DB_USER` | MySQL username. |
| `DB_PASSWORD` | MySQL password (leave blank only if your local user has no password). |
| `DB_NAME` | Development database name (`krikbuzz_live`). |
| `JWT_SECRET` | Strong random secret (at least 16 chars; 32+ recommended). |
| `JWT_EXPIRES_IN` | JWT expiry (e.g. `1h`). |
| `GOOGLE_CLIENT_ID` | **Optional at startup.** Web application OAuth Client ID for Google ID-token verification. |
| `FRONTEND_ORIGIN` | Allowed CORS origin (default `http://localhost:5173`). |

To generate a strong `JWT_SECRET` locally with Node.js:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

### `frontend/.env`

| Variable | Description |
| --- | --- |
| `VITE_GOOGLE_CLIENT_ID` | **Optional.** Must match `GOOGLE_CLIENT_ID` in `backend/.env`. |

> **Security note:** Never place database credentials, `JWT_SECRET`, or any private key in `VITE_*` variables.

---

## 3. MySQL Database & Migrations

The migration script creates the database if it does not already exist and applies pending SQL migrations idempotently while leaving existing credentials and unrelated databases untouched.

Development database (`krikbuzz_live`):

```powershell
npm run migrate
```

Test database (`krikbuzz_live_test`):

```powershell
npm run migrate:test
```

### `users` Table Schema

- `id`: `BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY`
- `name`: `VARCHAR(120) NOT NULL`
- `email`: `VARCHAR(255) NOT NULL UNIQUE` (normalized lowercase & trimmed)
- `password_hash`: `VARCHAR(255) NULL` (nullable for Google-only accounts)
- `google_sub`: `VARCHAR(255) NULL UNIQUE` (stable Google subject ID)
- `role`: `ENUM('fan', 'admin') NOT NULL DEFAULT 'fan'`
- `created_at`: `TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP`
- `updated_at`: `TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`

---

## 4. Google Sign-In Setup (Optional at Startup)

If `GOOGLE_CLIENT_ID` / `VITE_GOOGLE_CLIENT_ID` are blank, email/password authentication works normally and the UI displays an honest unavailable message for Google sign-in.

This implementation uses the **Google Identity Services ID-token flow**, so it does **not** require a Google Client Secret or a backend OAuth callback URL.

To enable real Google sign-in:

1. Open [Google Cloud Console](https://console.cloud.google.com/) and select or create a project.
2. **OAuth Consent Screen**:
   - Navigate to **APIs & Services → OAuth consent screen**.
   - Choose **External** (or Internal for Google Workspace orgs).
   - Fill in App name (`Krikbuzz Live`), user support email, and developer contact email.
   - Add scopes: `openid`, `email`, `profile`.
   - While in **Testing** publishing status, add every Google account you plan to test under **Test users**.
3. **Create Web Application OAuth Client**:
   - Navigate to **APIs & Services → Credentials → Create Credentials → OAuth client ID**.
   - Application type: **Web application**.
   - Name: `Krikbuzz Live Local`.
   - Under **Authorized JavaScript origins**, add:
     - `http://localhost:5173`
   - Leave **Authorized redirect URIs** empty (not required for ID-token flow).
   - Copy the generated **Client ID** (`*.apps.googleusercontent.com`).
4. Set the **same** Client ID in:
   - `backend/.env` → `GOOGLE_CLIENT_ID`
   - `frontend/.env` → `VITE_GOOGLE_CLIENT_ID`
5. Restart both backend and frontend.
6. **Production origins later:** Add your deployed HTTPS origin(s) (e.g. `https://krikbuzz.yourdomain.com`) to **Authorized JavaScript origins** and update `FRONTEND_ORIGIN` in production backend config.

> Note: Existing password accounts are **not** silently merged when signing in with Google using the same email; the API returns HTTP `409 ACCOUNT_CONFLICT`.

---

## 5. Password Requirements

Enforced on both backend and frontend:
- At least 8 characters long (max 128)
- At least 1 uppercase letter (`A–Z`)
- At least 1 lowercase letter (`a–z`)
- At least 1 number (`0–9`)

Passwords are hashed with `bcryptjs` (12 salt rounds).

---

## 6. Start the Application

From the project root:

```powershell
npm run dev
```

- **Frontend:** `http://localhost:5173` (`strictPort: true`, proxies `/api` to `http://localhost:3000`)
- **Backend:** `http://localhost:3000` (configurable via `PORT` in `backend/.env`)

---

## 7. Create or Promote an Admin User

No default admin account or credentials are created. Every public signup receives the `fan` role.

Promote an existing user by email:

```powershell
npm run admin:set -- --email user@example.com
```

Create a brand-new admin user (prompts for password or reads `ADMIN_PASSWORD` env var):

```powershell
npm run admin:set -- --email admin@example.com --name "Match Admin"
```

---

## 8. API Contract

All user objects use the exact safe shape: `{ id, name, email, role }`.

| Endpoint | Auth | Response |
| --- | --- | --- |
| `GET /api/health` | Public | `200` `{"status":"ok"}` |
| `POST /api/auth/signup` | Public (rate-limited) | `201` `{"token":"...","user":{...}}` |
| `POST /api/auth/login` | Public (rate-limited) | `200` `{"token":"...","user":{...}}` |
| `POST /api/auth/google` | Public (rate-limited) | `200` `{"token":"...","user":{...}}` or `503` if unconfigured |
| `GET /api/auth/me` | `Authorization: Bearer <token>` | `200` `{"user":{...}}` |
| `GET /api/admin/check` | Bearer token + `admin` role | `200` `{"ok":true,"message":"Admin access verified.","user":{...}}` (`403` for fans) |

Errors return consistent JSON: `{"error":"...","code":"..."}`.

---

## Phase 2: Demo Simulator, Scoring Engine & WebSocket Protocol

### Incremental Database Migrations (`002`–`007`)

Running `npm run migrate` (and `npm run migrate:test` for `krikbuzz_live_test`) applies the new tables without touching `001_create_users.sql` or existing users:

- `002_create_teams.sql` — `teams` (explicit team IDs, names, short names)
- `003_create_players.sql` — `players` (explicit player IDs, roles, batting order, `can_bowl`)
- `004_create_matches.sql` — `matches` (`demo` seeded automatically on backend startup)
- `005_create_match_cycles.sql` — `match_cycles` (explicit cycle identity, batting order, winner/result)
- `006_create_deliveries.sql` — `deliveries` (unique `(match_id, seq)`, cycle/innings, players, typed extras, dismissal, description, full resulting `state_snapshot_json`)
- `007_create_match_state.sql` — `match_state` (locked with `SELECT ... FOR UPDATE` for atomic `seq` allocation, authoritative current state, and DB-backed simulator lease)

### Cricket Format & Rules

- **Format:** T20 limited-overs (**2 innings × 20 overs**, **11 players per team**).
- **Teams:** Mumbai Mavericks (`MUM`) vs Chennai Chargers (`CHE`), always clearly labeled **Demo match**.
- **Notation & rates:**
  - Overs: cricket notation (`14` legal balls = `2.2`, not decimal).
  - Run rate: `totalRuns * 6 / legalBalls` (safe `0.00` at 0 legal balls).
  - Strike rate: `runs * 100 / ballsFaced`.
  - Economy: `runsConceded * 6 / legalBalls`.
  - Required run rate during chase: `(target - runs) * 6 / ballsRemaining`.
- **Supported events:** Dot, 1, 2, 3, 4, 6, Wide (+1 extra, non-legal), No-ball (+1 extra, non-legal, sets free hit for next ball), Wickets (`bowled`, `caught`, `lbw` only when not free hit; `run_out` allowed anytime and not credited to bowler).
- **Unsupported rare events (never generated):** Byes, leg-byes, wide+runs, no-ball+bat runs, retired hurt, penalty runs, Super Over, DLS.

### Monotonic `seq` & Replay/Live Handoff Design

1. Every delivery commits inside a MySQL transaction holding a row lock (`SELECT ... FOR UPDATE`) on `match_state`.
2. `seq` increases monotonically per match and **never resets** across innings, new demo cycles, or backend restarts.
3. On WebSocket connect (`/ws?matchId=demo&since=<seq>`):
   - The server immediately registers the client in **buffering mode** before querying MySQL.
   - It replays all persisted deliveries with `seq > since` in ascending order, advancing `watermarkSeq`.
   - It then flushes any live deliveries buffered during replay where `seq > watermarkSeq` (sorted & deduplicated) and switches to direct live broadcast.
4. On the frontend, `useLiveMatch` loads an authoritative REST snapshot (`GET /api/matches/demo`) first, connects WebSocket with `since=<lastSeq>`, deduplicates strictly by `seq`, triggers REST replay if an unexpected sequence gap occurs, and reconnects with bounded exponential backoff + jitter.

### Phase 2 REST & WebSocket Endpoints

| Endpoint | Auth | Response |
| --- | --- | --- |
| `GET /api/matches` | Public | `200` `{ "matches": [{ "id": "demo", "status": "live", "cycleNumber": 1, "lastSeq": 12, "score": { ... }, ... }] }` |
| `GET /api/matches/:id` | Public | `200` `{ "matchId": "demo", "lastSeq": 12, "state": { ... } }` (`404` if unknown) |
| `GET /api/matches/:id/balls?since=<seq>` | Public | `200` `{ "balls": [ ... ] }` (`400` invalid `since`, `404` unknown match) |
| `POST /api/matches/:id/simulate` | Bearer + `admin` | `201` `{ "delivery": { "type": "ball", "seq": 13, ... } }` (optional `{ "event": { ... } }`; `403` for fans) |
| `GET /ws?matchId=<id>&since=<seq>` | Public native WS (`ws`) | Streams `{ "type": "ball", "seq": <int>, ... }` with replay-before-live handoff |

### Running Phase 2 Tests & 50-Client Load Test

Install the newly added `ws` dependency first:

```powershell
npm --prefix backend install
```

Run incremental migrations on both databases:

```powershell
npm run migrate
npm run migrate:test
```

Run all backend tests (auth + scoring engine + matches API/WS):

```powershell
npm test
```

Run the repeatable **50-client** native WebSocket load & reconnect test (isolated `krikbuzz_live_test` database):

```powershell
npm run test:load
```

> **Note:** Localhost load test latency reflects loopback performance only and does **not** prove deployed network performance.

### Manual Reconnect & Restart Verification

1. Start `npm run dev` and sign in at `http://localhost:5173`. Confirm **Demo match**, **Live** badge, and `seq #` increment every 3 seconds.
2. **Restart recovery:** Stop `npm run dev` (`Ctrl+C`), wait a moment, restart `npm run dev`, and sign back in. Confirm `seq #` resumes strictly higher than before (never resets to 1).
3. **Reconnect replay:** Keep the frontend open, briefly stop only the backend (status switches to **Reconnecting**), restart the backend, and confirm missed balls replay in order with no duplicate entries.

---

## Phase 3: Predictions, Leaderboard, Fan Chat & Gemini AI

### Incremental Migrations (`008`–`011`)

Existing migrations (`001`–`007`), users, matches, and deliveries are untouched:

- `008_create_predictions.sql` — `predictions` (unique `(user_id, match_id, cycle_id, innings, over_number)`, 1-indexed overs, `status`, `actual_runs`, `actual_bucket`, `is_shortened_over`, `points`)
- `009_create_chat_messages.sql` — `chat_messages` (approved plain-text fan messages)
- `010_create_commentary_jobs.sql` — `commentary_jobs` (transactional outbox, unique `(match_id, ball_seq)`, retries/backoff/quota states)
- `011_create_chat_rate_events.sql` — `chat_rate_events` (DB-backed rolling 10-second rate limit per user)

### Gemini Configuration (Optional at Startup)

Add these to `backend/.env` (**never** put `GEMINI_API_KEY` in `VITE_*` variables; separate from `GOOGLE_CLIENT_ID`):

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
GEMINI_TIMEOUT_MS=8000
GEMINI_MAX_CONCURRENCY=2
GEMINI_MAX_RPM=20
```

When `GEMINI_API_KEY` is blank, the server starts normally: live scores, predictions, leaderboard, and deterministic “Ask the Match” answers keep working, while chat moderation returns `503 MODERATION_UNAVAILABLE` (fail-closed) and AI commentary reports `unavailable`.

### Over Predictions Rules & Numbering

- **1-indexed over numbers** across API and UI (`over: 1` = legal balls 1–6).
- **Buckets:** `"0-5"`, `"6-10"`, `"11+"` (includes extras).
- **Scoring:** Exact = **10 pts**, Adjacent (`0-5` ↔ `6-10`, `6-10` ↔ `11+`) = **3 pts**, Non-adjacent (`0-5` ↔ `11+`) = **0 pts**.
- **Locking:** Locks immediately on the **first delivery** of that over (including a wide or no-ball) under the same `match_state` row lock used by delivery generation.
- **Shortened final over:** If an innings ends mid-over with ≥1 delivery played, predictions for that over settle using actual runs scored (`isShortenedOver: true`).
- **Unplayed overs:** Any pending predictions for overs that never begin when an innings ends are marked `void` (`0 pts`).
- **Restart recovery:** `recoverPendingSettlements("demo")` runs at startup.

### Rate Limits & Moderation

- **Fan chat (`POST /api/matches/:id/chat`):** Max **5 attempted messages per 10-second rolling window** per user (enforced before calling Gemini → HTTP `429`). Abuse/harassment/hate/threats/spam → HTTP `422` (not broadcast). Gemini timeout/outage/invalid JSON → HTTP `503` (fail-closed, never falsely labeled abusive).
- **Ask the Match (`POST /api/matches/:id/ask`):** Authenticated & rate-limited per user. Uses allowlisted intents, deterministic MySQL facts, numeric claim validation, and safe factual fallback (`fallback: true`).

### Phase 3 REST & WebSocket Contract

| Endpoint | Auth | Response |
| --- | --- | --- |
| `POST /api/matches/:id/predictions` | Bearer | `201` `{ "prediction": { ... } }` (`{ innings, over, bucket, cycleId? }`) |
| `GET /api/matches/:id/predictions` | Bearer | `200` `{ "predictions": [...], "availability": {...} }` |
| `GET /api/matches/:id/predictions/status` | Public | `200` active cycle, current over, predictable over |
| `GET /api/matches/:id/leaderboard` | Public | `200` `{ "cycleId", "cycleNumber", "entries": [{ rank, userId, name, totalPoints, correctPredictions }] }` (no emails) |
| `POST /api/matches/:id/chat` | Bearer | `201` `{ "message": { ... } }` / `422` rejected / `429` rate limit / `503` unavailable |
| `GET /api/matches/:id/chat` | Public | `200` `{ "messages": [...] }` (`?beforeId=`, `?afterId=`, `?limit=`) |
| `GET /api/matches/:id/commentary` | Public | `200` `{ "commentary": [...] }` (`?cycleId=`, `?since=`) |
| `POST /api/matches/:id/ask` | Bearer | `200` `{ "answer": "...", "intent", "fallback", "source", "watermark" }` |

Additional WebSocket event types (never consume ball `seq`):
- `prediction_settled`
- `leaderboard_updated`
- `chat`
- `commentary`

### Phase 3 Commands

```powershell
# 1. Install @google/genai (and ws if not yet installed)
npm --prefix backend install

# 2. Apply incremental migrations (008–011)
npm run migrate
npm run migrate:test

# 3. Run all automated backend tests (mocked Gemini on krikbuzz_live_test)
npm test

# 4. Run optional real Gemini API smoke test (requires GEMINI_API_KEY in backend/.env)
npm --prefix backend run test:gemini-smoke

# 5. Rerun 50-client localhost WS load test
npm run test:load

# 6. Build frontend production bundle
npm run build
```

---

## 9. Run Tests & Production Build

Backend integration tests (always use the isolated `krikbuzz_live_test` database):

```powershell
npm test
```

Frontend production build:

```powershell
npm run build
```

---

## 10. Known Limitations (Phase 1)

- **In-memory session token:** The bearer JWT is stored in React memory only for Phase 1 security. **Refreshing the browser clears the session and requires signing in again.**
- **Account linking:** Linking a Google identity to an existing email/password account is out of scope for Phase 1.
- **Google sign-in verification status:** Real end-to-end Google sign-in requires your local Google Cloud OAuth Client ID and remains **unverified** until tested with a real Google account.
- **Cricket features:** Live scores, simulator, WebSockets, predictions, chat, and Gemini AI are reserved for later phases.
#   k r i k b u z z - l i v e  
 