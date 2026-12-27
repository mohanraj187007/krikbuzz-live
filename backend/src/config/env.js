import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, "../../.env");

// Load backend/.env if present without overriding already-set process env vars.
dotenv.config({ path: envPath });

const REQUIRED_KEYS = [
  "DB_HOST",
  "DB_PORT",
  "DB_USER",
  "DB_NAME",
  "JWT_SECRET",
  "JWT_EXPIRES_IN",
  "FRONTEND_ORIGIN",
];

function parsePort(value, fallback, keyName) {
  if (value === undefined || value === "") {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(`Invalid environment variable ${keyName}: expected a port between 1 and 65535.`);
  }
  return parsed;
}

export function loadConfig({ allowTestDefaults = false } = {}) {
  const missing = REQUIRED_KEYS.filter((key) => {
    const value = process.env[key];
    return typeof value !== "string" || value.trim() === "";
  });

  if (missing.length > 0 && !allowTestDefaults) {
    throw new Error(
      `Missing required backend environment variables in backend/.env: ${missing.join(", ")}. ` +
        "Copy backend/.env.example to backend/.env and fill in your local values. " +
        "(DB_PASSWORD may be empty only if your local MySQL user has no password.)"
    );
  }

  const jwtSecret = process.env.JWT_SECRET || "";
  if (jwtSecret.length < 16 && !allowTestDefaults) {
    throw new Error(
      "Invalid JWT_SECRET: must be at least 16 characters long (32+ random characters recommended)."
    );
  }

  const googleClientId = (process.env.GOOGLE_CLIENT_ID || "").trim();
  const geminiApiKey = (process.env.GEMINI_API_KEY || "").trim();
  const geminiTimeoutMs = Number.parseInt(process.env.GEMINI_TIMEOUT_MS || "8000", 10);
  const geminiMaxConcurrency = Number.parseInt(process.env.GEMINI_MAX_CONCURRENCY || "2", 10);
  const geminiMaxRpm = Number.parseInt(process.env.GEMINI_MAX_RPM || "15", 10);
  const geminiMaxRpd = Number.parseInt(process.env.GEMINI_MAX_RPD || "500", 10);
  const geminiReservedRpm = Number.parseInt(process.env.GEMINI_RESERVED_INTERACTIVE_RPM || "8", 10);
  const geminiReservedRpd = Number.parseInt(process.env.GEMINI_RESERVED_INTERACTIVE_RPD || "250", 10);

  const rawTrustProxy = (process.env.TRUST_PROXY || "").trim();
  const trustProxyHops =
    rawTrustProxy === ""
      ? 0
      : rawTrustProxy === "false"
        ? 0
        : Number.parseInt(rawTrustProxy, 10);

  return {
    port: parsePort(process.env.PORT, 3000, "PORT"),
    trustProxyHops:
      Number.isInteger(trustProxyHops) && trustProxyHops >= 0 && trustProxyHops <= 3
        ? trustProxyHops
        : 1,
    serveFrontend:
      (process.env.SERVE_FRONTEND || "").trim().toLowerCase() === "true" ||
      (process.env.NODE_ENV || "").trim().toLowerCase() === "production",
    db: {
      host: (process.env.DB_HOST || "127.0.0.1").trim(),
      port: parsePort(process.env.DB_PORT, 3306, "DB_PORT"),
      user: (process.env.DB_USER || "root").trim(),
      password: process.env.DB_PASSWORD ?? "",
      database: (process.env.DB_NAME || "krikbuzz_live").trim(),
      sslCaPath: (process.env.DB_SSL_CA || "").trim(),
      serverPublicKeyPath: (process.env.DB_SERVER_PUBLIC_KEY_PATH || "").trim(),
    },
    jwt: {
      secret: jwtSecret,
      expiresIn: (process.env.JWT_EXPIRES_IN || "1h").trim(),
      issuer: "krikbuzz-live",
    },
    google: {
      clientId: googleClientId,
      configured: googleClientId.length > 0,
    },
    gemini: {
      apiKey: geminiApiKey,
      configured: geminiApiKey.length > 0,
      model: (process.env.GEMINI_MODEL || "gemini-2.5-flash").trim(),
      timeoutMs: Number.isInteger(geminiTimeoutMs) && geminiTimeoutMs >= 500 ? geminiTimeoutMs : 8000,
      maxConcurrency:
        Number.isInteger(geminiMaxConcurrency) && geminiMaxConcurrency >= 1
          ? geminiMaxConcurrency
          : 2,
      maxRpm: Number.isInteger(geminiMaxRpm) && geminiMaxRpm >= 1 ? geminiMaxRpm : 15,
      maxRpd: Number.isInteger(geminiMaxRpd) && geminiMaxRpd >= 1 ? geminiMaxRpd : 500,
      reservedInteractiveRpm:
        Number.isInteger(geminiReservedRpm) && geminiReservedRpm >= 0 ? geminiReservedRpm : 8,
      reservedInteractiveRpd:
        Number.isInteger(geminiReservedRpd) && geminiReservedRpd >= 0 ? geminiReservedRpd : 250,
    },
    frontendOrigin: (process.env.FRONTEND_ORIGIN || "http://localhost:5173").trim(),
    nodeEnv: (process.env.NODE_ENV || "development").trim(),
  };
}
