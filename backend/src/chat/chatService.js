const MAX_CHAT_LENGTH = 300;
const RATE_LIMIT_MAX_ATTEMPTS = 5;
const RATE_LIMIT_WINDOW_MS = 10_000;

const ALLOWED_STICKER_IDS = new Set([
  "single", "double", "triple", "four", "six", "dot",
  "fast_ball", "spin_ball", "yorker", "wide", "no_ball",
  "out", "stumps", "catch", "drop", "run_out",
  "runs_25", "fifty", "century", "hattrick", "partnership", "powerplay",
  "trophy", "victory", "energy", "fire", "star", "cheers",
  "gg", "hype", "wow", "rage", "mvp", "lets_go", "celebrate",
]);

const STICKER_TOKEN_RE = /^\[\[sticker:([a-z0-9_]{1,24})\]\]$/;

export function createChatService({
  pool,
  moderationService,
  matchService,
  onChatApproved = () => {},
  rateLimitMaxAttempts = RATE_LIMIT_MAX_ATTEMPTS,
  rateLimitWindowMs = RATE_LIMIT_WINDOW_MS,
}) {
  async function checkAndRecordRateLimit(userId, matchId) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // Use Node's clock (serialized in UTC by mysql2 timezone: "Z") for BOTH
      // INSERT and range queries so MySQL's local server timezone (e.g. IST +05:30)
      // can never trap attempts inside the rolling window for hours.
      const nowMs = Date.now();
      const now = new Date(nowMs);
      const cutoff = new Date(nowMs - rateLimitWindowMs);
      const upperBound = new Date(nowMs + 5_000);

      const [rows] = await conn.execute(
        `SELECT COUNT(*) AS cnt, MIN(created_at) AS oldest
         FROM chat_rate_events
         WHERE user_id = ? AND created_at >= ? AND created_at <= ?
         FOR UPDATE`,
        [userId, cutoff, upperBound]
      );

      const count = Number(rows[0]?.cnt || 0);
      if (count >= rateLimitMaxAttempts) {
        const oldestMs =
          rows[0]?.oldest instanceof Date ? rows[0].oldest.getTime() : nowMs - 1000;
        const retryAfterMs = Math.max(
          250,
          Math.min(rateLimitWindowMs, rateLimitWindowMs - (nowMs - oldestMs))
        );
        await conn.rollback();
        return { allowed: false, retryAfterMs };
      }

      await conn.execute(
        "INSERT INTO chat_rate_events (user_id, match_id, created_at) VALUES (?, ?, ?)",
        [userId, matchId, now]
      );

      // Opportunistic cleanup of expired rate events older than 1 minute.
      await conn.execute(
        "DELETE FROM chat_rate_events WHERE user_id = ? AND created_at < ?",
        [userId, new Date(nowMs - Math.max(60_000, rateLimitWindowMs * 2))]
      );

      await conn.commit();
      return { allowed: true, retryAfterMs: 0 };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async function postMessage({ matchId, user, rawText }) {
    const exists = await matchService.matchExists(matchId);
    if (!exists) {
      return { ok: false, status: 404, code: "MATCH_NOT_FOUND", error: `Match "${matchId}" not found.` };
    }

    const text = typeof rawText === "string" ? rawText.trim() : "";
    if (!text) {
      return { ok: false, status: 400, code: "INVALID_MESSAGE", error: "Please enter a message." };
    }
    if (text.length > MAX_CHAT_LENGTH) {
      return {
        ok: false,
        status: 400,
        code: "INVALID_MESSAGE",
        error: `Message must be ${MAX_CHAT_LENGTH} characters or fewer.`,
      };
    }

    // Enforce 5 attempted messages per 10-second rolling window BEFORE calling Gemini or saving stickers!
    const rate = await checkAndRecordRateLimit(user.id, matchId);
    if (!rate.allowed) {
      return {
        ok: false,
        status: 429,
        code: "CHAT_RATE_LIMITED",
        error: `Rate limit reached (max ${rateLimitMaxAttempts} messages per ${Math.round(rateLimitWindowMs / 1000)} seconds). Please wait a moment.`,
        retryAfterMs: rate.retryAfterMs,
      };
    }

    // Strict predefined cricket sticker handling: validate allowlist, skip AI call, never affect match scoring.
    let moderationCategory = null;
    if (text.startsWith("[[sticker:") && text.endsWith("]]")) {
      const stickerMatch = text.match(STICKER_TOKEN_RE);
      if (!stickerMatch || !ALLOWED_STICKER_IDS.has(stickerMatch[1])) {
        return {
          ok: false,
          status: 400,
          code: "INVALID_STICKER",
          error: "Unknown or unsupported cricket sticker.",
        };
      }
      moderationCategory = "sticker";
    } else {
      const verdict = await moderationService.moderateMessage(text);
      if (verdict.status === "unavailable") {
        return {
          ok: false,
          status: 503,
          code: verdict.code || "MODERATION_UNAVAILABLE",
          error: verdict.message,
          retryAfterMs: verdict.retryAfterMs,
        };
      }
      if (verdict.status === "rejected") {
        return {
          ok: false,
          status: 422,
          code: "MODERATION_REJECTED",
          error: verdict.reason || "Message violates community guidelines.",
          category: verdict.category,
        };
      }
      moderationCategory = verdict.category;
    }

    const snapshot = await matchService.getMatchSnapshot(matchId);
    const cycleId = snapshot?.state?.cycleId ?? null;

    // Store plain text only (never executable HTML).
    const [result] = await pool.execute(
      `INSERT INTO chat_messages (match_id, cycle_id, user_id, author_name, text, moderation_category)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [matchId, cycleId, user.id, user.name, text, moderationCategory]
    );

    const message = {
      type: "chat",
      id: Number(result.insertId),
      matchId,
      cycleId,
      userId: Number(user.id),
      authorName: user.name,
      text,
      createdAt: new Date().toISOString(),
    };

    // Broadcast ONLY after moderation approves and DB insert succeeds.
    onChatApproved(message);

    return { ok: true, message };
  }

  async function getHistory(matchId, { beforeId = null, afterId = null, limit = 40 } = {}) {
    const exists = await matchService.matchExists(matchId);
    if (!exists) return null;

    const safeLimit = Math.min(100, Math.max(1, Number.parseInt(String(limit), 10) || 40));

    let rows;
    if (afterId != null && Number.isInteger(afterId) && afterId >= 0) {
      [rows] = await pool.execute(
        `SELECT id, match_id, cycle_id, user_id, author_name, text, created_at
         FROM chat_messages
         WHERE match_id = ? AND id > ?
         ORDER BY id ASC
         LIMIT ${safeLimit}`,
        [matchId, afterId]
      );
    } else if (beforeId != null && Number.isInteger(beforeId) && beforeId > 0) {
      [rows] = await pool.execute(
        `SELECT id, match_id, cycle_id, user_id, author_name, text, created_at
         FROM chat_messages
         WHERE match_id = ? AND id < ?
         ORDER BY id DESC
         LIMIT ${safeLimit}`,
        [matchId, beforeId]
      );
      rows.reverse();
    } else {
      [rows] = await pool.execute(
        `SELECT id, match_id, cycle_id, user_id, author_name, text, created_at
         FROM chat_messages
         WHERE match_id = ?
         ORDER BY id DESC
         LIMIT ${safeLimit}`,
        [matchId]
      );
      rows.reverse();
    }

    return rows.map((row) => ({
      type: "chat",
      id: Number(row.id),
      matchId: row.match_id,
      cycleId: row.cycle_id != null ? Number(row.cycle_id) : null,
      userId: Number(row.user_id),
      authorName: row.author_name,
      text: row.text,
      createdAt:
        row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    }));
  }

  return {
    postMessage,
    getHistory,
  };
}
