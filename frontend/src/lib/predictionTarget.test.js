import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildPredictionTargetKey, shouldRefreshPredictionTarget } from "./predictionTarget.js";

describe("predictionTarget helper (live UI refresh)", () => {
  it("refreshes when a new over starts (including illegal wide/no-ball with legalBalls still 0 in over)", () => {
    const prev = { cycleId: 1, innings: 1, overNumber: 0, status: "live" };
    const wideStartingOver2 = {
      type: "ball",
      cycleId: 1,
      innings: 1,
      overNumber: 1,
      isLegalBall: false,
      state: { status: "live" },
    };
    assert.equal(shouldRefreshPredictionTarget(prev, wideStartingOver2), true);
  });

  it("does NOT needlessly refresh mid-over when over/innings/cycle/status are unchanged", () => {
    const prev = { cycleId: 1, innings: 1, overNumber: 1, status: "live" };
    const secondBallOfOver2 = {
      type: "ball",
      cycleId: 1,
      innings: 1,
      overNumber: 1,
      isLegalBall: true,
      state: { status: "live" },
    };
    assert.equal(shouldRefreshPredictionTarget(prev, secondBallOfOver2), false);
  });

  it("refreshes on innings change, cycle change, and match completion", () => {
    const prev = { cycleId: 1, innings: 1, overNumber: 19, status: "live" };
    assert.equal(
      shouldRefreshPredictionTarget(prev, {
        type: "ball",
        cycleId: 1,
        innings: 2,
        overNumber: 0,
        state: { status: "live" },
      }),
      true
    );
    assert.equal(
      shouldRefreshPredictionTarget(prev, {
        type: "ball",
        cycleId: 2,
        innings: 1,
        overNumber: 0,
        state: { status: "live" },
      }),
      true
    );
    assert.equal(
      shouldRefreshPredictionTarget(prev, {
        type: "ball",
        cycleId: 1,
        innings: 1,
        overNumber: 19,
        state: { status: "completed" },
      }),
      true
    );
  });

  it("builds stable target keys so selection is preserved only while target is unchanged", () => {
    assert.equal(
      buildPredictionTargetKey({ isAvailable: true, cycleId: 3, innings: 1, predictableOver: 3 }),
      "3:1:3"
    );
    assert.equal(
      buildPredictionTargetKey({ isAvailable: false, cycleId: 3, innings: 1, predictableOver: null }),
      ""
    );
  });
});
