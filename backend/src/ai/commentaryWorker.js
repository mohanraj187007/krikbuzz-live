import { GeminiQuotaError, GeminiUnavailableError } from "./geminiClient.js";

const COMMENTARY_SYSTEM_INSTRUCTION = [
  "You are a concise cricket broadcast commentator for Krikbuzz Live.",
  "Write EXACTLY ONE short, lively sentence (max 22 words) describing ONLY the facts explicitly present in the delivery payload.",
  "DO NOT invent shot direction or shot type (no 'cover drive', 'pull', 'long-on', 'mid-wicket', 'straight down the ground' unless stated).",
  "DO NOT invent bowling line, length, speed, or delivery type (no 'yorker', 'bouncer', 'outside off', 'swing', 'spin').",
  "DO NOT invent fielders, player history, career records, weather, crowd size, stadium name, or future events.",
  "Return plain text only without quotes or markdown.",
].join(" ");

export function createCommentaryWorker({
  pool,
  geminiClient,
  onCommentaryReady = () => {},
  pollIntervalMs = 1500,
  maxConcurrency = 2,
}) {
  let running = false;
  let timer = null;
  let activeCount = 0;
  let quotaPausedUntil = 0;
  const inFlightPromises = new Set();

  async function processSingleJob(job) {
    const payload = typeof job.payload_json === "string" ? JSON.parse(job.payload_json) : job.payload_json;

    if (!geminiClient?.configured) {
      await pool.execute(
        `UPDATE commentary_jobs
         SET status = 'unavailable', last_error = 'GEMINI_API_KEY not configured'
         WHERE id = ? AND status = 'processing'`,
        [job.id]
      );
      onCommentaryReady({
        type: "commentary",
        matchId: job.match_id,
        cycleId: Number(job.cycle_id),
        innings: Number(job.innings),
        seq: Number(job.ball_seq),
        status: "unavailable",
        text: null,
        source: "ai",
      });
      return;
    }

    try {
      const prompt = [
        "Delivery facts (use ONLY these facts):",
        JSON.stringify({
          over: payload.overDisplay,
          innings: payload.innings,
          batter: payload.strikerName,
          bowler: payload.bowlerName,
          batterRuns: payload.batterRuns,
          extraType: payload.extraType,
          extraRuns: payload.extraRuns,
          totalRuns: payload.totalRuns,
          isWicket: payload.isWicket,
          dismissalType: payload.dismissalType,
          isFreeHit: payload.isFreeHit,
          scoreAfterBall: payload.scoreAfterBall,
          wicketsAfterBall: payload.wicketsAfterBall,
          factualEvent: payload.description,
        }),
      ].join("\n");

      const text = (
        await geminiClient.generateText({
          systemInstruction: COMMENTARY_SYSTEM_INSTRUCTION,
          contents: prompt,
          maxOutputTokens: 70,
          temperature: 0.4,
          priority: "background",
        })
      ).slice(0, 300);

      // Update only if not already completed so retries never overwrite/duplicate.
      const [updateRes] = await pool.execute(
        `UPDATE commentary_jobs
         SET status = 'completed', commentary_text = ?, last_error = NULL
         WHERE id = ? AND status != 'completed'`,
        [text, job.id]
      );

      if (updateRes.affectedRows > 0) {
        onCommentaryReady({
          type: "commentary",
          matchId: job.match_id,
          cycleId: Number(job.cycle_id),
          innings: Number(job.innings),
          seq: Number(job.ball_seq),
          status: "completed",
          text,
          source: "ai",
        });
      }
    } catch (err) {
      const attempts = Number(job.attempts) + 1;
      const maxAttempts = Number(job.max_attempts || 3);
      const isQuota = err instanceof GeminiQuotaError;
      const retryHintMs = err?.diagnostic?.retryAfterMs || 0;
      const providerCode = err?.diagnostic?.providerCode || "";
      const isDailyQuota =
        providerCode === "DAILY_QUOTA_EXHAUSTED" ||
        providerCode === "BACKGROUND_DAILY_BUDGET_RESERVED" ||
        providerCode === "LOCAL_RPD_LIMIT";
      const isReservedPause = providerCode === "BACKGROUND_BUDGET_RESERVED";

      if (isDailyQuota) {
        // Daily quota reached: pause background commentary for 1 hour (no retry storms).
        quotaPausedUntil = Date.now() + 60 * 60 * 1000;
      } else if (isQuota && !isReservedPause) {
        // Honor provider Retry-After / cooldown so background commentary never causes retry storms.
        quotaPausedUntil = Date.now() + Math.max(30_000, retryHintMs || 5 * 60 * 1000);
      }

      const backoffMs = isDailyQuota
        ? 60 * 60 * 1000
        : isQuota
          ? isReservedPause
            ? Math.max(5_000, retryHintMs)
            : Math.max(30_000, retryHintMs || 5 * 60 * 1000)
          : Math.min(30_000, 3_000 * 2 ** (attempts - 1));

      const nextStatus =
        isDailyQuota || attempts >= maxAttempts
          ? isQuota
            ? "unavailable"
            : "failed"
          : "pending";
      const safeError =
        err instanceof GeminiUnavailableError || err instanceof GeminiQuotaError
          ? err.message
          : "Commentary generation failed.";

      await pool.execute(
        `UPDATE commentary_jobs
         SET status = ?, attempts = ?, next_retry_at = ?, last_error = ?
         WHERE id = ? AND status != 'completed'`,
        [nextStatus, attempts, new Date(Date.now() + backoffMs), safeError.slice(0, 250), job.id]
      );

      if (nextStatus !== "pending") {
        onCommentaryReady({
          type: "commentary",
          matchId: job.match_id,
          cycleId: Number(job.cycle_id),
          innings: Number(job.innings),
          seq: Number(job.ball_seq),
          status: nextStatus,
          text: null,
          source: "ai",
        });
      }
    }
  }

  async function claimAndRunAvailable() {
    if (activeCount >= maxConcurrency) return [];
    if (Date.now() < quotaPausedUntil) return [];
    const safeLimit = Math.max(1, Math.min(100, Math.floor(maxConcurrency - activeCount)));

    const conn = await pool.getConnection();
    let claimed = [];
    try {
      await conn.beginTransaction();
      // Use validated integer literal for LIMIT to avoid MySQL 8 prepared-statement
      // ER_WRONG_ARGUMENTS issues with `execute(..., [limit])`.
      const [rows] = await conn.execute(
        `SELECT * FROM commentary_jobs
         WHERE status = 'pending' AND next_retry_at <= ?
         ORDER BY ball_seq ASC
         LIMIT ${safeLimit}
         FOR UPDATE`,
        [new Date()]
      );

      if (rows.length > 0) {
        const ids = rows.map((r) => r.id);
        const placeholders = ids.map(() => "?").join(",");
        await conn.execute(
          `UPDATE commentary_jobs SET status = 'processing' WHERE id IN (${placeholders})`,
          ids
        );
        claimed = rows;
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      console.error("Commentary worker claim error:", err.message);
      return [];
    } finally {
      conn.release();
    }

    const started = [];
    for (const job of claimed) {
      activeCount += 1;
      const task = processSingleJob(job).finally(() => {
        activeCount -= 1;
        inFlightPromises.delete(task);
      });
      inFlightPromises.add(task);
      started.push(task);
    }

    return started;
  }

  async function pollOnce() {
    try {
      const started = await claimAndRunAvailable();
      if (started.length > 0) {
        await Promise.allSettled(started);
      }
    } catch (err) {
      console.error("Commentary worker poll error:", err.message);
    }
  }

  /**
   * Deterministically processes all currently eligible pending commentary jobs
   * (respecting maxConcurrency) and waits for all in-flight jobs to finish.
   */
  async function drain({ timeoutMs = 10_000 } = {}) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const started = await claimAndRunAvailable();
      if (inFlightPromises.size === 0 && started.length === 0) {
        return;
      }
      if (inFlightPromises.size > 0) {
        await Promise.allSettled([...inFlightPromises]);
      } else {
        break;
      }
    }

    if (inFlightPromises.size > 0) {
      throw new Error(
        `commentaryWorker.drain() timed out after ${timeoutMs}ms with ${inFlightPromises.size} job(s) still in flight.`
      );
    }
  }

  function start() {
    if (running) return;
    running = true;
    const loop = async () => {
      if (!running) return;
      await pollOnce();
      if (running) {
        timer = setTimeout(loop, pollIntervalMs);
        timer.unref?.();
      }
    };
    timer = setTimeout(loop, 400);
    timer.unref?.();
  }

  function stop() {
    running = false;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  async function getCommentaryForMatch(matchId, { cycleId = null, sinceSeq = 0 } = {}) {
    const params = [matchId, sinceSeq];
    let cycleClause = "";
    if (cycleId != null) {
      cycleClause = "AND cycle_id = ?";
      params.push(cycleId);
    }
    const [rows] = await pool.execute(
      `SELECT match_id, cycle_id, innings, ball_seq, status, commentary_text, updated_at
       FROM commentary_jobs
       WHERE match_id = ? AND ball_seq > ? ${cycleClause}
       ORDER BY ball_seq ASC`,
      params
    );

    return rows.map((row) => ({
      type: "commentary",
      matchId: row.match_id,
      cycleId: Number(row.cycle_id),
      innings: Number(row.innings),
      seq: Number(row.ball_seq),
      status: row.status,
      text: row.commentary_text || null,
      source: "ai",
      updatedAt:
        row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
    }));
  }

  return {
    start,
    stop,
    pollOnce,
    drain,
    getCommentaryForMatch,
  };
}
