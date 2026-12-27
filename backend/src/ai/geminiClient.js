import { GoogleGenAI, Type } from "@google/genai";

export { Type };

export class GeminiUnavailableError extends Error {
  constructor(
    message = "Gemini AI is currently unavailable.",
    code = "AI_UNAVAILABLE",
    diagnostic = null
  ) {
    super(message);
    this.name = "GeminiUnavailableError";
    this.code = code;
    this.diagnostic = diagnostic;
  }
}

export class GeminiQuotaError extends Error {
  constructor(message = "Gemini request budget or quota exceeded.", diagnostic = null) {
    super(message);
    this.name = "GeminiQuotaError";
    this.code = "AI_QUOTA_EXCEEDED";
    this.diagnostic = diagnostic;
  }
}

export function redactErrorMessage(rawMessage, apiKey = "") {
  let msg = typeof rawMessage === "string" ? rawMessage : String(rawMessage || "Unknown error");
  if (apiKey && apiKey.length >= 6) {
    msg = msg.split(apiKey).join("[redacted-key]");
  }
  msg = msg.replace(/AIza[0-9A-Za-z_-]{10,}/g, "[redacted-key]");
  msg = msg.replace(/([?&]key=)[^&\s"']+/gi, "$1[redacted]");
  msg = msg.replace(/Bearer\s+[^\s"']+/gi, "Bearer [redacted]");
  msg = msg.replace(/https?:\/\/[^\s"']+/gi, "[url-redacted]");
  return msg.replace(/\s+/g, " ").trim().slice(0, 260);
}

function parseRetryAfterMs(err, redactedMessage) {
  const headerVal =
    err?.response?.headers?.get?.("retry-after") ??
    err?.response?.headers?.["retry-after"] ??
    err?.headers?.["retry-after"];

  if (headerVal != null && headerVal !== "") {
    const secs = Number(headerVal);
    if (Number.isFinite(secs) && secs > 0) {
      return Math.min(5 * 60_000, Math.ceil(secs * 1000));
    }
    const dateMs = Date.parse(String(headerVal));
    if (Number.isFinite(dateMs) && dateMs > Date.now()) {
      return Math.min(5 * 60_000, dateMs - Date.now());
    }
  }

  const match = String(redactedMessage || "").match(/retry\s+(?:in|after)\s+(\d+(?:\.\d+)?)\s*s/i);
  if (match) {
    return Math.min(5 * 60_000, Math.ceil(Number(match[1]) * 1000));
  }

  return null;
}

function extractProviderDiagnostics(err, stage, apiKey) {
  const httpStatus =
    typeof err?.status === "number"
      ? err.status
      : typeof err?.statusCode === "number"
        ? err.statusCode
        : typeof err?.response?.status === "number"
          ? err.response.status
          : null;

  const providerCode =
    (typeof err?.code === "string" && err.code) ||
    (typeof err?.error?.status === "string" && err.error.status) ||
    (typeof err?.errorCode === "string" && err.errorCode) ||
    (typeof err?.name === "string" && err.name !== "Error" ? err.name : null);

  const rawQuotaText = stringifyProviderQuotaHints(err);
  const redactedMessage = redactErrorMessage(err?.message || err, apiKey);
  const redactedQuotaHints = redactErrorMessage(rawQuotaText, apiKey);
  const retryAfterMs = parseRetryAfterMs(err, rawQuotaText);
  const isDailyQuota = isDailyQuotaMessage(rawQuotaText);

  // Preserve safe, sanitized quota classification hints (never keys/URLs/headers).
  const quotaMatch = rawQuotaText.match(
    /(Generate[A-Za-z0-9_]*Per(?:Day|Minute)[A-Za-z0-9_-]*)/i
  );

  return {
    stage,
    httpStatus,
    providerCode,
    quotaMetric: quotaMatch ? quotaMatch[1] : null,
    isDailyQuota,
    retryAfterMs,
    redactedMessage: redactedMessage || redactedQuotaHints,
  };
}

function withTimeout(promise, timeoutMs, label) {
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(
        new GeminiUnavailableError(`${label} timed out after ${timeoutMs}ms.`, "AI_TIMEOUT", {
          stage: "timeout",
          httpStatus: null,
          providerCode: "TIMEOUT",
          redactedMessage: `${label} timed out after ${timeoutMs}ms.`,
        })
      );
    }, timeoutMs);
    timer.unref?.();
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function stringifyProviderQuotaHints(err) {
  const parts = [];
  if (typeof err?.message === "string") parts.push(err.message);
  if (err?.details != null) {
    try {
      parts.push(JSON.stringify(err.details));
    } catch {
      // Ignore non-serializable details.
    }
  }
  if (err?.error?.details != null) {
    try {
      parts.push(JSON.stringify(err.error.details));
    } catch {
      // Ignore non-serializable details.
    }
  }
  if (typeof err?.error?.status === "string") parts.push(err.error.status);
  return parts.join(" ");
}

function isDailyQuotaMessage(message) {
  return /per[\s_-]*day|daily\s*quota|\brpd\b|requests?_per_model_per_day|GenerateRequestsPerDay|PerDayPerProject/i.test(
    String(message || "")
  );
}

function nextUtcMidnightMs(now = Date.now()) {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0, 0);
}

export function createGeminiClient(geminiConfig, { sdkClient = null } = {}) {
  const apiKey = geminiConfig?.apiKey || "";
  const model = geminiConfig?.model || "gemini-2.5-flash";
  const timeoutMs = geminiConfig?.timeoutMs || 8000;
  const maxRpm = Math.max(1, Number(geminiConfig?.maxRpm || 15));
  const maxRpd = Math.max(1, Number(geminiConfig?.maxRpd || 500));
  // Reserve capacity within the SAME provider RPM & RPD budgets so background
  // commentary can never starve interactive moderation or Ask the Match requests.
  const reservedInteractiveRpm =
    geminiConfig?.reservedInteractiveRpm != null
      ? Math.max(0, Math.min(maxRpm, Number(geminiConfig.reservedInteractiveRpm)))
      : Math.max(1, Math.min(maxRpm, Math.ceil(maxRpm * 0.5)));
  const reservedInteractiveRpd =
    geminiConfig?.reservedInteractiveRpd != null
      ? Math.max(0, Math.min(maxRpd, Number(geminiConfig.reservedInteractiveRpd)))
      : Math.max(1, Math.min(maxRpd, Math.ceil(maxRpd * 0.5)));

  const client = sdkClient || (apiKey ? new GoogleGenAI({ apiKey }) : null);
  const requestTimestamps = []; // { at: number, priority: "interactive" | "background" }
  const dailyTimestamps = []; // { at: number, priority: "interactive" | "background" }
  let providerCooldownUntil = 0;
  let dailyQuotaExhaustedUntil = 0;
  let activeInteractive = 0;
  let activeBackground = 0;

  function pruneTimestamps(now = Date.now()) {
    const minuteCutoff = now - 60_000;
    while (requestTimestamps.length > 0 && requestTimestamps[0].at < minuteCutoff) {
      requestTimestamps.shift();
    }
    const dayCutoff = now - 24 * 60 * 60 * 1000;
    while (dailyTimestamps.length > 0 && dailyTimestamps[0].at < dayCutoff) {
      dailyTimestamps.shift();
    }
  }

  function getCapacitySnapshot(now = Date.now()) {
    pruneTimestamps(now);
    let usedBackgroundRpm = 0;
    let usedInteractiveRpm = 0;
    for (const entry of requestTimestamps) {
      if (entry.priority === "background") usedBackgroundRpm += 1;
      else usedInteractiveRpm += 1;
    }
    return {
      usedRpm: requestTimestamps.length,
      usedInteractiveRpm,
      usedBackgroundRpm,
      maxRpm,
      reservedInteractiveRpm,
      usedRpd: dailyTimestamps.length,
      maxRpd,
      reservedInteractiveRpd,
      dailyQuotaExhausted: now < dailyQuotaExhaustedUntil,
      activeInteractive,
      activeBackground,
      cooldownRemainingMs: Math.max(0, providerCooldownUntil - now),
    };
  }

  function consumeBudget(priority = "interactive") {
    const now = Date.now();
    const capacity = getCapacitySnapshot(now);

    if (now < dailyQuotaExhaustedUntil) {
      throw new GeminiQuotaError("Daily Gemini API quota has been exhausted.", {
        stage: "budget",
        httpStatus: 429,
        providerCode: "DAILY_QUOTA_EXHAUSTED",
        retryAfterMs: null,
        capacity,
        redactedMessage: "Daily Gemini quota exhausted; calls paused until quota reset.",
      });
    }

    if (now < providerCooldownUntil) {
      const retryAfterMs = providerCooldownUntil - now;
      throw new GeminiQuotaError("Gemini provider cooldown is active after a recent 429.", {
        stage: "budget",
        httpStatus: 429,
        providerCode: "PROVIDER_COOLDOWN",
        retryAfterMs,
        capacity,
        redactedMessage: `Provider cooldown active; retry in ${Math.ceil(retryAfterMs / 1000)}s.`,
      });
    }

    const allowedRpd =
      priority === "background" ? Math.max(0, maxRpd - reservedInteractiveRpd) : maxRpd;
    if (dailyTimestamps.length >= allowedRpd) {
      throw new GeminiQuotaError(
        priority === "background"
          ? "Background commentary daily budget reached (remaining RPD reserved for interactive requests)."
          : "Daily AI request budget has been reached.",
        {
          stage: "budget",
          httpStatus: null,
          providerCode:
            priority === "background" ? "BACKGROUND_DAILY_BUDGET_RESERVED" : "LOCAL_RPD_LIMIT",
          retryAfterMs: null,
          capacity,
          redactedMessage:
            priority === "background"
              ? "Background commentary paused to preserve reserved daily interactive quota."
              : "Daily AI request budget reached; calls paused until reset.",
        }
      );
    }

    const allowedLimit =
      priority === "background" ? Math.max(0, maxRpm - reservedInteractiveRpm) : maxRpm;

    if (requestTimestamps.length >= allowedLimit) {
      const retryAfterMs =
        requestTimestamps.length > 0
          ? Math.max(1000, requestTimestamps[0].at + 60_000 - now)
          : 5000;
      throw new GeminiQuotaError(
        priority === "background"
          ? "Background commentary budget reached (remaining RPM reserved for interactive requests)."
          : "AI request budget for this minute has been reached.",
        {
          stage: "budget",
          httpStatus: null,
          providerCode:
            priority === "background" ? "BACKGROUND_BUDGET_RESERVED" : "LOCAL_RPM_LIMIT",
          retryAfterMs,
          capacity,
          redactedMessage:
            priority === "background"
              ? "Background commentary paused to preserve reserved interactive RPM capacity."
              : `Local per-minute AI request budget reached; retry in ${Math.ceil(retryAfterMs / 1000)}s.`,
        }
      );
    }
    requestTimestamps.push({ at: now, priority });
    dailyTimestamps.push({ at: now, priority });
  }

  function recordProviderQuota(diagnostic) {
    if (diagnostic.isDailyQuota || isDailyQuotaMessage(diagnostic.redactedMessage)) {
      const resetAt = Math.max(
        nextUtcMidnightMs(),
        diagnostic.retryAfterMs ? Date.now() + diagnostic.retryAfterMs : 0
      );
      dailyQuotaExhaustedUntil = Math.max(dailyQuotaExhaustedUntil, resetAt);
      return {
        ...diagnostic,
        isDailyQuota: true,
        providerCode: "DAILY_QUOTA_EXHAUSTED",
        retryAfterMs: null,
        capacity: getCapacitySnapshot(),
      };
    }

    const cooldownMs = Math.max(10_000, diagnostic.retryAfterMs || 30_000);
    providerCooldownUntil = Math.max(providerCooldownUntil, Date.now() + cooldownMs);
    return { ...diagnostic, retryAfterMs: cooldownMs, capacity: getCapacitySnapshot() };
  }

  async function generateText({
    systemInstruction,
    contents,
    maxOutputTokens = 120,
    temperature = 0.3,
    priority = "interactive",
  }) {
    if (!client) {
      throw new GeminiUnavailableError("GEMINI_API_KEY is not configured.", "AI_NOT_CONFIGURED", {
        stage: "not_configured",
        httpStatus: null,
        providerCode: "NOT_CONFIGURED",
        capacity: getCapacitySnapshot(),
        redactedMessage: "GEMINI_API_KEY is not configured.",
      });
    }
    consumeBudget(priority);

    if (priority === "background") activeBackground += 1;
    else activeInteractive += 1;

    try {
      const response = await withTimeout(
        client.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            maxOutputTokens,
            temperature,
          },
        }),
        timeoutMs,
        "Gemini text generation"
      );
      const text = typeof response?.text === "string" ? response.text.trim() : "";
      if (!text) {
        throw new GeminiUnavailableError("Gemini returned an empty response.", "AI_INVALID_OUTPUT", {
          stage: "empty_output",
          httpStatus: null,
          providerCode: "EMPTY_OUTPUT",
          capacity: getCapacitySnapshot(),
          redactedMessage: "Gemini returned an empty text response.",
        });
      }
      return text;
    } catch (err) {
      if (err instanceof GeminiUnavailableError || err instanceof GeminiQuotaError) {
        if (err.diagnostic && !err.diagnostic.capacity) {
          err.diagnostic.capacity = getCapacitySnapshot();
        }
        throw err;
      }
      const diagnostic = {
        ...extractProviderDiagnostics(err, "api_access", apiKey),
        capacity: getCapacitySnapshot(),
      };
      if (diagnostic.httpStatus === 429 || /quota|rate limit|RESOURCE_EXHAUSTED/i.test(diagnostic.redactedMessage)) {
        throw new GeminiQuotaError(
          "Gemini quota or rate limit exceeded.",
          recordProviderQuota(diagnostic)
        );
      }
      throw new GeminiUnavailableError("Gemini service request failed.", "AI_REQUEST_FAILED", diagnostic);
    } finally {
      if (priority === "background") activeBackground = Math.max(0, activeBackground - 1);
      else activeInteractive = Math.max(0, activeInteractive - 1);
    }
  }

  async function generateJson({
    systemInstruction,
    contents,
    responseSchema,
    maxOutputTokens = 200,
    temperature = 0,
    priority = "interactive",
  }) {
    if (!client) {
      throw new GeminiUnavailableError("GEMINI_API_KEY is not configured.", "AI_NOT_CONFIGURED", {
        stage: "not_configured",
        httpStatus: null,
        providerCode: "NOT_CONFIGURED",
        capacity: getCapacitySnapshot(),
        redactedMessage: "GEMINI_API_KEY is not configured.",
      });
    }
    consumeBudget(priority);

    if (priority === "background") activeBackground += 1;
    else activeInteractive += 1;

    try {
      const response = await withTimeout(
        client.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema,
            maxOutputTokens,
            temperature,
          },
        }),
        timeoutMs,
        "Gemini structured generation"
      );
      const raw = typeof response?.text === "string" ? response.text.trim() : "";
      if (!raw) {
        throw new GeminiUnavailableError("Gemini returned an empty JSON response.", "AI_INVALID_OUTPUT", {
          stage: "empty_output",
          httpStatus: null,
          providerCode: "EMPTY_OUTPUT",
          capacity: getCapacitySnapshot(),
          redactedMessage: "Gemini returned an empty JSON response.",
        });
      }
      try {
        return JSON.parse(raw);
      } catch (parseErr) {
        throw new GeminiUnavailableError("Gemini returned invalid JSON.", "AI_INVALID_OUTPUT", {
          stage: "json_parse",
          httpStatus: null,
          providerCode: "JSON_PARSE_ERROR",
          capacity: getCapacitySnapshot(),
          redactedMessage: redactErrorMessage(parseErr?.message || "Invalid JSON output", apiKey),
        });
      }
    } catch (err) {
      if (err instanceof GeminiUnavailableError || err instanceof GeminiQuotaError) {
        if (err.diagnostic && !err.diagnostic.capacity) {
          err.diagnostic.capacity = getCapacitySnapshot();
        }
        throw err;
      }
      const diagnostic = {
        ...extractProviderDiagnostics(err, "api_access", apiKey),
        capacity: getCapacitySnapshot(),
      };
      if (diagnostic.httpStatus === 429 || /quota|rate limit|RESOURCE_EXHAUSTED/i.test(diagnostic.redactedMessage)) {
        throw new GeminiQuotaError(
          "Gemini quota or rate limit exceeded.",
          recordProviderQuota(diagnostic)
        );
      }
      throw new GeminiUnavailableError("Gemini moderation request failed.", "AI_REQUEST_FAILED", diagnostic);
    } finally {
      if (priority === "background") activeBackground = Math.max(0, activeBackground - 1);
      else activeInteractive = Math.max(0, activeInteractive - 1);
    }
  }

  return {
    configured: Boolean(client),
    model,
    maxRpm,
    reservedInteractiveRpm,
    getCapacitySnapshot,
    generateText,
    generateJson,
  };
}
