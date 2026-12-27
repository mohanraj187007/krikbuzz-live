import assert from "node:assert/strict";
import http from "node:http";
import WebSocket from "ws";
import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { createMatchService } from "../src/cricket/matchService.js";
import { runMigrations } from "../src/db/migrate.js";
import { createPool } from "../src/db/pool.js";
import { createWebSocketHub } from "../src/ws/hub.js";

const CLIENT_COUNT = 50;
const INITIAL_BALLS = 6;
const RECOVERY_BALLS = 4;
const DISCONNECT_COUNT = 10;
const TEST_DB_NAME = "krikbuzz_live_test";

function connectClient(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const seen = new Set();
    const events = [];
    const duplicates = [];

    ws.on("message", (raw) => {
      const receivedAt = Date.now();
      const msg = JSON.parse(raw.toString());
      if (msg.type !== "ball") return;
      if (seen.has(msg.seq)) {
        duplicates.push(msg.seq);
      } else {
        seen.add(msg.seq);
      }
      events.push({ seq: msg.seq, receivedAt });
    });

    ws.once("open", () => resolve({ ws, seen, events, duplicates }));
    ws.once("error", reject);
  });
}

function waitForSeq(client, targetSeq, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const tick = () => {
      if (client.seen.has(targetSeq)) return resolve();
      if (Date.now() - start > timeoutMs) {
        return reject(new Error(`Client timed out waiting for seq ${targetSeq}`));
      }
      setTimeout(tick, 15);
    };
    tick();
  });
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

async function main() {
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

  await runMigrations({ databaseName: TEST_DB_NAME, dbConfig: testConfig.db });
  const pool = createPool(testConfig.db);

  // Isolate test data strictly inside krikbuzz_live_test.
  await pool.query("DELETE FROM deliveries");
  await pool.query("DELETE FROM match_state");
  await pool.query("DELETE FROM match_cycles");

  const commitTimes = new Map();
  let wsHub = null;

  const matchService = createMatchService({
    pool,
    onDeliveryCommitted(delivery) {
      commitTimes.set(delivery.seq, Date.now());
      wsHub?.broadcastDelivery(delivery);
    },
  });
  await matchService.seedDemoMatch();

  const app = createApp({ config: testConfig, pool, matchService });
  const server = http.createServer(app);
  wsHub = createWebSocketHub({ server, matchService, path: "/ws" });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const wsUrl = `ws://127.0.0.1:${port}/ws`;

  const clients = [];
  const reconnectedClients = [];

  try {
    // 1. Connect all 50 clients subscribed to demo from seq 0.
    for (let i = 0; i < CLIENT_COUNT; i += 1) {
      clients.push(await connectClient(`${wsUrl}?matchId=demo&since=0`));
    }

    // 2. Generate initial burst of deliveries.
    const generatedSeqs = [];
    for (let i = 0; i < INITIAL_BALLS; i += 1) {
      const d = await matchService.generateDelivery("demo");
      generatedSeqs.push(d.seq);
    }

    const lastInitialSeq = generatedSeqs[generatedSeqs.length - 1];
    await Promise.all(clients.map((c) => waitForSeq(c, lastInitialSeq)));

    // Measure commit-to-receive latency on live deliveries across all 50 clients.
    const latencies = [];
    for (const c of clients) {
      for (const e of c.events) {
        const committedAt = commitTimes.get(e.seq);
        if (committedAt != null) {
          latencies.push(Math.max(0, e.receivedAt - committedAt));
        }
      }
    }

    // 3. Disconnect 10 clients, generate more balls, then reconnect with last seen seq.
    const disconnected = clients.slice(0, DISCONNECT_COUNT);
    const staying = clients.slice(DISCONNECT_COUNT);
    const resumeFrom = new Map();

    for (let i = 0; i < disconnected.length; i += 1) {
      const c = disconnected[i];
      resumeFrom.set(i, Math.max(...c.seen));
      c.ws.close();
    }

    for (let i = 0; i < RECOVERY_BALLS; i += 1) {
      const d = await matchService.generateDelivery("demo");
      generatedSeqs.push(d.seq);
    }

    const finalSeq = generatedSeqs[generatedSeqs.length - 1];
    await Promise.all(staying.map((c) => waitForSeq(c, finalSeq)));

    for (let i = 0; i < disconnected.length; i += 1) {
      const reconnected = await connectClient(`${wsUrl}?matchId=demo&since=${resumeFrom.get(i)}`);
      await waitForSeq(reconnected, finalSeq);
      // Merge reconnected events with earlier events for full continuity check.
      reconnectedClients.push({
        seen: new Set([...disconnected[i].seen, ...reconnected.seen]),
        duplicates: [...disconnected[i].duplicates, ...reconnected.duplicates],
        ws: reconnected.ws,
      });
    }

    const allChecked = [
      ...staying.map((c) => ({ seen: c.seen, duplicates: c.duplicates })),
      ...reconnectedClients,
    ];

    let missingCount = 0;
    let duplicateCount = 0;
    for (const c of allChecked) {
      duplicateCount += c.duplicates.length;
      for (const seq of generatedSeqs) {
        if (!c.seen.has(seq)) missingCount += 1;
      }
    }

    latencies.sort((a, b) => a - b);
    const minMs = latencies[0] ?? 0;
    const medianMs = percentile(latencies, 50);
    const p95Ms = percentile(latencies, 95);
    const maxMs = latencies[latencies.length - 1] ?? 0;

    console.log("=== 50-Client Localhost WebSocket Load Test ===");
    console.log(`Clients: ${CLIENT_COUNT} (${DISCONNECT_COUNT} disconnected & reconnected mid-test)`);
    console.log(`Deliveries generated: ${generatedSeqs.length}`);
    console.log(`Total live latency samples: ${latencies.length}`);
    console.log(`Commit-to-receive latency (ms): min=${minMs}, p50=${medianMs}, p95=${p95Ms}, max=${maxMs}`);
    console.log(`Missing events: ${missingCount}`);
    console.log(`Duplicate events: ${duplicateCount}`);
    console.log("Note: Localhost test results do NOT prove deployed network performance.");

    assert.equal(missingCount, 0, "Expected zero missing events across all 50 clients");
    assert.equal(duplicateCount, 0, "Expected zero duplicate events across all 50 clients");
  } finally {
    for (const c of clients) {
      if (c.ws.readyState === WebSocket.OPEN) c.ws.close();
    }
    for (const c of reconnectedClients) {
      if (c.ws.readyState === WebSocket.OPEN) c.ws.close();
    }
    await matchService.stopDemoSimulator();
    await wsHub.close();
    await new Promise((resolve) => server.close(resolve));
    await pool.end();
  }
}

main().catch((err) => {
  console.error("50-client WS load test failed:", err.message);
  process.exit(1);
});
