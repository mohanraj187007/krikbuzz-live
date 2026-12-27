import { createGeminiClient } from "../src/ai/geminiClient.js";
import { createModerationService } from "../src/ai/moderationService.js";
import { loadConfig } from "../src/config/env.js";

function printDiagnostics(label, diag) {
  console.error(`[${label}] Sanitized diagnostic:`);
  console.error(`  stage: ${diag?.stage ?? "unknown"}`);
  console.error(`  httpStatus: ${diag?.httpStatus ?? "none"}`);
  console.error(`  providerCode: ${diag?.providerCode ?? "none"}`);
  console.error(`  quotaMetric: ${diag?.quotaMetric ?? "none"}`);
  console.error(`  isDailyQuota: ${Boolean(diag?.isDailyQuota)}`);
  console.error(`  retryAfterMs: ${diag?.retryAfterMs ?? "none"}`);
  console.error(`  message: ${diag?.redactedMessage ?? "none"}`);
}

async function main() {
  const config = loadConfig({ allowTestDefaults: true });

  console.log("Gemini smoke test configuration:");
  console.log(`  model: ${config.gemini.model}`);
  console.log(`  apiKeyPresent: ${Boolean(config.gemini.configured)}`);

  if (!config.gemini.configured) {
    console.error("FAILED: GEMINI_API_KEY is not set in backend/.env.");
    process.exitCode = 1;
    return;
  }

  const client = createGeminiClient(config.gemini);
  let lastModerationDiag = null;

  const moderation = createModerationService({
    geminiClient: client,
    onDiagnostic(diag) {
      lastModerationDiag = diag;
    },
  });

  const verdict = await moderation.moderateMessage("What a great six! Super match machi!");
  if (verdict.status === "unavailable") {
    console.error("Moderation smoke test UNAVAILABLE:", verdict.code, verdict.message);
    printDiagnostics("moderation", lastModerationDiag);
    // Avoid calling process.exit(1) directly on Windows libuv handles; let the loop drain cleanly.
    process.exitCode = 1;
    return;
  }

  console.log("Moderation smoke test OK:", {
    status: verdict.status,
    category: verdict.category,
  });

  try {
    const commentary = await client.generateText({
      systemInstruction: "Write one short cricket commentary sentence using only the given facts.",
      contents: "Over 1.2: R. Sharma hits FOUR off D. Chahar. Score 8/0.",
      maxOutputTokens: 50,
    });
    console.log("Commentary smoke test OK:", commentary);
  } catch (err) {
    console.error("Commentary smoke test FAILED:", err.code || err.name);
    printDiagnostics("commentary", err.diagnostic || { redactedMessage: err.message });
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("Real Gemini smoke test FAILED:", err?.code || err?.name || "ERROR");
  if (err?.diagnostic) {
    printDiagnostics("unexpected", err.diagnostic);
  }
  process.exitCode = 1;
});
