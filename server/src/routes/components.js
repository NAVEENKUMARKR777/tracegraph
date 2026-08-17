import { Router } from "express";
import { runQuery } from "../db.js";
import { asyncRoute, notFound } from "../middleware/errorHandler.js";
import { LIST_COMPONENTS, GET_COMPONENT, RECALL_IMPACT } from "../queries/cypher.js";

export const components = Router();

components.get(
  "/",
  asyncRoute(async (req, res) => {
    const rows = await runQuery(LIST_COMPONENTS);
    res.json(rows);
  })
);

components.get(
  "/:id",
  asyncRoute(async (req, res) => {
    const rows = await runQuery(GET_COMPONENT, { id: req.params.id });
    if (!rows.length || !rows[0].component) throw notFound(`Component ${req.params.id} not found`);
    res.json(rows[0]);
  })
);

// The headline feature: simulate a recall of this component and trace every product, batch
// and retailer it touches. See RECALL_IMPACT in queries/cypher.js for why this needs a graph.
components.get(
  "/:id/recall-impact",
  asyncRoute(async (req, res) => {
    const rows = await runQuery(RECALL_IMPACT, { componentId: req.params.id });

    const productsById = new Map();
    let totalUnits = 0;
    const retailersHit = new Set();

    for (const row of rows) {
      if (!row.product) continue;
      const pid = row.product.id;
      if (!productsById.has(pid)) {
        productsById.set(pid, { ...row.product, batches: [] });
      }
      if (row.batch) {
        productsById.get(pid).batches.push({
          ...row.batch,
          retailer: row.retailer ?? null,
        });
        totalUnits += row.batch.quantity ?? 0;
      }
      if (row.retailer) retailersHit.add(row.retailer.id);
    }

    res.json({
      componentId: req.params.id,
      affectedProducts: [...productsById.values()],
      summary: {
        productCount: productsById.size,
        totalUnits,
        retailerCount: retailersHit.size,
      },
    });
  })
);
