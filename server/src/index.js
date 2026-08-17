import "dotenv/config";
import express from "express";
import cors from "cors";
import morgan from "morgan";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

import { verifyConnection } from "./db.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { products } from "./routes/products.js";
import { components } from "./routes/components.js";
import { suppliers } from "./routes/suppliers.js";
import { meta } from "./routes/meta.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Populated only in the combined single-container production image (see the repo-root
// Dockerfile) — absent in local dev, where the frontend runs separately via Vite.
const publicDir = path.join(__dirname, "..", "public");
const indexHtml = path.join(publicDir, "index.html");

const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN ?? "*" }));
app.use(morgan("dev"));
app.use(express.json());

app.use("/api", meta);
app.use("/api/products", products);
app.use("/api/components", components);
app.use("/api/suppliers", suppliers);
app.use("/api", (req, res) => {
  res.status(404).json({ error: "not_found", message: `No API route for ${req.method} ${req.path}` });
});

// Serve the bundled frontend, if present, with an SPA fallback so client-side routes
// (e.g. /products/prod-drill) resolve to index.html instead of 404ing on refresh. Same origin
// as the API here, so the frontend needs no VITE_API_URL and the browser needs no CORS.
if (fs.existsSync(indexHtml)) {
  app.use(express.static(publicDir));
  app.get("*", (req, res) => res.sendFile(indexHtml));
}

app.use(errorHandler);

const port = process.env.PORT ?? 4000;

app.listen(port, () => {
  console.log(`tracegraph server listening on :${port}`);
});

// Verify DB connectivity in the background so the server can still boot (and serve a clear
// 503 via errorHandler) even if CognoDB is temporarily unreachable at startup.
verifyConnection()
  .then(() => console.log("connected to graph database"))
  .catch((err) => console.error("could not verify database connection:", err.message));
