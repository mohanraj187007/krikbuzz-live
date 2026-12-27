# Krikbuzz Live — Deployment Guide

Krikbuzz Live requires an **always-running Node.js service** (for persistent native WebSockets, the 3-second demo simulator loop, and the async Gemini commentary outbox worker) plus a **MySQL 8** database. Short-lived serverless functions are **not** suitable.

## Hosting Options Comparison (Verified Overview)

| Feature | Railway | Fly.io | Render |
| --- | --- | --- | --- |
| **Always-on Node + WebSockets** | Hobby plan (`$5/mo` incl. `$5` credit) is always-on by default; free tier sleeps after ~5–10 min idle. | Always-on by default (`shared-cpu-1x` ~`$2–$5/mo` metered per second; autostop off). | Paid Web Service (`$7/mo+`) never sleeps; free tier sleeps after 15 min idle. |
| **MySQL Hosting** | Built-in 1-click MySQL plugin (usage-based). | Self-hosted MySQL Machine + persistent volume (`$0.15/GB/mo`) or external managed MySQL. | No native managed MySQL (use external MySQL or Private Service + disk). |
| **Native WebSocket (`/ws`)** | Supported | Supported | Supported |
| **TLS & Proxy** | Terminated at platform edge (`TRUST_PROXY=1`). | Terminated at Fly proxy (`TRUST_PROXY=1`). | Terminated at Render edge (`TRUST_PROXY=1`). |

> Pricing and policies can change; confirm current terms before approving any spend.

## Pre-Deployment Security Checklist

> **IMPORTANT — Credential Rotation:** Because local credentials appeared in earlier screenshots, **rotate your MySQL password and generate a brand-new `JWT_SECRET`** before deploying to production. Do **not** reuse local dev credentials in production.

Generate a fresh production `JWT_SECRET`:
```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## Remaining Infrastructure Requirements

Before publishing, provision:
1. **Always-running Node.js 20+ host** (sleep disabled on paid plan) — required for persistent native WebSockets (`/ws`), the 3-second demo simulator loop, and the async commentary outbox worker.
2. **Persistent MySQL 8 database** with verified TLS CA certificate (`DB_SSL_CA`).
3. **Database migration step:** Run `node backend/src/db/migrate.js` once against the hosted database before (or as part of) first start.
4. **Google OAuth production origin:** Add `https://<your-domain>` under **Authorized JavaScript origins** and pass matching `VITE_GOOGLE_CLIENT_ID` at Docker build time (`--build-arg VITE_GOOGLE_CLIENT_ID=...`).
5. **Gemini quota decision:** At `15 RPM / 500 RPD`, continuous 24/7 per-ball commentary (20 balls/min = 28,800/day) is mathematically unsustainable. Keep `GEMINI_MAX_RPM=15`, `GEMINI_MAX_RPD=500`, `GEMINI_RESERVED_INTERACTIVE_RPM=8`, `GEMINI_RESERVED_INTERACTIVE_RPD=250` so interactive chat moderation stays prioritized (or upgrade API quota later if per-ball commentary is desired).

## Production Architecture (Single Origin)

The included [Dockerfile](file:///c:/Users/mohan/Downloads/mohan%20projects/krikbuzz/Dockerfile) builds `frontend/dist` and runs a single Node.js process serving:
- `https://<your-domain>/` → built React SPA (`frontend/dist`)
- `https://<your-domain>/api/*` → Express REST API (never swallowed by SPA fallback)
- `wss://<your-domain>/ws?matchId=demo&since=<seq>` → native `ws` WebSocket endpoint

## Environment Variables Checklist

Set these in your hosting provider's secret/environment dashboard (**never** commit `.env`):

| Variable | Scope | Notes |
| --- | --- | --- |
| `NODE_ENV` | Backend | `production` |
| `SERVE_FRONTEND` | Backend | `true` |
| `TRUST_PROXY` | Backend | `1` (exact proxy hop count; never `true`) |
| `PORT` | Backend | Set by hosting provider (default `3000`) |
| `FRONTEND_ORIGIN` | Backend | Exact HTTPS origin, e.g. `https://your-app.up.railway.app` |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Backend | Managed MySQL connection (`krikbuzz_live`) |
| `DB_SSL_CA` | Backend | Path to provider CA cert for verified TLS (`rejectUnauthorized: true`). Do **not** copy local Windows `public_key.pem` paths. |
| `JWT_SECRET` | Backend | Fresh 48+ char random secret (rotated) |
| `JWT_EXPIRES_IN` | Backend | e.g. `1h` |
| `GOOGLE_CLIENT_ID` | Backend | Public OAuth Web Client ID |
| `VITE_GOOGLE_CLIENT_ID` | Build arg | Same public OAuth Web Client ID (**requires frontend rebuild when changed**) |
| `GEMINI_API_KEY` | Backend | Secret API key (never in `VITE_*`) |
| `GEMINI_MODEL` | Backend | `gemini-2.5-flash` |
| `GEMINI_TIMEOUT_MS` | Backend | `8000` |
| `GEMINI_MAX_CONCURRENCY` | Backend | `2` |
| `GEMINI_MAX_RPM` | Backend | Set within your API tier quota (e.g. `20`) |

## Google OAuth Production Setup

1. Google Cloud Console → **Credentials → your Web application OAuth Client**.
2. Add your deployed origin under **Authorized JavaScript origins**: `https://<your-domain>`.
3. If your consent screen is in **Testing** mode, add reviewer/judge test emails or publish the consent screen.
4. Rebuild the frontend if `VITE_GOOGLE_CLIENT_ID` changes.

## Post-Deployment Verification Checklist

- [ ] `https://<your-domain>/api/health` returns `{"status":"ok"}`.
- [ ] `wss://<your-domain>/ws?matchId=demo&since=0` streams live deliveries.
- [ ] Email signup/login and **Continue with Google** work on the HTTPS origin.
- [ ] Demo match continues advancing when your laptop is closed.
- [ ] Restarting the service preserves users, predictions, chat, and monotonic `seq`.
- [ ] Run the 50-client WS test against the deployed URL (clearly separating deployed vs localhost metrics).
- [ ] Confirm real Gemini moderation, commentary, and Ask the Match work on production.
