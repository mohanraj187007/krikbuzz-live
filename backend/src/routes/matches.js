import express from "express";

function parseSinceQuery(raw) {
  if (raw === undefined || raw === "") {
    return { ok: true, value: 0 };
  }
  const str = String(raw);
  if (!/^\d+$/.test(str)) {
    return { ok: false, error: "Query parameter 'since' must be a nonnegative integer." };
  }
  const num = Number.parseInt(str, 10);
  if (!Number.isSafeInteger(num) || num < 0) {
    return { ok: false, error: "Query parameter 'since' must be a safe nonnegative integer." };
  }
  return { ok: true, value: num };
}

const ALLOWED_EXTRA_TYPES = new Set(["none", "wide", "noball"]);
const ALLOWED_DISMISSALS = new Set(["bowled", "caught", "lbw", "run_out"]);
const ALLOWED_BATTER_RUNS = new Set([0, 1, 2, 3, 4, 6]);

function validateSimulateEvent(rawEvent) {
  if (rawEvent === undefined || rawEvent === null) {
    return { ok: true, event: null };
  }
  if (typeof rawEvent !== "object" || Array.isArray(rawEvent)) {
    return { ok: false, error: "Optional 'event' field must be an object." };
  }

  const extraType = rawEvent.extraType ?? "none";
  if (!ALLOWED_EXTRA_TYPES.has(extraType)) {
    return { ok: false, error: "event.extraType must be 'none', 'wide', or 'noball'." };
  }

  const batterRuns = rawEvent.batterRuns ?? 0;
  if (!ALLOWED_BATTER_RUNS.has(batterRuns)) {
    return { ok: false, error: "event.batterRuns must be one of 0, 1, 2, 3, 4, 6." };
  }

  const extraRuns = extraType === "none" ? 0 : Number(rawEvent.extraRuns ?? 1);
  if (extraType !== "none" && extraRuns !== 1) {
    return { ok: false, error: "event.extraRuns must be 1 for wide or noball." };
  }

  const isWicket = Boolean(rawEvent.isWicket);
  const dismissalType = isWicket ? rawEvent.dismissalType || "bowled" : null;
  if (isWicket && !ALLOWED_DISMISSALS.has(dismissalType)) {
    return { ok: false, error: "Invalid event.dismissalType." };
  }

  return {
    ok: true,
    event: { batterRuns, extraType, extraRuns, isWicket, dismissalType },
  };
}

export function createMatchesRouter({ matchService, requireAuth, requireAdmin }) {
  const router = express.Router();

  router.get("/", async (_req, res, next) => {
    try {
      const matches = await matchService.listMatches();
      return res.status(200).json({ matches });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/:id", async (req, res, next) => {
    try {
      const matchId = req.params.id.trim();
      const snapshot = await matchService.getMatchSnapshot(matchId);
      if (!snapshot) {
        return res.status(404).json({
          error: `Match "${matchId}" not found.`,
          code: "MATCH_NOT_FOUND",
        });
      }
      return res.status(200).json(snapshot);
    } catch (err) {
      return next(err);
    }
  });

  router.get("/:id/balls", async (req, res, next) => {
    try {
      const matchId = req.params.id.trim();
      const sinceParsed = parseSinceQuery(req.query.since);
      if (!sinceParsed.ok) {
        return res.status(400).json({
          error: sinceParsed.error,
          code: "INVALID_SINCE",
        });
      }

      const balls = await matchService.getDeliveriesSince(matchId, sinceParsed.value);
      if (balls === null) {
        return res.status(404).json({
          error: `Match "${matchId}" not found.`,
          code: "MATCH_NOT_FOUND",
        });
      }

      return res.status(200).json({ balls });
    } catch (err) {
      return next(err);
    }
  });

  router.post("/:id/simulate", requireAuth, requireAdmin, async (req, res, next) => {
    try {
      const matchId = req.params.id.trim();
      const validation = validateSimulateEvent(req.body?.event);
      if (!validation.ok) {
        return res.status(400).json({
          error: validation.error,
          code: "INVALID_EVENT",
        });
      }

      const delivery = await matchService.generateDelivery(matchId, {
        event: validation.event,
        allowNewCycle: true,
      });

      if (!delivery) {
        return res.status(404).json({
          error: `Match "${matchId}" not found.`,
          code: "MATCH_NOT_FOUND",
        });
      }

      return res.status(201).json({ delivery });
    } catch (err) {
      if (
        err?.message?.includes("not permitted on a free hit") ||
        err?.message?.includes("Wickets on wides/no-balls")
      ) {
        return res.status(400).json({
          error: err.message,
          code: "INVALID_EVENT_RULE",
        });
      }
      return next(err);
    }
  });

  return router;
}
