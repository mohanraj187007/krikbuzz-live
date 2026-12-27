import { verifyAppToken } from "../utils/tokens.js";
import { toSafeUser } from "../utils/validation.js";

function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || typeof header !== "string") {
    return null;
  }
  const parts = header.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1].trim()) {
    return null;
  }
  return parts[1].trim();
}

export function createAuthMiddleware({ pool, jwtConfig }) {
  async function requireAuth(req, res, next) {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({
        error: "Authentication required. Please sign in.",
        code: "MISSING_TOKEN",
      });
    }

    let payload;
    try {
      payload = verifyAppToken(token, jwtConfig);
    } catch (err) {
      const expired = err?.name === "TokenExpiredError";
      return res.status(401).json({
        error: expired
          ? "Your session has expired. Please sign in again."
          : "Invalid authentication token. Please sign in again.",
        code: expired ? "TOKEN_EXPIRED" : "INVALID_TOKEN",
      });
    }

    const userId = Number.parseInt(String(payload.sub), 10);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(401).json({
        error: "Invalid authentication token. Please sign in again.",
        code: "INVALID_TOKEN",
      });
    }

    try {
      const [rows] = await pool.execute(
        "SELECT id, name, email, role FROM users WHERE id = ? LIMIT 1",
        [userId]
      );

      if (!rows || rows.length === 0) {
        return res.status(401).json({
          error: "Account not found. Please sign in again.",
          code: "USER_NOT_FOUND",
        });
      }

      req.user = toSafeUser(rows[0]);
      return next();
    } catch (err) {
      return next(err);
    }
  }

  function requireAdmin(req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        error: "Authentication required. Please sign in.",
        code: "MISSING_TOKEN",
      });
    }

    if (req.user.role !== "admin") {
      return res.status(403).json({
        error: "Admin access required.",
        code: "FORBIDDEN",
      });
    }

    return next();
  }

  return { requireAuth, requireAdmin };
}
