export const VALID_BUCKETS = ["0-5", "6-10", "11+"];

export function classifyRunBucket(runs) {
  const r = Number(runs) || 0;
  if (r <= 5) return "0-5";
  if (r <= 10) return "6-10";
  return "11+";
}

/**
 * Scoring rules:
 * - Exact match: 10 points
 * - Adjacent bucket (0-5 <-> 6-10, 6-10 <-> 11+): 3 points
 * - 0-5 and 11+ are NOT adjacent: 0 points
 */
export function calculatePredictionPoints(predictedBucket, actualBucket) {
  if (predictedBucket === actualBucket) return 10;
  const idxA = VALID_BUCKETS.indexOf(predictedBucket);
  const idxB = VALID_BUCKETS.indexOf(actualBucket);
  if (idxA === -1 || idxB === -1) return 0;
  return Math.abs(idxA - idxB) === 1 ? 3 : 0;
}

function parseStateJson(value) {
  if (!value) return null;
  return typeof value === "string" ? JSON.parse(value) : value;
}

export function createPredictionsService({ pool }) {
  async function getLeaderboard(matchId, { cycleId = null } = {}) {
    let targetCycleId = cycleId;
    let cycleNumber = null;

    if (targetCycleId == null) {
      const [stateRows] = await pool.execute(
        "SELECT current_cycle_id, state_json FROM match_state WHERE match_id = ? LIMIT 1",
        [matchId]
      );
      if (stateRows.length === 0) return null;
      targetCycleId = Number(stateRows[0].current_cycle_id);
      const state = parseStateJson(stateRows[0].state_json);
      cycleNumber = state?.cycleNumber ?? null;
    } else {
      const [cycleRows] = await pool.execute(
        "SELECT id, cycle_number FROM match_cycles WHERE id = ? AND match_id = ? LIMIT 1",
        [targetCycleId, matchId]
      );
      if (cycleRows.length === 0) {
        return { matchId, cycleId: Number(targetCycleId), cycleNumber: null, entries: [] };
      }
      cycleNumber = Number(cycleRows[0].cycle_number);
    }

    // Never expose email or private account fields.
    // Deterministic tie-breaking: totalPoints DESC, correctPredictions DESC, userId ASC.
    const [rows] = await pool.execute(
      `SELECT
         p.user_id AS userId,
         u.name AS name,
         COALESCE(SUM(CASE WHEN p.status = 'settled' THEN p.points ELSE 0 END), 0) AS totalPoints,
         COALESCE(SUM(CASE WHEN p.status = 'settled' AND p.points = 10 THEN 1 ELSE 0 END), 0) AS correctPredictions,
         COALESCE(SUM(CASE WHEN p.status = 'settled' THEN 1 ELSE 0 END), 0) AS settledPredictions
       FROM predictions p
       INNER JOIN users u ON u.id = p.user_id
       WHERE p.match_id = ? AND p.cycle_id = ? AND p.status = 'settled'
       GROUP BY p.user_id, u.name
       ORDER BY totalPoints DESC, correctPredictions DESC, p.user_id ASC`,
      [matchId, targetCycleId]
    );

    const entries = rows.map((row, index) => ({
      rank: index + 1,
      userId: Number(row.userId),
      name: row.name,
      totalPoints: Number(row.totalPoints),
      correctPredictions: Number(row.correctPredictions),
      settledPredictions: Number(row.settledPredictions),
    }));

    return {
      matchId,
      cycleId: Number(targetCycleId),
      cycleNumber,
      entries,
    };
  }

  async function getPredictionAvailability(matchId) {
    const [stateRows] = await pool.execute(
      "SELECT current_cycle_id, state_json FROM match_state WHERE match_id = ? LIMIT 1",
      [matchId]
    );
    if (stateRows.length === 0) return null;

    const state = parseStateJson(stateRows[0].state_json);
    const activeInnings = state.innings[state.currentInnings];
    const maxOvers = Number(state.oversPerInnings || 20);
    const completedOvers = activeInnings ? Math.floor(activeInnings.legalBalls / 6) : 0;

    // Determine if the current over has already started (including illegal deliveries!).
    const [startedRows] = await pool.execute(
      `SELECT COUNT(*) AS cnt
       FROM deliveries
       WHERE match_id = ? AND cycle_id = ? AND innings = ? AND over_number = ?`,
      [matchId, state.cycleId, state.currentInnings, completedOvers]
    );
    const currentOverStarted = Number(startedRows[0]?.cnt || 0) > 0;

    // Offer the next unstarted over while the current over is running.
    const nextOver1Indexed = currentOverStarted ? completedOvers + 2 : completedOvers + 1;
    const isAvailable =
      state.status === "live" &&
      activeInnings &&
      !activeInnings.isCompleted &&
      nextOver1Indexed <= maxOvers;

    return {
      matchId,
      cycleId: Number(state.cycleId),
      cycleNumber: Number(state.cycleNumber),
      innings: Number(state.currentInnings),
      maxOvers,
      currentOver: completedOvers + 1,
      currentOverStarted,
      predictableOver: isAvailable ? nextOver1Indexed : null,
      isAvailable,
      buckets: VALID_BUCKETS,
      scoring: { exact: 10, adjacent: 3, miss: 0 },
    };
  }

  async function getUserPredictions(matchId, userId, { cycleId = null } = {}) {
    let targetCycleId = cycleId;
    if (targetCycleId == null) {
      const [stateRows] = await pool.execute(
        "SELECT current_cycle_id FROM match_state WHERE match_id = ? LIMIT 1",
        [matchId]
      );
      if (stateRows.length === 0) return null;
      targetCycleId = Number(stateRows[0].current_cycle_id);
    }

    const [rows] = await pool.execute(
      `SELECT id, match_id, cycle_id, innings, over_number, bucket, status,
              actual_runs, actual_bucket, is_shortened_over, points, settled_at, created_at
       FROM predictions
       WHERE match_id = ? AND cycle_id = ? AND user_id = ?
       ORDER BY innings ASC, over_number ASC`,
      [matchId, targetCycleId, userId]
    );

    return rows.map((row) => ({
      id: Number(row.id),
      matchId: row.match_id,
      cycleId: Number(row.cycle_id),
      innings: Number(row.innings),
      over: Number(row.over_number),
      bucket: row.bucket,
      status: row.status,
      actualRuns: row.actual_runs != null ? Number(row.actual_runs) : null,
      actualBucket: row.actual_bucket || null,
      isShortenedOver: Boolean(row.is_shortened_over),
      points: row.points != null ? Number(row.points) : null,
      settledAt: row.settled_at instanceof Date ? row.settled_at.toISOString() : row.settled_at,
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    }));
  }

  async function submitPrediction({
    matchId,
    userId,
    innings,
    over,
    bucket,
    cycleId = undefined,
  }) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // Lock the same authoritative match_state row used by delivery generation!
      const [stateRows] = await conn.execute(
        "SELECT current_cycle_id, state_json FROM match_state WHERE match_id = ? FOR UPDATE",
        [matchId]
      );

      if (stateRows.length === 0) {
        await conn.rollback();
        return { ok: false, status: 404, code: "MATCH_NOT_FOUND", error: `Match "${matchId}" not found.` };
      }

      const state = parseStateJson(stateRows[0].state_json);
      const activeCycleId = Number(state.cycleId);

      // Optional stale-cycle check for browser submissions.
      if (cycleId !== undefined && cycleId !== null && Number(cycleId) !== activeCycleId) {
        await conn.rollback();
        return {
          ok: false,
          status: 409,
          code: "STALE_CYCLE",
          error: "This match cycle has changed. Please refresh and predict for the active cycle.",
        };
      }

      if (state.status === "completed") {
        await conn.rollback();
        return {
          ok: false,
          status: 409,
          code: "MATCH_COMPLETED",
          error: "This match cycle has completed. Wait for the next cycle to place predictions.",
        };
      }

      const maxOvers = Number(state.oversPerInnings || 20);
      if (!Number.isInteger(innings) || (innings !== 1 && innings !== 2)) {
        await conn.rollback();
        return {
          ok: false,
          status: 400,
          code: "INVALID_INNINGS",
          error: "innings must be 1 or 2.",
        };
      }

      if (!Number.isInteger(over) || over < 1 || over > maxOvers) {
        await conn.rollback();
        return {
          ok: false,
          status: 400,
          code: "INVALID_OVER",
          error: `over must be an integer between 1 and ${maxOvers}.`,
        };
      }

      if (!VALID_BUCKETS.includes(bucket)) {
        await conn.rollback();
        return {
          ok: false,
          status: 400,
          code: "INVALID_BUCKET",
          error: 'bucket must be one of "0-5", "6-10", or "11+".',
        };
      }

      if (innings < state.currentInnings) {
        await conn.rollback();
        return {
          ok: false,
          status: 409,
          code: "INNINGS_COMPLETED",
          error: `Innings ${innings} has already completed.`,
        };
      }

      // Lock at the first delivery of that over (including wides/no-balls!).
      // API over is 1-indexed; deliveries.over_number is 0-indexed.
      const internalOverNumber = over - 1;
      const [startedRows] = await conn.execute(
        `SELECT id FROM deliveries
         WHERE match_id = ? AND cycle_id = ? AND innings = ? AND over_number = ?
         LIMIT 1`,
        [matchId, activeCycleId, innings, internalOverNumber]
      );

      if (startedRows.length > 0) {
        await conn.rollback();
        return {
          ok: false,
          status: 409,
          code: "OVER_LOCKED",
          error: `Predictions for innings ${innings}, over ${over} are locked because the over has already started.`,
        };
      }

      const [insertRes] = await conn.execute(
        `INSERT INTO predictions (match_id, cycle_id, user_id, innings, over_number, bucket, status)
         VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
        [matchId, activeCycleId, userId, innings, internalOverNumber + 1, bucket]
      );

      await conn.commit();

      return {
        ok: true,
        prediction: {
          id: Number(insertRes.insertId),
          matchId,
          cycleId: activeCycleId,
          cycleNumber: Number(state.cycleNumber),
          innings,
          over,
          bucket,
          status: "pending",
          actualRuns: null,
          actualBucket: null,
          isShortenedOver: false,
          points: null,
        },
      };
    } catch (err) {
      await conn.rollback();
      if (err?.code === "ER_DUP_ENTRY") {
        return {
          ok: false,
          status: 409,
          code: "DUPLICATE_PREDICTION",
          error: `You have already predicted innings ${innings}, over ${over} for this cycle.`,
        };
      }
      throw err;
    } finally {
      conn.release();
    }
  }

  /**
   * Settles a single completed/shortened over transactionally, exactly once.
   */
  async function settleOverInTransaction(
    conn,
    { matchId, cycleId, innings, over1Indexed, isShortenedOver = false }
  ) {
    const internalOverNumber = over1Indexed - 1;
    const [pendingRows] = await conn.execute(
      `SELECT id, user_id, bucket FROM predictions
       WHERE match_id = ? AND cycle_id = ? AND innings = ? AND over_number = ? AND status = 'pending'
       FOR UPDATE`,
      [matchId, cycleId, innings, over1Indexed]
    );

    if (pendingRows.length === 0) {
      return [];
    }

    const [sumRows] = await conn.execute(
      `SELECT COALESCE(SUM(total_runs), 0) AS totalRuns
       FROM deliveries
       WHERE match_id = ? AND cycle_id = ? AND innings = ? AND over_number = ?`,
      [matchId, cycleId, innings, internalOverNumber]
    );

    const actualRuns = Number(sumRows[0]?.totalRuns || 0);
    const actualBucket = classifyRunBucket(actualRuns);
    const settledEvents = [];

    for (const row of pendingRows) {
      const points = calculatePredictionPoints(row.bucket, actualBucket);
      const [updateRes] = await conn.execute(
        `UPDATE predictions
         SET status = 'settled', actual_runs = ?, actual_bucket = ?, is_shortened_over = ?,
             points = ?, settled_at = CURRENT_TIMESTAMP(3)
         WHERE id = ? AND status = 'pending'`,
        [actualRuns, actualBucket, isShortenedOver ? 1 : 0, points, row.id]
      );

      if (updateRes.affectedRows > 0) {
        settledEvents.push({
          type: "prediction_settled",
          matchId,
          cycleId: Number(cycleId),
          innings: Number(innings),
          over: Number(over1Indexed),
          userId: Number(row.user_id),
          bucket: row.bucket,
          actualRuns,
          actualBucket,
          isShortenedOver: Boolean(isShortenedOver),
          points,
        });
      }
    }

    return settledEvents;
  }

  /**
   * Voids predictions for overs that never began when an innings ends.
   */
  async function voidUnplayedOversInTransaction(conn, { matchId, cycleId, innings, afterOver1Indexed }) {
    const [res] = await conn.execute(
      `UPDATE predictions
       SET status = 'void', points = 0, settled_at = CURRENT_TIMESTAMP(3)
       WHERE match_id = ? AND cycle_id = ? AND innings = ? AND over_number > ? AND status = 'pending'`,
      [matchId, cycleId, innings, afterOver1Indexed]
    );
    return Number(res.affectedRows || 0);
  }

  /**
   * Recovers any pending settlements after a backend restart.
   */
  async function recoverPendingSettlements(matchId) {
    const conn = await pool.getConnection();
    let settledEvents = [];
    try {
      await conn.beginTransaction();
      const [pendingGroups] = await conn.execute(
        `SELECT DISTINCT cycle_id, innings, over_number
         FROM predictions
         WHERE match_id = ? AND status = 'pending'
         ORDER BY cycle_id ASC, innings ASC, over_number ASC`,
        [matchId]
      );

      for (const grp of pendingGroups) {
        const cycleId = Number(grp.cycle_id);
        const innings = Number(grp.innings);
        const over1Indexed = Number(grp.over_number);
        const internalOver = over1Indexed - 1;

        const [innStats] = await conn.execute(
          `SELECT
             SUM(CASE WHEN over_number = ? AND is_legal_ball = 1 THEN 1 ELSE 0 END) AS overLegalBalls,
             SUM(CASE WHEN over_number = ? THEN 1 ELSE 0 END) AS overTotalBalls,
             MAX(over_number) AS maxPlayedOver
           FROM deliveries
           WHERE match_id = ? AND cycle_id = ? AND innings = ?`,
          [internalOver, internalOver, matchId, cycleId, innings]
        );

        const [cycleRows] = await conn.execute(
          "SELECT status FROM match_cycles WHERE id = ? LIMIT 1",
          [cycleId]
        );
        const cycleCompleted = cycleRows[0]?.status === "completed";

        const overLegalBalls = Number(innStats[0]?.overLegalBalls || 0);
        const overTotalBalls = Number(innStats[0]?.overTotalBalls || 0);
        const maxPlayedOver = innStats[0]?.maxPlayedOver != null ? Number(innStats[0].maxPlayedOver) : -1;

        if (overLegalBalls >= 6) {
          const events = await settleOverInTransaction(conn, {
            matchId,
            cycleId,
            innings,
            over1Indexed,
            isShortenedOver: false,
          });
          settledEvents = settledEvents.concat(events);
        } else if (cycleCompleted && overTotalBalls > 0) {
          const events = await settleOverInTransaction(conn, {
            matchId,
            cycleId,
            innings,
            over1Indexed,
            isShortenedOver: true,
          });
          settledEvents = settledEvents.concat(events);
        } else if (cycleCompleted && overTotalBalls === 0 && internalOver > maxPlayedOver) {
          await voidUnplayedOversInTransaction(conn, {
            matchId,
            cycleId,
            innings,
            afterOver1Indexed: maxPlayedOver + 1,
          });
        }
      }

      await conn.commit();
      return settledEvents;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  return {
    getLeaderboard,
    getPredictionAvailability,
    getUserPredictions,
    submitPrediction,
    settleOverInTransaction,
    voidUnplayedOversInTransaction,
    recoverPendingSettlements,
  };
}
