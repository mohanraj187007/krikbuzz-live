import assert from "node:assert/strict";
import http from "node:http";
import bcrypt from "bcryptjs";
import { after, before, describe, it } from "node:test";
import request from "supertest";
import WebSocket from "ws";
import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { createMatchService } from "../src/cricket/matchService.js";
import { runMigrations } from "../src/db/migrate.js";
import { createPool } from "../src/db/pool.js";
import { createWebSocketHub } from "../src/ws/hub.js";

const TEST_DB_NAME = "krikbuzz_live_test";
const baseConfig = loadConfig({ allowTestDefaults: true });
const testConfig = {
  ...baseConfig,
  nodeEnv: "test",
  db: { ...baseConfig.db, database: TEST_DB_NAME },
  jwt: {
    secret: baseConfig.jwt.secret || "test-jwt-secret-that-is-definitely-long-enough-12345",
    expiresIn: "1h",
    issuer: "krikbuzz-live",
  },
  google: { clientId: "", configured: false },
  frontendOrigin: "http://localhost:5173",
};

let pool;
let server;
let baseUrl;
let wsUrl;
let matchService;
let wsHub;
let fanToken;
let adminToken;

function connectWs(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const received = [];
    ws.on("message", (data) => {
      received.push(JSON.parse(data.toString()));
    });
    ws.once("open", () => resolve({ ws, received }));
    ws.once("error", reject);
  });
}

function waitForCount(received, targetCount, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const check = () => {
      if (received.length >= targetCount) return resolve();
      if (Date.now() - started > timeoutMs) {
        return reject(new Error(`Timed out waiting for ${targetCount} WS messages (got ${received.length})`));
      }
      setTimeout(check, 20);
    };
    check();
  });
}

before(async () => {
  await runMigrations({ databaseName: TEST_DB_NAME, dbConfig: testConfig.db });
  pool = createPool(testConfig.db);

  // Clean isolated test DB tables (users + match tables).
  await pool.query("DELETE FROM deliveries");
  await pool.query("DELETE FROM match_state");
  await pool.query("DELETE FROM match_cycles");
  await pool.query("DELETE FROM users");

  matchService = createMatchService({
    pool,
    onDeliveryCommitted(delivery) {
      wsHub?.broadcastDelivery(delivery);
    },
  });
  await matchService.seedDemoMatch();

  const app = createApp({ config: testConfig, pool, matchService, rateLimitMax: 200 });
  server = http.createServer(app);
  wsHub = createWebSocketHub({ server, matchService, path: "/ws" });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
  wsUrl = `ws://127.0.0.1:${port}/ws`;

  // Create fan + admin accounts in test DB.
  const fanRes = await request(baseUrl).post("/api/auth/signup").send({
    name: "Test Fan",
    email: "matchfan@example.com",
    password: "Password1",
  });
  fanToken = fanRes.body.token;

  const adminHash = await bcrypt.hash("AdminPass1", 10);
  await pool.execute(
    "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')",
    ["Test Admin", "matchadmin@example.com", adminHash]
  );
  const adminRes = await request(baseUrl).post("/api/auth/login").send({
    email: "matchadmin@example.com",
    password: "AdminPass1",
  });
  adminToken = adminRes.body.token;
});

after(async () => {
  if (matchService) await matchService.stopDemoSimulator();
  if (wsHub) await wsHub.close();
  if (server) await new Promise((resolve) => server.close(resolve));
  if (pool) await pool.end();
});

describe("Phase 2 Matches API & WebSocket", () => {
  it("GET /api/matches lists demo match and 404s on unknown match", async () => {
    const res = await request(baseUrl).get("/api/matches");
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.matches));
    const demo = res.body.matches.find((m) => m.id === "demo");
    assert.ok(demo);
    assert.equal(demo.isDemo, true);

    const missing = await request(baseUrl).get("/api/matches/does-not-exist");
    assert.equal(missing.status, 404);
  });

  it("POST /api/matches/demo/simulate enforces admin auth and blocks fans", async () => {
    const unauth = await request(baseUrl).post("/api/matches/demo/simulate").send({});
    assert.equal(unauth.status, 401);

    const fan = await request(baseUrl)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({});
    assert.equal(fan.status, 403);

    const admin = await request(baseUrl)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ event: { batterRuns: 4, extraType: "none" } });
    assert.equal(admin.status, 201);
    assert.equal(admin.body.delivery.type, "ball");
    assert.equal(admin.body.delivery.seq, 1);
    assert.equal(admin.body.delivery.batterRuns, 4);
  });

  it("GET /api/matches/demo/balls validates since and returns ordered replay", async () => {
    const bad = await request(baseUrl).get("/api/matches/demo/balls?since=-1");
    assert.equal(bad.status, 400);

    const badStr = await request(baseUrl).get("/api/matches/demo/balls?since=abc");
    assert.equal(badStr.status, 400);

    const missing = await request(baseUrl).get("/api/matches/unknown/balls?since=0");
    assert.equal(missing.status, 404);

    // Concurrent generation protection: 5 parallel deliveries must get unique sequential seqs.
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        matchService.generateDelivery("demo", { event: { batterRuns: 1, extraType: "none" } })
      )
    );
    const seqs = results.map((d) => d.seq).sort((a, b) => a - b);
    assert.deepEqual(seqs, [2, 3, 4, 5, 6]);

    const replay = await request(baseUrl).get("/api/matches/demo/balls?since=3");
    assert.equal(replay.status, 200);
    assert.deepEqual(
      replay.body.balls.map((b) => b.seq),
      [4, 5, 6]
    );
  });

  it("streams live WS deliveries and replays missed balls cleanly on reconnect", async () => {
    const client1 = await connectWs(`${wsUrl}?matchId=demo&since=4`);
    await waitForCount(client1.received, 2); // seq 5, 6 replayed
    assert.deepEqual(
      client1.received.map((m) => m.seq),
      [5, 6]
    );

    // Generate live delivery while connected (and during replay/live handoff).
    const d7 = await matchService.generateDelivery("demo", {
      event: { batterRuns: 6, extraType: "none" },
    });
    assert.equal(d7.seq, 7);

    await waitForCount(client1.received, 3);
    assert.equal(client1.received[2].seq, 7);
    assert.equal(client1.received[2].type, "ball");
    client1.ws.close();

    // Generate seq 8 while disconnected.
    const d8 = await matchService.generateDelivery("demo", {
      event: { batterRuns: 0, extraType: "none" },
    });
    assert.equal(d8.seq, 8);

    // Reconnect with since=7 and verify seq 8 is replayed without duplicates.
    const client2 = await connectWs(`${wsUrl}?matchId=demo&since=7`);
    await waitForCount(client2.received, 1);
    assert.equal(client2.received[0].seq, 8);
    client2.ws.close();
  });

  it("preserves monotonic seq continuity after matchService restart", async () => {
    const restartedService = createMatchService({ pool });
    await restartedService.seedDemoMatch();
    const next = await restartedService.generateDelivery("demo", {
      event: { batterRuns: 2, extraType: "none" },
    });
    assert.equal(next.seq, 9);
  });
});
