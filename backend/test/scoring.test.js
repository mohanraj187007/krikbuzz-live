import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEMO_MATCH, DEMO_PLAYERS, DEMO_TEAMS } from "../src/cricket/demoData.js";
import {
  applyDelivery,
  buildPublicScoreState,
  calculateEconomy,
  calculateRequiredRunRate,
  calculateRunRate,
  calculateStrikeRate,
  createInitialMatchState,
  formatOvers,
} from "../src/cricket/scoringEngine.js";

function makeState({ oversPerInnings = 2 } = {}) {
  return createInitialMatchState({
    match: { ...DEMO_MATCH, oversPerInnings },
    teams: DEMO_TEAMS,
    players: DEMO_PLAYERS,
    cycleId: 1,
    cycleNumber: 1,
    battingFirstTeamId: DEMO_MATCH.teamAId,
    chasingTeamId: DEMO_MATCH.teamBId,
    lastSeq: 0,
  });
}

describe("Cricket scoring engine", () => {
  it("formats overs in cricket notation and handles zero balls safely", () => {
    assert.equal(formatOvers(0), "0.0");
    assert.equal(formatOvers(1), "0.1");
    assert.equal(formatOvers(6), "1.0");
    assert.equal(formatOvers(14), "2.2");

    assert.equal(calculateRunRate(0, 0), "0.00");
    assert.equal(calculateRunRate(14, 14), "6.00");
    assert.equal(calculateStrikeRate(0, 0), "0.00");
    assert.equal(calculateStrikeRate(12, 6), "200.00");
    assert.equal(calculateEconomy(0, 0), "0.00");
    assert.equal(calculateEconomy(12, 6), "12.00");
    assert.equal(calculateRequiredRunRate(100, 100, 60, 120), "0.00");
    assert.equal(calculateRequiredRunRate(100, 80, 120, 120), null);
  });

  it("applies normal runs, boundaries, and rotates strike on odd runs and end of over", () => {
    let state = makeState();
    const opener1 = state.innings[1].strikerId;
    const opener2 = state.innings[1].nonStrikerId;
    const bowler1 = state.innings[1].bowlerId;

    // Ball 1: single -> strike swaps
    let out = applyDelivery(state, { batterRuns: 1, extraType: "none" }, { seq: 1 });
    state = out.nextState;
    assert.equal(state.innings[1].runs, 1);
    assert.equal(state.innings[1].legalBalls, 1);
    assert.equal(state.innings[1].strikerId, opener2);
    assert.equal(state.innings[1].battingStats[opener1].runs, 1);
    assert.equal(state.innings[1].battingStats[opener1].balls, 1);

    // Ball 2: FOUR
    out = applyDelivery(state, { batterRuns: 4, extraType: "none" }, { seq: 2 });
    state = out.nextState;
    assert.equal(state.innings[1].runs, 5);
    assert.equal(state.innings[1].battingStats[opener2].fours, 1);
    assert.equal(state.innings[1].strikerId, opener2);

    // Ball 3: SIX
    out = applyDelivery(state, { batterRuns: 6, extraType: "none" }, { seq: 3 });
    state = out.nextState;
    assert.equal(state.innings[1].runs, 11);
    assert.equal(state.innings[1].battingStats[opener2].sixes, 1);

    // Balls 4-6: dots -> end of over swaps strike AND bowler
    for (let s = 4; s <= 6; s += 1) {
      state = applyDelivery(state, { batterRuns: 0, extraType: "none" }, { seq: s }).nextState;
    }

    assert.equal(state.innings[1].legalBalls, 6);
    assert.equal(state.innings[1].strikerId, opener1);
    assert.notEqual(state.innings[1].bowlerId, bowler1);
    assert.equal(buildPublicScoreState(state).score.overs, "1.0");
  });

  it("handles wides and no-balls without incrementing legal balls and enforces free-hit rule", () => {
    let state = makeState();
    const opener1 = state.innings[1].strikerId;

    // Wide
    state = applyDelivery(state, { extraType: "wide", extraRuns: 1 }, { seq: 1 }).nextState;
    assert.equal(state.innings[1].legalBalls, 0);
    assert.equal(state.innings[1].runs, 1);
    assert.equal(state.innings[1].extras.wides, 1);
    assert.equal(state.innings[1].battingStats[opener1].balls, 0);

    // No-ball -> sets free hit
    state = applyDelivery(state, { extraType: "noball", extraRuns: 1 }, { seq: 2 }).nextState;
    assert.equal(state.innings[1].legalBalls, 0);
    assert.equal(state.innings[1].runs, 2);
    assert.equal(state.innings[1].extras.noBalls, 1);
    assert.equal(state.innings[1].isFreeHit, true);

    // Bowled is rejected on free hit
    assert.throws(
      () => applyDelivery(state, { extraType: "none", isWicket: true, dismissalType: "bowled" }, { seq: 3 }),
      /free hit/i
    );

    // Legal dot clears free hit
    state = applyDelivery(state, { extraType: "none", batterRuns: 0 }, { seq: 3 }).nextState;
    assert.equal(state.innings[1].legalBalls, 1);
    assert.equal(state.innings[1].isFreeHit, false);
  });

  it("handles wickets, credits bowler correctly, and does not credit run_out to bowler", () => {
    let state = makeState();
    const bowler1 = state.innings[1].bowlerId;

    state = applyDelivery(
      state,
      { extraType: "none", isWicket: true, dismissalType: "bowled" },
      { seq: 1 }
    ).nextState;
    assert.equal(state.innings[1].wickets, 1);
    assert.equal(state.innings[1].bowlingStats[bowler1].wickets, 1);

    state = applyDelivery(
      state,
      { extraType: "none", isWicket: true, dismissalType: "run_out" },
      { seq: 2 }
    ).nextState;
    assert.equal(state.innings[1].wickets, 2);
    assert.equal(state.innings[1].bowlingStats[bowler1].wickets, 1);
  });

  it("transitions innings on over limit and detects chase victory, runs victory, and tie", () => {
    // 1-over innings for fast deterministic test
    let state = makeState({ oversPerInnings: 1 });
    let seq = 0;

    // Innings 1: 6 balls x 2 runs = 12/0
    for (let i = 0; i < 6; i += 1) {
      seq += 1;
      state = applyDelivery(state, { batterRuns: 2, extraType: "none" }, { seq }).nextState;
    }

    assert.equal(state.currentInnings, 2);
    assert.equal(state.innings[2].target, 13);

    // Chase victory: 6, 6, 1 = 13/0 in 3 balls
    const chaseState = (() => {
      let s = structuredClone(state);
      let cseq = seq;
      s = applyDelivery(s, { batterRuns: 6, extraType: "none" }, { seq: ++cseq }).nextState;
      s = applyDelivery(s, { batterRuns: 6, extraType: "none" }, { seq: ++cseq }).nextState;
      s = applyDelivery(s, { batterRuns: 1, extraType: "none" }, { seq: ++cseq }).nextState;
      return s;
    })();
    assert.equal(chaseState.status, "completed");
    assert.match(chaseState.resultText, /won by 10 wickets/i);

    // Tie: 6 balls x 2 runs = 12/0
    const tieState = (() => {
      let s = structuredClone(state);
      let tseq = seq;
      for (let i = 0; i < 6; i += 1) {
        s = applyDelivery(s, { batterRuns: 2, extraType: "none" }, { seq: ++tseq }).nextState;
      }
      return s;
    })();
    assert.equal(tieState.status, "completed");
    assert.equal(tieState.resultText, "Match tied");

    // Innings 1 win by runs: 6 dots
    const winByRunsState = (() => {
      let s = structuredClone(state);
      let rseq = seq;
      for (let i = 0; i < 6; i += 1) {
        s = applyDelivery(s, { batterRuns: 0, extraType: "none" }, { seq: ++rseq }).nextState;
      }
      return s;
    })();
    assert.equal(winByRunsState.status, "completed");
    assert.match(winByRunsState.resultText, /won by 12 runs/i);
  });
});
