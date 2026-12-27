import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { createChatService } from "../src/chat/chatService.js";
import { loadConfig } from "../src/config/env.js";
import { createMatchService } from "../src/cricket/matchService.js";
import { runMigrations } from "../src/db/migrate.js";
import { createPool } from "../src/db/pool.js";

const TEST_DB_NAME = "krikbuzz_live_test";
const baseConfig = loadConfig({ allowTestDefaults: true });
const testDb = { ...baseConfig.db, database: TEST_DB_NAME };

let pool;
let matchService;
let userA;
let userB;

before(async () => {
  await runMigrations({ databaseName: TEST_DB_NAME, dbConfig: testDb });
  pool = createPool(testDb);
  await pool.query("DELETE FROM chat_rate_events");
  await pool.query("DELETE FROM chat_messages");

  matchService = createMatchService({ pool });
  await matchService.seedDemoMatch();

  // Ensure two isolated test users exist.
  const [existing] = await pool.execute(
    "SELECT id, name, email FROM users WHERE email IN (?, ?)",
    ["rl_a@example.com", "rl_b@example.com"]
  );
  const byEmail = Object.fromEntries(existing.map((r) => [r.email, r]));

  if (!byEmail["rl_a@example.com"]) {
    const [res] = await pool.execute(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, NULL, 'fan')",
      ["Rate User A", "rl_a@example.com"]
    );
    userA = { id: Number(res.insertId), name: "Rate User A" };
  } else {
    userA = { id: Number(byEmail["rl_a@example.com"].id), name: byEmail["rl_a@example.com"].name };
  }

  if (!byEmail["rl_b@example.com"]) {
    const [res] = await pool.execute(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, NULL, 'fan')",
      ["Rate User B", "rl_b@example.com"]
    );
    userB = { id: Number(res.insertId), name: "Rate User B" };
  } else {
    userB = { id: Number(byEmail["rl_b@example.com"].id), name: byEmail["rl_b@example.com"].name };
  }
});

after(async () => {
  if (pool) await pool.end();
});

describe("Chat rolling-window rate limiter (timezone-safe)", () => {
  it("allows first 5 attempts, blocks 6th with retryAfterMs, isolates users, and recovers after window expiry", async () => {
    const windowMs = 350;
    const chatService = createChatService({
      pool,
      matchService,
      moderationService: {
        async moderateMessage() {
          return { status: "approved", category: "safe", reason: "ok" };
        },
      },
      rateLimitMaxAttempts: 5,
      rateLimitWindowMs: windowMs,
    });

    // First 5 attempts for User A succeed.
    for (let i = 1; i <= 5; i += 1) {
      const res = await chatService.postMessage({
        matchId: "demo",
        user: userA,
        rawText: `Message ${i}`,
      });
      assert.equal(res.ok, true, `Expected attempt ${i} to succeed`);
    }

    // 6th attempt inside the rolling window is blocked with accurate retryAfterMs.
    const blocked = await chatService.postMessage({
      matchId: "demo",
      user: userA,
      rawText: "Message 6 blocked",
    });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.status, 429);
    assert.equal(blocked.code, "CHAT_RATE_LIMITED");
    assert.ok(blocked.retryAfterMs > 0 && blocked.retryAfterMs <= windowMs);

    // User B is completely unaffected by User A's limit.
    const otherUser = await chatService.postMessage({
      matchId: "demo",
      user: userB,
      rawText: "Hello from User B",
    });
    assert.equal(otherUser.ok, true);

    // After the rolling window expires, User A can send again!
    await new Promise((r) => setTimeout(r, windowMs + 80));

    const recovered = await chatService.postMessage({
      matchId: "demo",
      user: userA,
      rawText: "Recovered after window",
    });
    assert.equal(recovered.ok, true);
  });
});
