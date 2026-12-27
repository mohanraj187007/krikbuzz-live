import express from "express";

export function createAdminRouter({ requireAuth, requireAdmin }) {
  const router = express.Router();

  router.get("/check", requireAuth, requireAdmin, (req, res) => {
    return res.status(200).json({
      ok: true,
      message: "Admin access verified.",
      user: req.user,
    });
  });

  return router;
}
