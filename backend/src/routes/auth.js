import bcrypt from "bcryptjs";
import express from "express";
import rateLimit from "express-rate-limit";
import { signAppToken } from "../utils/tokens.js";
import {
  isValidEmail,
  normalizeEmail,
  normalizeName,
  toSafeUser,
  validatePassword,
} from "../utils/validation.js";

const BCRYPT_ROUNDS = 12;
const INVALID_CREDENTIALS_MSG = "Invalid email or password.";

export function createAuthRouter({
  pool,
  jwtConfig,
  googleVerifier,
  requireAuth,
  rateLimitMax = 20,
  rateLimitWindowMs = 15 * 60 * 1000,
}) {
  const router = express.Router();

  const authLimiter = rateLimit({
    windowMs: rateLimitWindowMs,
    max: rateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: "Too many authentication attempts. Please wait a few minutes and try again.",
      code: "RATE_LIMITED",
    },
  });

  router.post("/signup", authLimiter, async (req, res, next) => {
    try {
      const name = normalizeName(req.body?.name);
      const email = normalizeEmail(req.body?.email);
      const password = req.body?.password;

      if (!name || name.length < 2) {
        return res.status(400).json({
          error: "Please enter your name (at least 2 characters).",
          code: "INVALID_NAME",
        });
      }

      if (name.length > 120) {
        return res.status(400).json({
          error: "Name must be 120 characters or fewer.",
          code: "INVALID_NAME",
        });
      }

      if (!isValidEmail(email)) {
        return res.status(400).json({
          error: "Please enter a valid email address.",
          code: "INVALID_EMAIL",
        });
      }

      const passwordError = validatePassword(password);
      if (passwordError) {
        return res.status(400).json({
          error: passwordError,
          code: "INVALID_PASSWORD",
        });
      }

      const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

      // Always force public signups to 'fan'; never trust any role field from req.body.
      const [result] = await pool.execute(
        "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'fan')",
        [name, email, passwordHash]
      );

      const user = toSafeUser({
        id: result.insertId,
        name,
        email,
        role: "fan",
      });

      const token = signAppToken(user, jwtConfig);
      return res.status(201).json({ token, user });
    } catch (err) {
      if (err?.code === "ER_DUP_ENTRY") {
        return res.status(409).json({
          error: "An account with this email address already exists.",
          code: "EMAIL_EXISTS",
        });
      }
      return next(err);
    }
  });

  router.post("/login", authLimiter, async (req, res, next) => {
    try {
      const email = normalizeEmail(req.body?.email);
      const password = typeof req.body?.password === "string" ? req.body.password : "";

      if (!isValidEmail(email) || !password) {
        return res.status(400).json({
          error: "Please enter a valid email address and password.",
          code: "INVALID_INPUT",
        });
      }

      const [rows] = await pool.execute(
        "SELECT id, name, email, password_hash, google_sub, role FROM users WHERE email = ? LIMIT 1",
        [email]
      );

      if (!rows || rows.length === 0) {
        return res.status(401).json({
          error: INVALID_CREDENTIALS_MSG,
          code: "INVALID_CREDENTIALS",
        });
      }

      const account = rows[0];
      if (!account.password_hash) {
        // Google-only account — return generic invalid credentials without leaking auth method unnecessarily
        return res.status(401).json({
          error: INVALID_CREDENTIALS_MSG,
          code: "INVALID_CREDENTIALS",
        });
      }

      const isMatch = await bcrypt.compare(password, account.password_hash);
      if (!isMatch) {
        return res.status(401).json({
          error: INVALID_CREDENTIALS_MSG,
          code: "INVALID_CREDENTIALS",
        });
      }

      const user = toSafeUser(account);
      const token = signAppToken(user, jwtConfig);
      return res.status(200).json({ token, user });
    } catch (err) {
      return next(err);
    }
  });

  router.post("/google", authLimiter, async (req, res, next) => {
    if (!googleVerifier) {
      return res.status(503).json({
        error: "Google sign-in is not configured on this server yet.",
        code: "GOOGLE_NOT_CONFIGURED",
      });
    }

    const credential = typeof req.body?.credential === "string" ? req.body.credential.trim() : "";
    if (!credential) {
      return res.status(400).json({
        error: "Missing Google credential token.",
        code: "MISSING_GOOGLE_CREDENTIAL",
      });
    }

    let profile;
    try {
      profile = await googleVerifier(credential);
    } catch {
      return res.status(401).json({
        error: "Google sign-in verification failed. Please try again.",
        code: "INVALID_GOOGLE_TOKEN",
      });
    }

    if (!profile || !profile.sub || !profile.email || profile.emailVerified !== true) {
      return res.status(401).json({
        error: "Google account must have a verified email address.",
        code: "GOOGLE_EMAIL_UNVERIFIED",
      });
    }

    const email = normalizeEmail(profile.email);
    const name = normalizeName(profile.name) || "Cricket Fan";

    try {
      // Returning Google user lookup by stable Google subject identifier.
      const [bySub] = await pool.execute(
        "SELECT id, name, email, role FROM users WHERE google_sub = ? LIMIT 1",
        [profile.sub]
      );

      if (bySub && bySub.length > 0) {
        const user = toSafeUser(bySub[0]);
        const token = signAppToken(user, jwtConfig);
        return res.status(200).json({ token, user });
      }

      // Check for email collision with an existing password account (no silent merge).
      const [byEmail] = await pool.execute(
        "SELECT id, password_hash, google_sub FROM users WHERE email = ? LIMIT 1",
        [email]
      );

      if (byEmail && byEmail.length > 0) {
        return res.status(409).json({
          error:
            "An account with this email already exists using email/password login. Please sign in with your existing method.",
          code: "ACCOUNT_CONFLICT",
        });
      }

      // New Google user always receives the 'fan' role.
      const [result] = await pool.execute(
        "INSERT INTO users (name, email, password_hash, google_sub, role) VALUES (?, ?, NULL, ?, 'fan')",
        [name.slice(0, 120), email, profile.sub]
      );

      const user = toSafeUser({
        id: result.insertId,
        name: name.slice(0, 120),
        email,
        role: "fan",
      });

      const token = signAppToken(user, jwtConfig);
      return res.status(200).json({ token, user });
    } catch (err) {
      if (err?.code === "ER_DUP_ENTRY") {
        // Re-check for race condition between simultaneous Google sign-in requests.
        const [existing] = await pool.execute(
          "SELECT id, name, email, role FROM users WHERE google_sub = ? LIMIT 1",
          [profile.sub]
        );
        if (existing && existing.length > 0) {
          const user = toSafeUser(existing[0]);
          const token = signAppToken(user, jwtConfig);
          return res.status(200).json({ token, user });
        }

        return res.status(409).json({
          error:
            "An account with this email already exists using email/password login. Please sign in with your existing method.",
          code: "ACCOUNT_CONFLICT",
        });
      }
      return next(err);
    }
  });

  router.get("/me", requireAuth, (req, res) => {
    return res.status(200).json({ user: req.user });
  });

  return router;
}
