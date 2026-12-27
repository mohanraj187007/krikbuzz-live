import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createGeminiClient, GeminiQuotaError } from "../src/ai/geminiClient.js";
import { createModerationService } from "../src/ai/moderationService.js";

describe("Fair Gemini scheduler & moderation resilience", () => {
  it("reserves interactive capacity so a background commentary backlog cannot starve chat moderation", async () => {
    const mockSdk = {
      models: {
        async generateContent({ config }) {
          if (config?.responseMimeType === "application/json") {
            return {
              text: JSON.stringify({
                allowed: true,
                category: "safe",
                reason: "Friendly team cheer.",
              }),
            };
          }
          return { text: "Single taken off the delivery." };
        },
      },
    };

    // Shared budget: 4 total RPM, 2 reserved for interactive moderation/Ask.
    const client = createGeminiClient(
      { model: "mock", maxRpm: 4, reservedInteractiveRpm: 2, timeoutMs: 2000 },
      { sdkClient: mockSdk }
    );
    const moderation = createModerationService({ geminiClient: client });

    // Background commentary can consume its 2 non-reserved slots...
    await client.generateText({ systemInstruction: "c", contents: "ball 1", priority: "background" });
    await client.generateText({ systemInstruction: "c", contents: "ball 2", priority: "background" });

    // ...and the 3rd background call MUST be stopped before touching reserved interactive slots.
    await assert.rejects(
      () =>
        client.generateText({ systemInstruction: "c", contents: "ball 3", priority: "background" }),
      (err) =>
        err instanceof GeminiQuotaError &&
        err.diagnostic?.providerCode === "BACKGROUND_BUDGET_RESERVED"
    );

    // Interactive chat moderation STILL succeeds using its reserved 2 slots!
    const verdict1 = await moderation.moderateMessage("csk");
    const verdict2 = await moderation.moderateMessage("go mumbai");
    assert.equal(verdict1.status, "approved");
    assert.equal(verdict2.status, "approved");
  });

  it("honors provider 429 Retry-After cooldown and returns accurate retry message without bypassing", async () => {
    let providerCalls = 0;
    const mockSdk = {
      models: {
        async generateContent() {
          providerCalls += 1;
          const err = new Error("Quota exceeded. Please retry in 25s.");
          err.status = 429;
          throw err;
        },
      },
    };

    const client = createGeminiClient({ model: "mock", maxRpm: 10 }, { sdkClient: mockSdk });
    let lastDiag = null;
    const moderation = createModerationService({
      geminiClient: client,
      onDiagnostic(d) {
        lastDiag = d;
      },
    });

    const first = await moderation.moderateMessage("csk");
    assert.equal(first.status, "unavailable");
    assert.equal(first.code, "MODERATION_UNAVAILABLE");
    assert.equal(lastDiag.httpStatus, 429);
    assert.match(first.message, /~25s/);
    assert.equal(providerCalls, 1);

    // Second call during cooldown fails fast locally — zero retry storm against provider!
    const second = await moderation.moderateMessage("csk");
    assert.equal(second.status, "unavailable");
    assert.equal(lastDiag.providerCode, "PROVIDER_COOLDOWN");
    assert.equal(providerCalls, 1);
  });

  it("handles provider 503 outage distinctly and stays fail-closed", async () => {
    const mockSdk = {
      models: {
        async generateContent() {
          const err = new Error("Service temporarily unavailable");
          err.status = 503;
          throw err;
        },
      },
    };

    const client = createGeminiClient({ model: "mock", maxRpm: 10 }, { sdkClient: mockSdk });
    let lastDiag = null;
    const moderation = createModerationService({
      geminiClient: client,
      onDiagnostic(d) {
        lastDiag = d;
      },
    });

    const verdict = await moderation.moderateMessage("csk");
    assert.equal(verdict.status, "unavailable");
    assert.equal(lastDiag.stage, "api_access");
    assert.equal(lastDiag.httpStatus, 503);
    assert.match(verdict.message, /temporarily unavailable/i);
  });

  it("pauses calls on daily quota (RPD) exhaustion without showing a misleading 30s countdown", async () => {
    let providerCalls = 0;
    const mockSdk = {
      models: {
        async generateContent() {
          providerCalls += 1;
          const err = new Error("Quota exceeded for GenerateRequestsPerDayPerProjectPerModel.");
          err.status = 429;
          throw err;
        },
      },
    };

    const client = createGeminiClient(
      { model: "mock", maxRpm: 15, maxRpd: 500 },
      { sdkClient: mockSdk }
    );
    const moderation = createModerationService({ geminiClient: client });

    const first = await moderation.moderateMessage("csk");
    assert.equal(first.status, "unavailable");
    assert.equal(first.code, "MODERATION_DAILY_QUOTA_EXHAUSTED");
    assert.equal(first.retryAfterMs, undefined);
    assert.match(first.message, /daily ai moderation quota/i);
    assert.equal(providerCalls, 1);

    // Subsequent call fails fast locally — zero retry storms.
    const second = await moderation.moderateMessage("go csk");
    assert.equal(second.code, "MODERATION_DAILY_QUOTA_EXHAUSTED");
    assert.equal(second.retryAfterMs, undefined);
    assert.equal(providerCalls, 1);
  });

  it("reserves daily RPD budget for interactive moderation over background commentary", async () => {
    const mockSdk = {
      models: {
        async generateContent({ config }) {
          if (config?.responseMimeType === "application/json") {
            return { text: JSON.stringify({ allowed: true, category: "safe", reason: "ok" }) };
          }
          return { text: "Single scored." };
        },
      },
    };

    const client = createGeminiClient(
      { model: "mock", maxRpm: 15, maxRpd: 4, reservedInteractiveRpm: 2, reservedInteractiveRpd: 2 },
      { sdkClient: mockSdk }
    );
    const moderation = createModerationService({ geminiClient: client });

    await client.generateText({ systemInstruction: "c", contents: "b1", priority: "background" });
    await client.generateText({ systemInstruction: "c", contents: "b2", priority: "background" });

    await assert.rejects(
      () => client.generateText({ systemInstruction: "c", contents: "b3", priority: "background" }),
      (err) =>
        err instanceof GeminiQuotaError &&
        err.diagnostic?.providerCode === "BACKGROUND_DAILY_BUDGET_RESERVED"
    );

    const m1 = await moderation.moderateMessage("csk");
    const m2 = await moderation.moderateMessage("mumbai");
    assert.equal(m1.status, "approved");
    assert.equal(m2.status, "approved");
  });

  it("detects daily quota exhaustion from nested provider details beyond 260-char message truncation", async () => {
    const mockSdk = {
      models: {
        async generateContent() {
          const padding = "x".repeat(320);
          const err = new Error(`Too many requests ${padding}`);
          err.status = 429;
          err.details = [
            {
              violations: [
                {
                  quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier",
                },
              ],
            },
          ];
          throw err;
        },
      },
    };

    const client = createGeminiClient(
      { model: "mock", maxRpm: 15, maxRpd: 500 },
      { sdkClient: mockSdk }
    );
    let lastDiag = null;
    const moderation = createModerationService({
      geminiClient: client,
      onDiagnostic(d) {
        lastDiag = d;
      },
    });

    const res = await moderation.moderateMessage("csk");
    assert.equal(res.code, "MODERATION_DAILY_QUOTA_EXHAUSTED");
    assert.equal(res.retryAfterMs, undefined);
    assert.equal(lastDiag.isDailyQuota, true);
    assert.equal(lastDiag.quotaMetric, "GenerateRequestsPerDayPerProjectPerModel-FreeTier");
  });
});
