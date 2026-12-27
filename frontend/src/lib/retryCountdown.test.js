import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getRemainingSeconds, parseRetryAfterMsFromResponse } from "./retryCountdown.js";

describe("Chat retry countdown helpers", () => {
  it("extracts retryAfterMs from JSON body or Retry-After header", () => {
    assert.equal(parseRetryAfterMsFromResponse({ retryAfterMs: 14000 }, null), 14000);
    assert.equal(parseRetryAfterMsFromResponse({}, "14"), 14000);
    assert.equal(parseRetryAfterMsFromResponse({}, "0"), null);
    assert.equal(parseRetryAfterMsFromResponse({}, null), null);

    const now = 1_700_000_000_000;
    const futureDate = new Date(now + 12_000).toUTCString();
    assert.equal(parseRetryAfterMsFromResponse({}, futureDate, now), 12000);
  });

  it("computes remaining seconds from deadline and clamps cleanly at 0 on expiry", () => {
    const deadline = 100_000;
    assert.equal(getRemainingSeconds(deadline, 86_000), 14);
    assert.equal(getRemainingSeconds(deadline, 86_100), 14);
    assert.equal(getRemainingSeconds(deadline, 87_000), 13);
    assert.equal(getRemainingSeconds(deadline, 99_900), 1);
    assert.equal(getRemainingSeconds(deadline, 100_000), 0);
    assert.equal(getRemainingSeconds(deadline, 105_000), 0);
  });
});
