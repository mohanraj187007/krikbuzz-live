import express from "express";

const ALLOWED_REMINDER_MINUTES = new Set([15, 30, 60]);
const TEAM_CODE_RE = /^[A-Z0-9_-]{2,20}$/;
const MATCH_ID_RE = /^[a-z0-9_-]{2,64}$/i;

export function createPreferencesRouter({ pool, requireAuth }) {
  const router = express.Router();

  router.use(requireAuth);

  router.get("/", async (req, res, next) => {
    try {
      const userId = req.user.id;
      const [favRows] = await pool.query(
        "SELECT team_code FROM user_favorite_teams WHERE user_id = ? ORDER BY team_code ASC",
        [userId]
      );
      const [remRows] = await pool.query(
        "SELECT match_id, remind_minutes_before FROM user_match_reminders WHERE user_id = ? ORDER BY match_id ASC",
        [userId]
      );
      return res.status(200).json({
        favorites: favRows.map((r) => r.team_code),
        reminders: remRows.map((r) => ({
          matchId: r.match_id,
          minutesBefore: Number(r.remind_minutes_before),
        })),
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post("/favorites/toggle", async (req, res, next) => {
    try {
      const teamCode = String(req.body?.teamCode || "").trim().toUpperCase();
      if (!TEAM_CODE_RE.test(teamCode)) {
        return res.status(400).json({
          error: "Invalid teamCode.",
          code: "INVALID_TEAM_CODE",
        });
      }

      const userId = req.user.id;
      const [existing] = await pool.query(
        "SELECT id FROM user_favorite_teams WHERE user_id = ? AND team_code = ? LIMIT 1",
        [userId, teamCode]
      );

      let following;
      if (existing.length > 0) {
        await pool.query("DELETE FROM user_favorite_teams WHERE user_id = ? AND team_code = ?", [
          userId,
          teamCode,
        ]);
        following = false;
      } else {
        await pool.query(
          "INSERT INTO user_favorite_teams (user_id, team_code) VALUES (?, ?) ON DUPLICATE KEY UPDATE team_code = VALUES(team_code)",
          [userId, teamCode]
        );
        following = true;
      }

      const [favRows] = await pool.query(
        "SELECT team_code FROM user_favorite_teams WHERE user_id = ? ORDER BY team_code ASC",
        [userId]
      );
      return res.status(200).json({
        teamCode,
        following,
        favorites: favRows.map((r) => r.team_code),
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post("/reminders", async (req, res, next) => {
    try {
      const matchId = String(req.body?.matchId || "").trim();
      const minutesBefore = Number(req.body?.minutesBefore);
      if (!MATCH_ID_RE.test(matchId)) {
        return res.status(400).json({
          error: "Invalid matchId.",
          code: "INVALID_MATCH_ID",
        });
      }

      const userId = req.user.id;
      if (minutesBefore === 0) {
        await pool.query("DELETE FROM user_match_reminders WHERE user_id = ? AND match_id = ?", [
          userId,
          matchId,
        ]);
      } else {
        if (!ALLOWED_REMINDER_MINUTES.has(minutesBefore)) {
          return res.status(400).json({
            error: "minutesBefore must be 15, 30, 60 (or 0 to remove).",
            code: "INVALID_REMINDER",
          });
        }
        await pool.query(
          "INSERT INTO user_match_reminders (user_id, match_id, remind_minutes_before) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE remind_minutes_before = VALUES(remind_minutes_before)",
          [userId, matchId, minutesBefore]
        );
      }

      const [remRows] = await pool.query(
        "SELECT match_id, remind_minutes_before FROM user_match_reminders WHERE user_id = ? ORDER BY match_id ASC",
        [userId]
      );
      return res.status(200).json({
        reminders: remRows.map((r) => ({
          matchId: r.match_id,
          minutesBefore: Number(r.remind_minutes_before),
        })),
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
