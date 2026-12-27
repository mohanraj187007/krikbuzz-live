# Krikbuzz Live — Demo Walkthrough & Architecture Notes

## 1. Live Demo Flow (2–3 Minutes)

1. **Auth & Roles:** Open Krikbuzz Live, toggle Light/Dark theme, sign in with Email/Password or Google. Open the compact profile menu in the header to show the Fan/Admin role.
2. **Always-Live Scorecard:** Show the **Demo match** badge, **Live** connection pill, primary score/overs/CRR, chase target/RRR (during innings 2), batting/bowling tables, and factual ball-by-ball feed.
3. **Over Predictions & Leaderboard:** Pick `0–5`, `6–10`, or `11+` for the next unstarted over. Show how the target advances immediately when the over begins (even on a wide/no-ball), locks on first delivery, settles at over completion, and updates the live cycle-scoped leaderboard without exposing emails.
4. **Moderated Live Fan Chat:** Post a cheering message (English/Tamil/Tanglish) → approved and broadcast live. Mention the 5 attempts / 10s rolling limit (`429`), abuse blocking (`422`), and fail-closed `503` behavior on AI outage.
5. **Async AI Commentary:** Point out factual event text vs the italicized `AI` commentary line generated asynchronously via the `commentary_jobs` outbox — ball updates never wait for Gemini.
6. **Ask the Match:** Click a suggested question (`Who is the top scorer?`, `What is the current score?`) and show the readable `"As of Innings X, Over Y"` freshness label plus the expandable `Details` watermark.

---

## 2. How Reconnect Replay Avoids Missing Balls

1. **Authoritative DB Sequence:** Every delivery for match `demo` acquires a row lock (`SELECT ... FOR UPDATE`) on `match_state` and increments `seq` strictly monotonically across innings, cycles, and restarts.
2. **Commit-Before-Broadcast:** MySQL commits the delivery row and `commentary_jobs` outbox row **before** broadcasting `{ type: "ball", seq, ... }` over WebSocket.
3. **Buffer-Before-Replay Handoff (`/ws?matchId=demo&since=<seq>`):**
   - Server registers the reconnecting socket in **buffering mode** *before* querying MySQL.
   - Server replays every persisted delivery with `seq > since` in ascending order, advancing `watermarkSeq`.
   - Server flushes any concurrent live deliveries buffered during replay where `seq > watermarkSeq` (sorted and deduplicated), then switches the socket to direct live broadcast.
4. **Client Guards:** `useLiveMatch` deduplicates strictly by `seq`, triggers REST replay (`GET /api/matches/demo/balls?since=...`) if an unexpected gap occurs, routes non-ball events (`chat`, `commentary`, `leaderboard_updated`, `prediction_settled`) by `type` first, and uses bounded exponential backoff with jitter.

---

## 3. How We Prevent Invented AI Statistics

- **Deterministic Backend Facts:** For **Ask the Match**, all statistics (score, top scorer including ties, wickets, RR/RRR, chase target, over summaries) are computed deterministically from a MySQL snapshot with an explicit `(cycleId, innings, seq)` watermark.
- **Allowlisted Intents (No Arbitrary SQL):** User questions are treated as untrusted data and mapped to predefined parameterized queries — Gemini never writes or runs SQL/code.
- **Numeric Fact Validation & Fallback:** Every number in a Gemini-phrased answer is checked against the computed facts JSON. If validation fails (or Gemini times out/is unavailable), the API returns the exact factual template with `fallback: true`.
- **Strict Commentary Prompting:** The commentary outbox worker passes only the single committed delivery payload and forbids inventing shot directions, bowling lines/lengths, fielders, weather, stadium details, or player history.
- **Fail-Closed Moderation:** Chat moderation uses structured JSON output validated strictly; timeouts or malformed outputs return `503` without publishing unmoderated text.

---

## 4. Scaling to 100,000 Concurrent Fans (Proposed Future Work)

> **Note:** The architecture below is **proposed future work** and is **not** implemented or load-tested in this repository. Current verified testing covers 50 concurrent WebSocket clients on localhost.

**Likely bottlenecks at 100,000 concurrent fans:**
1. **Single Node.js process fan-out:** Memory, file descriptors, and event-loop serialization for 100k simultaneous TLS/WS sockets and JSON broadcasts.
2. **Database replay storm after reconnect:** Thousands of clients reconnecting simultaneously and running `SELECT * FROM deliveries WHERE seq > ?` against one MySQL primary.
3. **Simulator & leaderboard write contention:** Hot `match_state` row and frequent `GROUP BY` leaderboard queries.
4. **Gemini API quota/cost:** Per-user chat moderation and Ask requests scale with active users (ball commentary is already `O(1)` per ball, not per viewer).

**Proposed scaling architecture:**
- **Dedicated WS gateway fleet** behind an L7 load balancer with horizontal autoscaling.
- **Redis Pub/Sub + Streams (or Kafka)** for fan-out and hot in-memory replay buffer (last N minutes of deliveries), falling back to MySQL read replicas only for deep history.
- **Precomputed/cached snapshots** (`GET /api/matches/demo`, leaderboard top-N) in Redis with short TTL invalidated on commit.
- **Single-writer simulator worker** with distributed lease keeping MySQL as system of record.
- **Rate limits & caching on AI endpoints** (per-user chat/Ask quotas + response caching for identical Ask questions at the same watermark).
