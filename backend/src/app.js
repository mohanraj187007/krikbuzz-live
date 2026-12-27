import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { createAuthMiddleware } from "./middleware/auth.js";
import { createAdminRouter } from "./routes/admin.js";
import { createAuthRouter } from "./routes/auth.js";
import { createMatchesRouter } from "./routes/matches.js";
import { createPhase3Router } from "./routes/phase3.js";
import { createPreferencesRouter } from "./routes/preferences.js";
import { createGoogleVerifier } from "./utils/googleAuth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// app.js lives in backend/src -> ../../frontend/dist resolves to <repo>/frontend/dist
const DEFAULT_FRONTEND_DIST = path.resolve(__dirname, "../../frontend/dist");

export function createApp({
  config,
  pool,
  matchService = null,
  predictionsService = null,
  chatService = null,
  commentaryWorker = null,
  askMatchService = null,
  googleVerifier,
  rateLimitMax,
  rateLimitWindowMs,
  askRateLimitMax,
}) {
  const app = express();

  // Bounded reverse-proxy hop count (0 locally, 1 behind managed hosting proxy).
  app.set("trust proxy", config.trustProxyHops ? config.trustProxyHops : false);

  app.use(
    helmet({
      // Allow Google Identity Services popup/button flow in browsers.
      crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
      // Required by YouTube embedded player (prevents Error 153: Video player configuration error).
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          "script-src": ["'self'", "https://accounts.google.com/gsi/client"],
          "frame-src": [
            "'self'",
            "https://accounts.google.com/gsi/",
            "https://www.youtube-nocookie.com",
            "https://www.youtube.com",
          ],
          "connect-src": ["'self'", "ws:", "wss:", "https://accounts.google.com/gsi/"],
          "style-src": [
            "'self'",
            "'unsafe-inline'",
            "https://fonts.googleapis.com",
            "https://accounts.google.com/gsi/style",
          ],
          "font-src": ["'self'", "https://fonts.gstatic.com"],
          "img-src": ["'self'", "data:", "https:"],
        },
      },
    })
  );

  // Production single-origin mode: resolve and validate built frontend before mounting routes.
  let frontendDist = null;
  let indexHtmlPath = null;
  if (config.serveFrontend) {
    frontendDist = path.resolve(config.frontendDistPath || DEFAULT_FRONTEND_DIST);
    indexHtmlPath = path.join(frontendDist, "index.html");
    if (!fs.existsSync(indexHtmlPath)) {
      throw new Error(
        `SERVE_FRONTEND is enabled, but built frontend was not found at "${indexHtmlPath}". ` +
          'Run "npm run build:prod" before starting in production mode.'
      );
    }

    // Serve public static assets BEFORE API CORS middleware so same-origin browser
    // requests carrying `Origin` (Vite's `crossorigin` script/link tags) never hit API CORS.
    app.use(express.static(frontendDist));
  }

  const corsDelegate = (req, callback) => {
    const origin = req.headers.origin;
    const host = req.get("host");
    const sameOrigin = host ? `${req.protocol}://${host}` : null;

    if (!origin || origin === config.frontendOrigin || (sameOrigin && origin === sameOrigin)) {
      return callback(null, {
        origin: true,
        methods: ["GET", "POST", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
      });
    }
    return callback(new Error("Origin not allowed by CORS."));
  };

  // Google Identity Services redirect callback (mobile): originates from accounts.google.com,
  // so register BEFORE /api CORS middleware. Validates g_csrf_token double-submit cookie only;
  // credential verification and user lookup happen via the existing POST /api/auth/google.
  app.post(
    "/api/auth/google/redirect",
    express.urlencoded({ extended: false }),
    (req, res) => {
      const cookieHeader = req.headers.cookie || "";
      let cookieCsrf = "";
      for (const part of cookieHeader.split(";")) {
        const idx = part.indexOf("=");
        if (idx === -1) continue;
        const name = part.slice(0, idx).trim();
        if (name === "g_csrf_token") {
          try {
            cookieCsrf = decodeURIComponent(part.slice(idx + 1).trim());
          } catch {
            cookieCsrf = part.slice(idx + 1).trim();
          }
          break;
        }
      }

      const bodyCsrf = typeof req.body?.g_csrf_token === "string" ? req.body.g_csrf_token : "";
      const credential = typeof req.body?.credential === "string" ? req.body.credential : "";

      if (!cookieCsrf || !bodyCsrf) {
        return res.status(400).json({ error: "Missing CSRF token.", code: "CSRF_MISSING" });
      }
      const a = Buffer.from(cookieCsrf);
      const b = Buffer.from(bodyCsrf);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return res.status(400).json({ error: "Invalid CSRF token.", code: "CSRF_MISMATCH" });
      }
      if (!credential) {
        return res.status(400).json({ error: "Missing credential.", code: "CREDENTIAL_MISSING" });
      }

      res.cookie("g_cred", credential, {
        secure: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 1000,
        httpOnly: false,
      });
      return res.redirect(303, "/");
    }
  );

  app.use("/api", cors(corsDelegate));

  app.use(express.json({ limit: "32kb" }));

  const resolvedGoogleVerifier =
    googleVerifier !== undefined
      ? googleVerifier
      : config.google.configured
        ? createGoogleVerifier(config.google.clientId)
        : null;

  const { requireAuth, requireAdmin } = createAuthMiddleware({
    pool,
    jwtConfig: config.jwt,
  });

  app.get("/api/health", (_req, res) => {
    return res.status(200).json({ status: "ok" });
  });

  app.use(
    "/api/auth",
    createAuthRouter({
      pool,
      jwtConfig: config.jwt,
      googleVerifier: resolvedGoogleVerifier,
      requireAuth,
      rateLimitMax,
      rateLimitWindowMs,
    })
  );

  app.use(
    "/api/admin",
    createAdminRouter({
      requireAuth,
      requireAdmin,
    })
  );

  app.use(
    "/api/preferences",
    createPreferencesRouter({
      pool,
      requireAuth,
    })
  );

  if (matchService) {
    app.use(
      "/api/matches",
      createMatchesRouter({
        matchService,
        requireAuth,
        requireAdmin,
      })
    );

    if (predictionsService && chatService && commentaryWorker && askMatchService) {
      app.use(
        "/api/matches",
        createPhase3Router({
          matchService,
          predictionsService,
          chatService,
          commentaryWorker,
          askMatchService,
          requireAuth,
          askRateLimitMax,
        })
      );
    }
  }

  app.use("/api", (_req, res) => {
    return res.status(404).json({
      error: "API endpoint not found.",
      code: "NOT_FOUND",
    });
  });

  // Production SPA fallback: keep /api, /ws, and missing /assets/* excluded.
  if (config.serveFrontend && indexHtmlPath) {
    app.use("/assets", (_req, res) => {
      return res.status(404).type("text/plain").send("Asset not found.");
    });

    app.get(/^(?!\/api(?:\/|$)|\/ws(?:\/|$)|\/assets(?:\/|$)).*/, (_req, res) => {
      return res.sendFile(indexHtmlPath);
    });
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({
        error: "Invalid JSON request body.",
        code: "INVALID_JSON",
      });
    }

    if (err?.message === "Origin not allowed by CORS.") {
      return res.status(403).json({
        error: "Request origin is not permitted.",
        code: "CORS_FORBIDDEN",
      });
    }

    if (config.nodeEnv !== "test") {
      console.error("Unhandled server error:", err?.message || "Unknown error");
    }

    return res.status(500).json({
      error: "An unexpected server error occurred.",
      code: "INTERNAL_ERROR",
    });
  });

  return app;
}
