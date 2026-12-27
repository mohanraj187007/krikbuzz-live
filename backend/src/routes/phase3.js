import express from "express";
import rateLimit from "express-rate-limit";

export function createPhase3Router({
  matchService,
  predictionsService,
  chatService,
  commentaryWorker,
  askMatchService,
  requireAuth,
  askRateLimitMax = 15,
}) {
  const router = express.Router();

  const askLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: askRateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator(req) {
      return req.user ? `user:${req.user.id}` : req.ip;
    },
    message: {
      error: "Too many Ask the Match questions. Please wait a minute and try again.",
      code: "ASK_RATE_LIMITED",
    },
  });

  // Public prediction availability / current over status
  router.get("/:id/predictions/status", async (req, res, next) => {
    try {
      const matchId = req.params.id.trim();
      const status = await predictionsService.getPredictionAvailability(matchId);
      if (!status) {
        return res.status(404).json({ error: `Match "${matchId}" not found.`, code: "MATCH_NOT_FOUND" });
      }
      return res.status(200).json(status);
    } catch (err) {
      return next(err);
    }
  });

  // Authenticated current user's predictions
  router.get("/:id/predictions", requireAuth, async (req, res, next) => {
    try {
      const matchId = req.params.id.trim();
      const cycleId = req.query.cycleId ? Number.parseInt(String(req.query.cycleId), 10) : null;
      const predictions = await predictionsService.getUserPredictions(matchId, req.user.id, {
        cycleId: Number.isInteger(cycleId) && cycleId > 0 ? cycleId : null,
      });
      if (predictions === null) {
        return res.status(404).json({ error: `Match "${matchId}" not found.`, code: "MATCH_NOT_FOUND" });
      }
      const availability = await predictionsService.getPredictionAvailability(matchId);
      return res.status(200).json({ predictions, availability });
    } catch (err) {
      return next(err);
    }
  });

  // Submit a prediction (never trust userId from request body)
  router.post("/:id/predictions", requireAuth, async (req, res, next) => {
    try {
      const matchId = req.params.id.trim();
      const innings = Number(req.body?.innings);
      const over = Number(req.body?.over);
      const bucket = typeof req.body?.bucket === "string" ? req.body.bucket.trim() : "";
      const cycleId =
        req.body?.cycleId !== undefined && req.body?.cycleId !== null
          ? Number(req.body.cycleId)
          : undefined;

      const result = await predictionsService.submitPrediction({
        matchId,
        userId: req.user.id,
        innings,
        over,
        bucket,
        cycleId,
      });

      if (!result.ok) {
        return res.status(result.status).json({ error: result.error, code: result.code });
      }

      return res.status(201).json({ prediction: result.prediction });
    } catch (err) {
      return next(err);
    }
  });

  // Live leaderboard (public, cycle-scoped, no emails exposed)
  router.get("/:id/leaderboard", async (req, res, next) => {
    try {
      const matchId = req.params.id.trim();
      let cycleId = null;
      if (req.query.cycleId !== undefined && req.query.cycleId !== "") {
        if (!/^\d+$/.test(String(req.query.cycleId))) {
          return res.status(400).json({
            error: "Query parameter 'cycleId' must be a positive integer.",
            code: "INVALID_CYCLE_ID",
          });
        }
        cycleId = Number.parseInt(String(req.query.cycleId), 10);
      }

      const leaderboard = await predictionsService.getLeaderboard(matchId, { cycleId });
      if (!leaderboard) {
        return res.status(404).json({ error: `Match "${matchId}" not found.`, code: "MATCH_NOT_FOUND" });
      }
      return res.status(200).json(leaderboard);
    } catch (err) {
      return next(err);
    }
  });

  // Paginated chat history (public)
  router.get("/:id/chat", async (req, res, next) => {
    try {
      const matchId = req.params.id.trim();
      const beforeId = req.query.beforeId ? Number.parseInt(String(req.query.beforeId), 10) : null;
      const afterId = req.query.afterId ? Number.parseInt(String(req.query.afterId), 10) : null;
      const limit = req.query.limit ? Number.parseInt(String(req.query.limit), 10) : 40;

      const messages = await chatService.getHistory(matchId, { beforeId, afterId, limit });
      if (messages === null) {
        return res.status(404).json({ error: `Match "${matchId}" not found.`, code: "MATCH_NOT_FOUND" });
      }
      return res.status(200).json({ messages });
    } catch (err) {
      return next(err);
    }
  });

  // Post a moderated chat message
  router.post("/:id/chat", requireAuth, async (req, res, next) => {
    try {
      const matchId = req.params.id.trim();
      const result = await chatService.postMessage({
        matchId,
        user: req.user,
        rawText: req.body?.text,
      });

      if (!result.ok) {
        const body = { error: result.error, code: result.code };
        if (result.category) body.category = result.category;
        if (result.retryAfterMs) {
          body.retryAfterMs = result.retryAfterMs;
          res.set("Retry-After", String(Math.max(1, Math.ceil(result.retryAfterMs / 1000))));
        }
        return res.status(result.status).json(body);
      }

      return res.status(201).json({ message: result.message });
    } catch (err) {
      return next(err);
    }
  });

  // AI commentary read endpoint (cycle-scoped & cursor-friendly)
  router.get("/:id/commentary", async (req, res, next) => {
    try {
      const matchId = req.params.id.trim();
      const exists = await matchService.matchExists(matchId);
      if (!exists) {
        return res.status(404).json({ error: `Match "${matchId}" not found.`, code: "MATCH_NOT_FOUND" });
      }

      const cycleId = req.query.cycleId ? Number.parseInt(String(req.query.cycleId), 10) : null;
      const sinceSeq = req.query.since ? Number.parseInt(String(req.query.since), 10) : 0;

      const commentary = await commentaryWorker.getCommentaryForMatch(matchId, {
        cycleId: Number.isInteger(cycleId) && cycleId > 0 ? cycleId : null,
        sinceSeq: Number.isInteger(sinceSeq) && sinceSeq >= 0 ? sinceSeq : 0,
      });

      return res.status(200).json({ commentary });
    } catch (err) {
      return next(err);
    }
  });

  // Ask the Match (grounded QA, Bearer required, rate-limited)
  router.post("/:id/ask", requireAuth, askLimiter, async (req, res, next) => {
    try {
      const matchId = req.params.id.trim();
      const result = await askMatchService.answerQuestion(matchId, req.body?.question);
      if (!result.ok) {
        return res.status(result.status).json({ error: result.error, code: result.code });
      }

      return res.status(200).json({
        answer: result.answer,
        intent: result.intent,
        fallback: result.fallback,
        source: result.source,
        watermark: result.watermark,
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
