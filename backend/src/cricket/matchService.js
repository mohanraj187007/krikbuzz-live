import crypto from "node:crypto";
import { DEMO_MATCH, DEMO_MATCH_ID, DEMO_PLAYERS, DEMO_TEAMS } from "./demoData.js";
import {
  applyDelivery,
  buildPublicScoreState,
  chooseNextDeliveryEvent,
  createInitialMatchState,
} from "./scoringEngine.js";

function parseJsonColumn(value) {
  if (value == null) return null;
  if (typeof value === "string") return JSON.parse(value);
  return value;
}

function formatDeliveryRow(row) {
  const state = parseJsonColumn(row.state_snapshot_json);
  const label =
    row.extra_type === "wide"
      ? "Wd"
      : row.extra_type === "noball"
        ? "Nb"
        : row.is_wicket
          ? "W"
          : row.batter_runs === 0
            ? "•"
            : String(row.batter_runs);

  return {
    type: "ball",
    matchId: row.match_id,
    cycleId: Number(row.cycle_id),
    cycleNumber: state?.cycleNumber ?? null,
    innings: Number(row.innings),
    seq: Number(row.seq),
    overNumber: Number(row.over_number),
    ballInOver: Number(row.ball_in_over),
    overDisplay: row.over_display,
    isLegalBall: Boolean(row.is_legal_ball),
    isFreeHit: Boolean(row.is_free_hit),
    battingTeamId: row.batting_team_id,
    bowlingTeamId: row.bowling_team_id,
    strikerId: row.striker_id,
    nonStrikerId: row.non_striker_id,
    bowlerId: row.bowler_id,
    batterRuns: Number(row.batter_runs),
    extraType: row.extra_type,
    extraRuns: Number(row.extra_runs),
    totalRuns: Number(row.total_runs),
    isWicket: Boolean(row.is_wicket),
    dismissalType: row.dismissal_type || null,
    dismissedPlayerId: row.dismissed_player_id || null,
    label,
    description: row.description,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    state,
  };
}

export function createMatchService({
  pool,
  predictionsService = null,
  onDeliveryCommitted = () => {},
  onSettlementCommitted = () => {},
  tickIntervalMs = 3000,
  leaseDurationMs = 10000,
  rng = Math.random,
}) {
  const instanceId = `sim-${process.pid}-${crypto.randomUUID().slice(0, 8)}`;
  let timer = null;
  let running = false;
  let inFlight = false;
  let completedPauseTicks = 0;

  async function seedDemoMatch() {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      for (const team of DEMO_TEAMS) {
        await conn.execute(
          `INSERT INTO teams (id, name, short_name, accent_color)
           VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE name = VALUES(name), short_name = VALUES(short_name), accent_color = VALUES(accent_color)`,
          [team.id, team.name, team.shortName, team.accentColor]
        );
      }

      for (const player of DEMO_PLAYERS) {
        await conn.execute(
          `INSERT INTO players (id, team_id, name, role, batting_order, can_bowl)
           VALUES (?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE name = VALUES(name), role = VALUES(role), batting_order = VALUES(batting_order), can_bowl = VALUES(can_bowl)`,
          [
            player.id,
            player.teamId,
            player.name,
            player.role,
            player.battingOrder,
            player.canBowl ? 1 : 0,
          ]
        );
      }

      await conn.execute(
        `INSERT INTO matches (id, title, format, overs_per_innings, team_a_id, team_b_id, is_demo)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE title = VALUES(title), format = VALUES(format), overs_per_innings = VALUES(overs_per_innings)`,
        [
          DEMO_MATCH.id,
          DEMO_MATCH.title,
          DEMO_MATCH.format,
          DEMO_MATCH.oversPerInnings,
          DEMO_MATCH.teamAId,
          DEMO_MATCH.teamBId,
          DEMO_MATCH.isDemo ? 1 : 0,
        ]
      );

      // Lock match_state row if it already exists — NEVER reset existing seq or deliveries.
      const [existingState] = await conn.execute(
        "SELECT match_id FROM match_state WHERE match_id = ? FOR UPDATE",
        [DEMO_MATCH_ID]
      );

      if (existingState.length === 0) {
        const [cycleRes] = await conn.execute(
          `INSERT INTO match_cycles (match_id, cycle_number, status, batting_first_team_id, chasing_team_id)
           VALUES (?, 1, 'live', ?, ?)`,
          [DEMO_MATCH_ID, DEMO_MATCH.teamAId, DEMO_MATCH.teamBId]
        );

        const initialState = createInitialMatchState({
          match: DEMO_MATCH,
          teams: DEMO_TEAMS,
          players: DEMO_PLAYERS,
          cycleId: cycleRes.insertId,
          cycleNumber: 1,
          battingFirstTeamId: DEMO_MATCH.teamAId,
          chasingTeamId: DEMO_MATCH.teamBId,
          lastSeq: 0,
        });

        await conn.execute(
          `INSERT INTO match_state (match_id, current_cycle_id, last_seq, status, state_json)
           VALUES (?, ?, 0, 'live', ?)`,
          [DEMO_MATCH_ID, cycleRes.insertId, JSON.stringify(initialState)]
        );
      }

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async function matchExists(matchId) {
    const [rows] = await pool.execute("SELECT id FROM matches WHERE id = ? LIMIT 1", [matchId]);
    return rows.length > 0;
  }

  async function listMatches() {
    const [rows] = await pool.execute(`
      SELECT
        m.id,
        m.title,
        m.format,
        m.overs_per_innings,
        m.is_demo,
        ms.current_cycle_id,
        ms.last_seq,
        ms.status,
        ms.state_json,
        ms.updated_at
      FROM matches m
      LEFT JOIN match_state ms ON ms.match_id = m.id
      ORDER BY m.is_demo DESC, m.id ASC
    `);

    return rows.map((row) => {
      const rawState = parseJsonColumn(row.state_json);
      const publicState = rawState ? buildPublicScoreState(rawState) : null;
      return {
        id: row.id,
        title: row.title,
        format: row.format,
        oversPerInnings: Number(row.overs_per_innings),
        isDemo: Boolean(row.is_demo),
        status: row.status || "live",
        cycleId: row.current_cycle_id != null ? Number(row.current_cycle_id) : null,
        cycleNumber: publicState?.cycleNumber ?? 1,
        lastSeq: Number(row.last_seq || 0),
        updatedAt:
          row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at || ""),
        score: publicState?.score ?? null,
        resultText: publicState?.resultText ?? null,
        teams: rawState ? Object.values(rawState.teams) : [],
      };
    });
  }

  async function getMatchSnapshot(matchId) {
    const [rows] = await pool.execute(
      `SELECT m.id, m.title, m.format, m.overs_per_innings, m.is_demo, ms.last_seq, ms.state_json
       FROM matches m
       INNER JOIN match_state ms ON ms.match_id = m.id
       WHERE m.id = ?
       LIMIT 1`,
      [matchId]
    );

    if (rows.length === 0) {
      return null;
    }

    const row = rows[0];
    const rawState = parseJsonColumn(row.state_json);
    return {
      matchId: row.id,
      lastSeq: Number(row.last_seq),
      state: buildPublicScoreState(rawState),
    };
  }

  async function getDeliveriesSince(matchId, since = 0) {
    const exists = await matchExists(matchId);
    if (!exists) {
      return null;
    }

    const [rows] = await pool.execute(
      `SELECT *
       FROM deliveries
       WHERE match_id = ? AND seq > ?
       ORDER BY seq ASC`,
      [matchId, since]
    );

    return rows.map(formatDeliveryRow);
  }

  async function startNewCycleInTransaction(conn, matchRow, prevState) {
    const nextCycleNumber = Number(prevState.cycleNumber || 0) + 1;
    // Alternate batting order each cycle for variety.
    const nextBattingFirst = prevState.chasingTeamId;
    const nextChasing = prevState.battingFirstTeamId;

    const [cycleRes] = await conn.execute(
      `INSERT INTO match_cycles (match_id, cycle_number, status, batting_first_team_id, chasing_team_id)
       VALUES (?, ?, 'live', ?, ?)`,
      [matchRow.id, nextCycleNumber, nextBattingFirst, nextChasing]
    );

    const [teamRows] = await conn.execute(
      "SELECT id, name, short_name AS shortName, accent_color AS accentColor FROM teams WHERE id IN (?, ?)",
      [matchRow.team_a_id, matchRow.team_b_id]
    );
    const [playerRows] = await conn.execute(
      `SELECT id, team_id AS teamId, name, role, batting_order AS battingOrder, can_bowl AS canBowl
       FROM players
       WHERE team_id IN (?, ?)
       ORDER BY team_id ASC, batting_order ASC`,
      [matchRow.team_a_id, matchRow.team_b_id]
    );

    const normalizedPlayers = playerRows.map((p) => ({
      ...p,
      canBowl: Boolean(p.canBowl),
    }));

    const nextState = createInitialMatchState({
      match: {
        id: matchRow.id,
        title: matchRow.title,
        format: matchRow.format,
        oversPerInnings: Number(matchRow.overs_per_innings),
        isDemo: Boolean(matchRow.is_demo),
      },
      teams: teamRows,
      players: normalizedPlayers,
      cycleId: cycleRes.insertId,
      cycleNumber: nextCycleNumber,
      battingFirstTeamId: nextBattingFirst,
      chasingTeamId: nextChasing,
      lastSeq: Number(prevState.lastSeq),
    });

    await conn.execute(
      `UPDATE match_state
       SET current_cycle_id = ?, status = 'live', state_json = ?
       WHERE match_id = ?`,
      [cycleRes.insertId, JSON.stringify(nextState), matchRow.id]
    );

    return nextState;
  }

  /**
   * Transactionally generates, persists, and commits a single delivery.
   * Broadcasts via onDeliveryCommitted ONLY after the MySQL transaction commits.
   */
  async function generateDelivery(matchId, { event = null, allowNewCycle = true } = {}) {
    const conn = await pool.getConnection();
    let committedDelivery = null;
    let settledEvents = [];
    let settledCycleId = null;

    try {
      await conn.beginTransaction();

      const [matchRows] = await conn.execute(
        "SELECT id, title, format, overs_per_innings, team_a_id, team_b_id, is_demo FROM matches WHERE id = ? LIMIT 1",
        [matchId]
      );

      if (matchRows.length === 0) {
        await conn.rollback();
        return null;
      }

      const matchRow = matchRows[0];

      // Row-level lock prevents concurrent scoring races across requests/processes.
      const [stateRows] = await conn.execute(
        "SELECT current_cycle_id, last_seq, status, state_json FROM match_state WHERE match_id = ? FOR UPDATE",
        [matchId]
      );

      if (stateRows.length === 0) {
        await conn.rollback();
        throw new Error(`Match state missing for match "${matchId}".`);
      }

      let currentState = parseJsonColumn(stateRows[0].state_json);
      const nextSeq = Number(stateRows[0].last_seq) + 1;

      if (currentState.status === "completed") {
        if (!allowNewCycle) {
          await conn.rollback();
          const err = new Error("Match cycle is already completed.");
          err.code = "MATCH_COMPLETED";
          throw err;
        }
        currentState = await startNewCycleInTransaction(conn, matchRow, currentState);
      }

      const chosenEvent = event || chooseNextDeliveryEvent(currentState, rng);
      const createdAt = new Date().toISOString();
      const { nextState, delivery } = applyDelivery(currentState, chosenEvent, {
        seq: nextSeq,
        createdAt,
      });

      await conn.execute(
        `INSERT INTO deliveries (
          match_id, cycle_id, innings, seq, over_number, ball_in_over, over_display,
          is_legal_ball, is_free_hit, batting_team_id, bowling_team_id,
          striker_id, non_striker_id, bowler_id,
          batter_runs, extra_type, extra_runs, total_runs,
          is_wicket, dismissal_type, dismissed_player_id,
          description, state_snapshot_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          delivery.matchId,
          delivery.cycleId,
          delivery.innings,
          delivery.seq,
          delivery.overNumber,
          delivery.ballInOver,
          delivery.overDisplay,
          delivery.isLegalBall ? 1 : 0,
          delivery.isFreeHit ? 1 : 0,
          delivery.battingTeamId,
          delivery.bowlingTeamId,
          delivery.strikerId,
          delivery.nonStrikerId,
          delivery.bowlerId,
          delivery.batterRuns,
          delivery.extraType,
          delivery.extraRuns,
          delivery.totalRuns,
          delivery.isWicket ? 1 : 0,
          delivery.dismissalType,
          delivery.dismissedPlayerId,
          delivery.description,
          JSON.stringify(delivery.state),
          new Date(createdAt),
        ]
      );

      await conn.execute(
        `UPDATE match_state
         SET current_cycle_id = ?, last_seq = ?, status = ?, state_json = ?
         WHERE match_id = ?`,
        [
          nextState.cycleId,
          nextSeq,
          nextState.status,
          JSON.stringify(nextState),
          matchId,
        ]
      );

      if (nextState.status === "completed") {
        await conn.execute(
          `UPDATE match_cycles
           SET status = 'completed', winner_team_id = ?, result_text = ?, completed_at = CURRENT_TIMESTAMP(3)
           WHERE id = ?`,
          [nextState.winnerTeamId, nextState.resultText, nextState.cycleId]
        );
      }

      // Phase 3: Transactional outbox job for async Gemini commentary (never blocks ball broadcast).
      const strikerName = currentState.playersById[delivery.strikerId]?.name || delivery.strikerId;
      const bowlerName = currentState.playersById[delivery.bowlerId]?.name || delivery.bowlerId;
      const commentaryPayload = {
        overDisplay: delivery.overDisplay,
        innings: delivery.innings,
        strikerName,
        bowlerName,
        batterRuns: delivery.batterRuns,
        extraType: delivery.extraType,
        extraRuns: delivery.extraRuns,
        totalRuns: delivery.totalRuns,
        isWicket: delivery.isWicket,
        dismissalType: delivery.dismissalType,
        isFreeHit: delivery.isFreeHit,
        scoreAfterBall: delivery.state?.score?.runs ?? 0,
        wicketsAfterBall: delivery.state?.score?.wickets ?? 0,
        description: delivery.description,
      };
      await conn.execute(
        `INSERT IGNORE INTO commentary_jobs (match_id, cycle_id, innings, ball_seq, payload_json, status, next_retry_at)
         VALUES (?, ?, ?, ?, ?, 'pending', ?)`,
        [
          delivery.matchId,
          delivery.cycleId,
          delivery.innings,
          delivery.seq,
          JSON.stringify(commentaryPayload),
          new Date(),
        ]
      );

      // Phase 3: Settle completed / shortened overs and void unstarted overs transactionally.
      if (predictionsService) {
        const playedInnings = delivery.innings;
        const playedOver1Indexed = delivery.overNumber + 1;
        const inningsStateAfter = nextState.innings[playedInnings];
        const inningsJustEnded = Boolean(inningsStateAfter?.isCompleted);
        const overLegalBallsRes = await conn.execute(
          `SELECT COUNT(*) AS cnt FROM deliveries
           WHERE match_id = ? AND cycle_id = ? AND innings = ? AND over_number = ? AND is_legal_ball = 1`,
          [matchId, delivery.cycleId, playedInnings, delivery.overNumber]
        );
        const overLegalBalls = Number(overLegalBallsRes[0][0]?.cnt || 0);

        if (overLegalBalls >= 6) {
          const ev = await predictionsService.settleOverInTransaction(conn, {
            matchId,
            cycleId: delivery.cycleId,
            innings: playedInnings,
            over1Indexed: playedOver1Indexed,
            isShortenedOver: false,
          });
          settledEvents = settledEvents.concat(ev);
          settledCycleId = delivery.cycleId;
        } else if (inningsJustEnded) {
          const ev = await predictionsService.settleOverInTransaction(conn, {
            matchId,
            cycleId: delivery.cycleId,
            innings: playedInnings,
            over1Indexed: playedOver1Indexed,
            isShortenedOver: true,
          });
          settledEvents = settledEvents.concat(ev);
          settledCycleId = delivery.cycleId;
        }

        if (inningsJustEnded) {
          await predictionsService.voidUnplayedOversInTransaction(conn, {
            matchId,
            cycleId: delivery.cycleId,
            innings: playedInnings,
            afterOver1Indexed: playedOver1Indexed,
          });
        }
      }

      await conn.commit();
      committedDelivery = delivery;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    if (committedDelivery) {
      onDeliveryCommitted(committedDelivery);
    }
    if (settledEvents.length > 0 && settledCycleId != null) {
      onSettlementCommitted(settledEvents, matchId, settledCycleId);
    }

    return committedDelivery;
  }

  async function tryAcquireLease(matchId) {
    const expiresAt = new Date(Date.now() + leaseDurationMs);
    const [result] = await pool.execute(
      `UPDATE match_state
       SET lease_owner = ?, lease_expires_at = ?
       WHERE match_id = ?
         AND (lease_owner IS NULL OR lease_owner = ? OR lease_expires_at IS NULL OR lease_expires_at < NOW(3))`,
      [instanceId, expiresAt, matchId, instanceId]
    );
    return result.affectedRows > 0;
  }

  async function releaseLease(matchId) {
    try {
      await pool.execute(
        "UPDATE match_state SET lease_owner = NULL, lease_expires_at = NULL WHERE match_id = ? AND lease_owner = ?",
        [matchId, instanceId]
      );
    } catch {
      // Ignore shutdown release errors.
    }
  }

  async function runSimulatorTick() {
    if (!running || inFlight) return;
    inFlight = true;
    try {
      const hasLease = await tryAcquireLease(DEMO_MATCH_ID);
      if (!hasLease) return;

      const snapshot = await getMatchSnapshot(DEMO_MATCH_ID);
      if (snapshot?.state?.status === "completed" && completedPauseTicks < 1) {
        // Keep the completed result visible for one interval before starting the next cycle.
        completedPauseTicks += 1;
        return;
      }

      completedPauseTicks = 0;
      await generateDelivery(DEMO_MATCH_ID, { allowNewCycle: true });
    } catch (err) {
      console.error("Demo simulator tick failed:", err.message);
    } finally {
      inFlight = false;
      if (running) {
        timer = setTimeout(runSimulatorTick, tickIntervalMs);
        timer.unref?.();
      }
    }
  }

  function startDemoSimulator() {
    if (running) return;
    running = true;
    timer = setTimeout(runSimulatorTick, tickIntervalMs);
    timer.unref?.();
  }

  async function stopDemoSimulator() {
    running = false;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    await releaseLease(DEMO_MATCH_ID);
  }

  return {
    instanceId,
    seedDemoMatch,
    matchExists,
    listMatches,
    getMatchSnapshot,
    getDeliveriesSince,
    generateDelivery,
    startDemoSimulator,
    stopDemoSimulator,
  };
}
