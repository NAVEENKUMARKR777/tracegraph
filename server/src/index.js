import "dotenv/config";
import express from "express";
import cors from "cors";
import morgan from "morgan";

import { verifyConnection } from "./db.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { products } from "./routes/products.js";
import { components } from "./routes/components.js";
import { suppliers } from "./routes/suppliers.js";
import { meta } from "./routes/meta.js";

const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN ?? "*" }));
app.use(morgan("dev"));
app.use(express.json());

app.use("/api", meta);
app.use("/api/products", products);
app.use("/api/components", components);
app.use("/api/suppliers", suppliers);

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
