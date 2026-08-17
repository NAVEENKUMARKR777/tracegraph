import { Router } from "express";
import { runQuery, driver } from "../db.js";
import { asyncRoute } from "../middleware/errorHandler.js";
import { STATS, SEARCH, SOLE_SOURCE_RISK } from "../queries/cypher.js";

export const meta = Router();

// Actively re-checks connectivity on every call (not just at boot) so this reflects the
// database's *current* reachability — the whole point of a health check.
meta.get(
  "/health",
  asyncRoute(async (req, res) => {
    await driver.verifyConnectivity();
    res.json({ status: "ok" });
  })
);

meta.get(
  "/stats",
  asyncRoute(async (req, res) => {
    const rows = await runQuery(STATS);
    res.json(rows);
  })
);

meta.get(
  "/search",
  asyncRoute(async (req, res) => {
    const term = (req.query.q ?? "").trim();
    if (!term) return res.json([]);
    const rows = await runQuery(SEARCH, { term });
    res.json(rows);
  })
);

meta.get(
  "/risk/sole-source",
  asyncRoute(async (req, res) => {
    const rows = await runQuery(SOLE_SOURCE_RISK);
    res.json(rows);
  })
);
