import { Router } from "express";
import { runQuery } from "../db.js";
import { asyncRoute, notFound } from "../middleware/errorHandler.js";
import { LIST_PRODUCTS, GET_PRODUCT, PRODUCT_TOP_COMPONENTS, COMPONENT_SUBTREE, PRODUCT_CONNECTION } from "../queries/cypher.js";

export const products = Router();

products.get(
  "/",
  asyncRoute(async (req, res) => {
    const rows = await runQuery(LIST_PRODUCTS);
    res.json(rows);
  })
);

products.get(
  "/:id",
  asyncRoute(async (req, res) => {
    const rows = await runQuery(GET_PRODUCT, { id: req.params.id });
    if (!rows.length || !rows[0].product) throw notFound(`Product ${req.params.id} not found`);
    res.json(rows[0]);
  })
);

// Assembles the bill-of-materials tree for a product: components directly used in it, plus
// every subcomponent nested beneath those (see COMPONENT_SUBTREE for the multi-hop traversal).
products.get(
  "/:id/bom",
  asyncRoute(async (req, res) => {
    const productId = req.params.id;
    const top = await runQuery(PRODUCT_TOP_COMPONENTS, { productId });
    if (!top.length) {
      return res.json({ nodes: [], edges: [] });
    }

    const topIds = top.map((row) => row.component.id);
    const subtree = await runQuery(COMPONENT_SUBTREE, { topIds });

    const nodesById = new Map();
    const edges = [];

    for (const row of top) {
      nodesById.set(row.component.id, { ...row.component, depth: 0 });
      edges.push({ from: row.component.id, to: productId, type: "USED_IN", quantity: row.quantity });
    }

    for (const row of subtree) {
      for (const n of row.nodes) {
        if (!nodesById.has(n.id)) nodesById.set(n.id, { ...n, depth: null });
      }
      for (const e of row.edges) {
        edges.push({ ...e, type: "SUBCOMPONENT_OF" });
      }
    }

    // de-duplicate edges (multiple paths can surface the same parent/child pair)
    const seen = new Set();
    const uniqueEdges = edges.filter((e) => {
      const key = `${e.from}->${e.to}:${e.type}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    res.json({ nodes: [...nodesById.values()], edges: uniqueEdges });
  })
);

products.get(
  "/:id1/connection/:id2",
  asyncRoute(async (req, res) => {
    const { id1, id2 } = req.params;
    const rows = await runQuery(PRODUCT_CONNECTION, { id1, id2 });
    if (!rows.length || !rows[0].path) return res.json({ path: [] });
    res.json({ path: rows[0].path });
  })
);
