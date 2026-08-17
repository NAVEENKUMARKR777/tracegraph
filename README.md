# TraceGraph

**A supply-chain recall impact explorer, backed by [CognoDB](https://console.cognodb.com).**

Meridian Home & Outdoor is a fictional consumer-goods company (kettles, camp stoves, strollers, power tools, power banks — 25 products across 5 categories). TraceGraph lets anyone at Meridian answer the question that actually matters when something goes wrong upstream:

> *"We just found out a supplier's Li-ion cell batch might be defective. What do we recall?"*

Pick the component, hit simulate, and see every product it ends up in — however deep in the bill of materials — every batch manufactured, and every retailer those batches shipped to.

![Dashboard](docs/screenshots/dashboard.png)

---

## Why a graph database?

A recall doesn't stop at "which products use this part." A battery cell gets soldered into a *subassembly*, the subassembly goes into a *module*, the module goes into the *product*. The number of BOM levels varies by product — some parts are two hops from the finished good, others are four. You don't know the depth ahead of time, and you don't want to hardcode it.

In a relational schema, "how many levels down does this go" is exactly the question relational databases are bad at. You'd model the BOM as a self-referential `components` table (`parent_id -> id`) and then, to answer "what does this leaf part end up in," you'd write a **recursive CTE** to walk the closure, follow it with a join to a `product_components` table, then join again to `batches`, then again to `shipments`. Every additional hop is another join, and the recursive CTE has to be re-derived (or a materialized closure table maintained) any time the question changes shape — e.g. "which *suppliers*, not products, are exposed."

In TraceGraph this is one Cypher query ([`RECALL_IMPACT`](server/src/queries/cypher.js)):

```cypher
MATCH (c:Component {id: $componentId})
OPTIONAL MATCH (c)-[:SUBCOMPONENT_OF*0..6]->(ancestor:Component)
WITH c, collect(DISTINCT ancestor) + [c] AS affected
UNWIND affected AS comp
MATCH (comp)-[:USED_IN]->(p:Product)
WITH DISTINCT p
OPTIONAL MATCH (p)<-[:OF_PRODUCT]-(b:Batch)-[:SHIPPED_TO]->(r:Retailer)
RETURN p AS product, b AS batch, r AS retailer
```

`SUBCOMPONENT_OF*0..6` is a **variable-length traversal**: it climbs the BOM tree however many levels it actually has, for every component, without the query author knowing or caring how deep any given part sits. The same pattern — a relationship walked an unknown number of times — also powers the sole-source-risk scan and the supplier-exposure view, and none of them needed a schema change to add. That's the actual argument for a graph here: **the shape of the question ("how far does this reach?") matches the shape of the storage (nodes connected by typed edges) instead of fighting it through joins.**

The dataset is small (~400 nodes, ~1,200 relationships — comfortably inside CognoDB's free c0 tier), but the *traversal pattern* is the real-world one: this is the same class of query used for recall management, fraud ring detection, and dependency-impact analysis at any scale.

---

## Data model

```mermaid
graph LR
  Supplier -->|SUPPLIES| Component
  Component -->|SUBCOMPONENT_OF| Component
  Component -->|USED_IN| Product
  Product -->|MANUFACTURED_AT| Facility
  Facility -->|PRODUCED| Batch
  Batch -->|OF_PRODUCT| Product
  Batch -->|SHIPPED_TO| Retailer
```

| Node | Key properties | What it represents |
|---|---|---|
| `Supplier` | `name`, `country`, `tier` | A vendor that manufactures one or more components |
| `Component` | `name`, `category`, `criticality`, `kind` (`leaf` / `subassembly` / `module`) | A part, subassembly, or top-level module — the same label at every BOM level |
| `Product` | `name`, `sku`, `category`, `retailPrice` | A finished good Meridian sells |
| `Facility` | `name`, `location`, `type` | A manufacturing plant |
| `Batch` | `lotNumber`, `manufacturedDate`, `quantity` | A production run of a product |
| `Retailer` | `name`, `region` | A store a batch was shipped to |

`Component` is deliberately one label for parts at every level (leaf part, subassembly, module) rather than three separate labels — the recall/BOM traversal needs to walk `SUBCOMPONENT_OF` edges without caring which level it's at, and a single label with a `kind` property lets one Cypher pattern handle all of them. Relationship properties (`SUPPLIES.since`, `SUBCOMPONENT_OF.quantity`, `SHIPPED_TO.quantity`) hold the associative data that would otherwise need junction tables.

---

## Screenshots

| Dashboard — stats + single-source risk | Product BOM tree |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![BOM](docs/screenshots/product-detail-bom.png) |

| Recall impact simulator | Supplier exposure |
|---|---|
| ![Recall](docs/screenshots/recall-impact.png) | ![Supplier](docs/screenshots/supplier-detail.png) |

| Products | Database-unreachable state |
|---|---|
| ![Products](docs/screenshots/products.png) | ![Error state](docs/screenshots/db-unreachable.png) |

---

## Architecture

```
tracegraph/
├── server/                  Express API — the only thing that talks to CognoDB
│   ├── src/
│   │   ├── db.js            Driver singleton, connection verification, query runner
│   │   ├── serialize.js     Flattens Neo4j Node/Relationship/Path/Integer -> plain JSON
│   │   ├── queries/cypher.js  Every Cypher statement, documented, parameterised
│   │   ├── routes/          products.js, components.js, suppliers.js, meta.js
│   │   └── middleware/errorHandler.js  Maps DB-unreachable -> clean 503
│   └── scripts/seed.js      Generates + loads the demo dataset (idempotent, seeded RNG)
├── web/                     React + Vite + Tailwind SPA
│   └── src/
│       ├── api.js           Fetch wrapper, typed error kinds (network/database/not_found)
│       ├── useApi.js        Shared loading/error/success hook used by every page
│       ├── components/      GraphView (force-directed), Loading/Empty/Error states, Nav
│       └── pages/           Dashboard, Products, ProductDetail, Components, RecallImpact, Suppliers
├── docker-compose.yml        Local dev stack (bundled Neo4j stands in for CognoDB)
└── docker-compose.cognodb.yml  Override to point the stack at real CognoDB Cloud
```

**Why this split:** the server is the only component with database credentials — the browser never sees them. Every route follows the same shape: import a query from `cypher.js`, call `runQuery(query, params)`, return JSON. `runQuery` and `serialize.js` mean no route ever hand-rolls Neo4j-object-to-JSON conversion, and no route ever string-concatenates Cypher — every `$param` is bound through the official driver's parameter map.

---

## Setting up CognoDB Cloud

1. Go to **[console.cognodb.com/signup](https://console.cognodb.com/signup)** and create a free account (no credit card required).
2. From the console, create a **free (c0) instance** and pick a region. It provisions in under a minute.
3. Copy the connection URI (`bolt+s://<instance-id>.databases.cognodb.cloud`) and the generated password for user `cognodb` — **the password is shown once**, so save it immediately.

---

## Running locally

You need **Docker** (and Docker Compose, bundled with modern Docker Desktop). Nothing else — Node isn't required on your host, the containers build it in.

### 1. Configure environment

```bash
cp .env.example .env
```

Fill in your CognoDB credentials from the step above. (For quick local iteration you can skip this — see below.)

### 2. Local dev against a bundled Neo4j (no CognoDB account needed yet)

```bash
docker compose up --build
```

This starts a local Neo4j container as a drop-in stand-in for CognoDB (same Bolt protocol, same driver, zero code differences — see the comment at the top of `docker-compose.yml`), the API on **http://localhost:4000**, and the web app on **http://localhost:5173**.

Seed it:

```bash
docker compose exec server npm run seed
```

Open **http://localhost:5173**.

### 3. Point the stack at real CognoDB Cloud

With `.env` filled in from the setup step above:

```bash
docker compose -f docker-compose.yml -f docker-compose.cognodb.yml up --build
docker compose -f docker-compose.yml -f docker-compose.cognodb.yml run --rm server npm run seed
```

> **Note on Docker networking:** if `bolt+s://` connections to CognoDB time out from inside a container even though the host can reach it fine, it's almost always one of two well-known Docker Desktop quirks, both already worked around in this repo:
> - **MTU mismatch** dropping large TLS ClientHello packets (behind a VPN/virtual adapter) — worked around via the pinned `com.docker.network.driver.mtu: 1400` network in `docker-compose.yml`.
> - **Happy Eyeballs dual-stack racing** stalling on a dead NAT64-synthesised IPv6 route — worked around via `net.setDefaultAutoSelectFamily(false)` in `server/src/db.js`.
>
> Both were hit and diagnosed while building this app against a real CognoDB instance, not theoretical.

### Running without Docker

```bash
cd server && npm install && npm run dev     # needs NEO4J_URI/USER/PASSWORD in the environment
cd web && npm install && npm run dev
```

---

## The main queries, explained

All queries live in [`server/src/queries/cypher.js`](server/src/queries/cypher.js), each with a comment on what it answers and why. The headline ones:

- **`RECALL_IMPACT`** *(multi-hop, variable-depth)* — climbs the BOM tree from a component to every ancestor assembly, across to products, down to batches and out to retailers. Powers the recall simulator (`/recall/:id`).
- **`SOLE_SOURCE_RISK`** *(the "SQL finds this awkward" query)* — components with exactly one supplier that transitively feed 2+ products: `GROUP BY ... HAVING COUNT(supplier) = 1` joined against a recursive BOM closure, then joined again for product fan-out. One graph walk here; three stacked self-joins in SQL. Powers the dashboard's risk table.
- **`SUPPLIER_DETAIL`** *(multi-hop)* — a supplier's real exposure: not "how many parts do they make" but how many finished products depend on those parts once every BOM tree they sit in is walked.
- **`PRODUCT_CONNECTION`** *(shortest path)* — `shortestPath()` between two products through whatever shared suppliers/components connect them. No fixed relationship shape, no SQL equivalent without knowing the join path in advance.
- **`COMPONENT_SUBTREE`** *(multi-hop, 2+ relationship types)* — assembles a product's full bill of materials for the BOM tree visualization.

Every query is parameterised (`$componentId`, `$productId`, …) and run through the official `neo4j-driver`'s `session.run(cypher, params)` — there is no string concatenation of user input into Cypher anywhere in this codebase.

---

## Seed data

[`server/scripts/seed.js`](server/scripts/seed.js) generates a realistic dataset with a **seeded PRNG** (re-running it produces the same graph): 8 facilities, 20 suppliers, 20 retailers, 25 products, and a 3-level BOM tree per product (module → subassembly → leaf part) drawn from a shared pool of ~28 leaf components. A handful of safety-relevant parts (battery cells, food-contact seals, flame-retardant resin) are deliberately reused across many products and given a single sole supplier, so the recall and risk demos have real multi-product blast radius out of the box.

It's idempotent (`MERGE` on stable ids) — safe to re-run. Pass `--wipe` to clear the database first.

---

## Engineering notes

- **Secrets:** `NEO4J_URI` / `NEO4J_USER` / `NEO4J_PASSWORD` are read from environment variables only (`server/src/db.js`); `.env` is gitignored; `.env.example` ships with placeholders, never real credentials.
- **Error handling:** if CognoDB is unreachable, the driver throws `ServiceUnavailable`, which `middleware/errorHandler.js` turns into a `503 { error: "database_unreachable" }` — never a raw stack trace. The frontend's `ErrorState` component shows a friendly explanation and a retry button; every page (not just a global boundary) handles this via the shared `useApi` hook.
- **Serialization:** `server/src/serialize.js` recursively flattens whatever a query returns (bare nodes, relationships, `shortestPath()` results, maps of nodes) into plain JSON once, so routes don't hand-write conversion logic per query shape.

---

## Deployment

Deployed as two Railway services from this one repo, on Railway's [Railpack](https://railpack.com) builder. One important Railway quirk this repo works around: **Railway always prioritizes a literal `Dockerfile` at a service's root directory over any builder setting**, config-as-code included — so the frontend's dev-only Docker setup lives at `web/Dockerfile.dev` instead of `web/Dockerfile`, leaving Railpack free to build it natively (`npm run build` then `npm run start`, i.e. `vite preview`, which serves the SPA correctly on refresh/deep-link and listens on Railway's `$PORT`).

1. **New Project → Deploy from GitHub repo** → select this repo. Railway creates one service; set its **Settings → Root Directory** to `server`. `server/Dockerfile` is the only Dockerfile there, so Railway builds it directly (production `CMD ["npm", "start"]`, listens on Railway's injected `$PORT`).
   - **Variables:** `NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD` (your CognoDB Cloud credentials). Leave `CORS_ORIGIN` unset for now.
   - **Settings → Networking → Generate Domain** — note this URL (e.g. `https://server-production-xxxx.up.railway.app`).
2. In the same project, **+ New → GitHub Repo** (same repo again) for a second service. Set **Root Directory** to `web`. With no `Dockerfile` in that directory, Railpack auto-detects the Node/Vite app and runs `npm run start`.
   - **Variables:** `VITE_API_URL` = the backend URL from step 1.
   - **Generate Domain** — this is your live demo URL.
3. Back on the **server** service, set `CORS_ORIGIN` to the frontend URL from step 2 and let it redeploy.
4. Open the frontend URL and confirm the dashboard populates (no "can't reach API" banner). The CognoDB instance is already seeded — no need to re-run the seed script unless you want to reset it.

Other hosts work the same way in spirit: any Node host (Render, Fly.io) for `server/` with the same three DB env vars + `CORS_ORIGIN`; any static host (Vercel, Netlify) for `web/`'s `npm run build` → `dist/` output with `VITE_API_URL` set at build time. `web/Dockerfile.prod` (nginx-based) is a container-hosting alternative for platforms that let you fix the listen port.

**Live demo:** _add your hosted URL here after deploying._

---

## What I'd do next

- Move the sole-source-risk and supplier-exposure "reachable set" pattern into named, reusable Cypher (they currently repeat the ancestor-climb by hand) — fine at this scale, would extract as the query set grows.
- Add write paths (register a new batch/shipment) — everything here is read-only by design, since the interesting part of the assignment is the traversal, not CRUD.
- Pagination on `/products`, `/components`, `/suppliers` if the dataset grew past a few hundred rows per type.
