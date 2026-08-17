import { Router } from "express";
import { runQuery } from "../db.js";
import { asyncRoute, notFound } from "../middleware/errorHandler.js";
import { LIST_SUPPLIERS, SUPPLIER_DETAIL } from "../queries/cypher.js";

export const suppliers = Router();

suppliers.get(
  "/",
  asyncRoute(async (req, res) => {
    const rows = await runQuery(LIST_SUPPLIERS);
    res.json(rows);
  })
);

suppliers.get(
  "/:id",
  asyncRoute(async (req, res) => {
    const rows = await runQuery(SUPPLIER_DETAIL, { id: req.params.id });
    if (!rows.length || !rows[0].supplier) throw notFound(`Supplier ${req.params.id} not found`);
    res.json(rows[0]);
  })
);
