import http from "node:http";
import { createApp } from "./app.js";
import { createAskMatchService } from "./ai/askMatchService.js";
import { createCommentaryWorker } from "./ai/commentaryWorker.js";
import { createGeminiClient } from "./ai/geminiClient.js";
import { createModerationService } from "./ai/moderationService.js";
import { loadConfig } from "./config/env.js";
import { createChatService } from "./chat/chatService.js";
import { DEMO_MATCH_ID } from "./cricket/demoData.js";
import { createMatchService } from "./cricket/matchService.js";
import { createPredictionsService } from "./cricket/predictionsService.js";
import { createPool } from "./db/pool.js";
import { createWebSocketHub } from "./ws/hub.js";

const config = loadConfig();
const pool = createPool(config.db);

let wsHub = null;

// Single shared Gemini client within the provider RPM quota, reserving half
// of the budget for interactive chat moderation & Ask the Match so background
// ball commentary can never starve fan chat.
const geminiClient = createGeminiClient(config.gemini);
const moderationService = createModerationService({
  geminiClient,
  onDiagnostic(diag) {
    const cap = diag?.capacity;
    const capText = cap
      ? `usedRpm=${cap.usedRpm}/${cap.maxRpm} (interactive=${cap.usedInteractiveRpm}, background=${cap.usedBackgroundRpm}, reserved=${cap.reservedInteractiveRpm}, activeBg=${cap.activeBackground}, activeInt=${cap.activeInteractive}, cooldownMs=${cap.cooldownRemainingMs})`
      : "capacity=unknown";
    console.warn(
      `[moderation] stage=${diag?.stage} status=${diag?.httpStatus ?? "none"} code=${diag?.providerCode ?? "none"} retryAfterMs=${diag?.retryAfterMs ?? "none"} ${capText} msg=${diag?.redactedMessage ?? ""}`
    );
  },
});
const predictionsService = createPredictionsService({ pool });

const tickIntervalMs = Number.parseInt(process.env.DEMO_TICK_MS || "3000", 10);
const matchService = createMatchService({
  pool,
  predictionsService,
  tickIntervalMs: Number.isInteger(tickIntervalMs) && tickIntervalMs >= 500 ? tickIntervalMs : 3000,
  onDeliveryCommitted(delivery) {
    wsHub?.broadcastDelivery(delivery);
  },
  async onSettlementCommitted(settledEvents, matchId, cycleId) {
    for (const ev of settledEvents) {
      wsHub?.broadcastEvent(matchId, ev);
    }
    try {
      const leaderboard = await predictionsService.getLeaderboard(matchId, { cycleId });
      if (leaderboard) {
        wsHub?.broadcastEvent(matchId, {
          type: "leaderboard_updated",
          matchId,
          cycleId,
          cycleNumber: leaderboard.cycleNumber,
          entries: leaderboard.entries,
        });
      }
    } catch (err) {
      console.error("Failed to broadcast leaderboard update:", err.message);
    }
  },
});

const commentaryWorker = createCommentaryWorker({
  pool,
  geminiClient,
  maxConcurrency: config.gemini.maxConcurrency,
  onCommentaryReady(commentaryEvent) {
    wsHub?.broadcastEvent(commentaryEvent.matchId, commentaryEvent);
  },
});

const chatService = createChatService({
  pool,
  moderationService,
  matchService,
  onChatApproved(message) {
    wsHub?.broadcastEvent(message.matchId, message);
  },
});

const askMatchService = createAskMatchService({
  pool,
  matchService,
  geminiClient,
});

const app = createApp({
  config,
  pool,
  matchService,
  predictionsService,
  chatService,
  commentaryWorker,
  askMatchService,
});

const server = http.createServer(app);
server.keepAliveTimeout = 120000;
server.headersTimeout = 121000;
wsHub = createWebSocketHub({ server, matchService, path: "/ws" });

const MEMORY_LOG_INTERVAL_MS = 5 * 60 * 1000;
const memoryLogTimer = setInterval(() => {
  console.log(`[memory] ${new Date().toISOString()}`, process.memoryUsage());
}, MEMORY_LOG_INTERVAL_MS);
memoryLogTimer.unref?.();

async function start() {
  await matchService.seedDemoMatch();
  // Recover any pending prediction settlements left over from before a restart.
  const recovered = await predictionsService.recoverPendingSettlements(DEMO_MATCH_ID);
  if (recovered.length > 0) {
    console.log(`Recovered ${recovered.length} pending prediction settlement(s).`);
  }

  matchService.startDemoSimulator();
  commentaryWorker.start();

  server.listen(config.port, () => {
    console.log(`Krikbuzz Live backend listening on http://localhost:${config.port}`);
    console.log(`WebSocket endpoint ready at ws://localhost:${config.port}/ws?matchId=demo&since=0`);
    if (!config.google.configured) {
      console.log(
        "Note: GOOGLE_CLIENT_ID is not set. Email/password auth is enabled; Google sign-in will return 503 until configured."
      );
    }
    if (!config.gemini.configured) {
      console.log(
        "Note: GEMINI_API_KEY is not set. Live scores and predictions work normally; AI commentary, chat moderation, and AI phrasing report unavailable honestly."
      );
    }
  });
}

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  clearInterval(memoryLogTimer);
  console.log(`Received ${signal}. Shutting down gracefully...`);
  try {
    commentaryWorker.stop();
    await matchService.stopDemoSimulator();
    await wsHub.close();
  } finally {
    server.close(async () => {
      try {
        await pool.end();
      } finally {
        process.exit(0);
      }
    });
  }
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

process.on("uncaughtException", (err) => {
  console.error(`[uncaughtException] ${new Date().toISOString()}`, err?.stack || err);
  process.exit(1);
});

process.on("unhandledRejection", (reason) => {
  console.error(`[unhandledRejection] ${new Date().toISOString()}`, reason?.stack || reason);
  process.exit(1);
});

start().catch((err) => {
  console.error("Failed to start Krikbuzz Live backend:", err.message);
  process.exit(1);
});
