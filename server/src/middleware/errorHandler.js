/**
 * Central error handler. The most important case this covers is the database being
 * unreachable (CognoDB free-tier instance asleep/network issue/bad credentials) — the
 * neo4j-driver throws a ServiceUnavailable or Neo4jError in that case, and we translate it
 * into a clean 503 the frontend can show a friendly "database unreachable" state for, instead
 * of a raw stack trace leaking to the client.
 */
export function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  console.error(`[error] ${req.method} ${req.path}:`, err.message);

  if (err.code === "ServiceUnavailable" || err.name === "ServiceUnavailable") {
    return res.status(503).json({
      error: "database_unreachable",
      message: "Could not reach the graph database. It may be asleep, unreachable, or misconfigured.",
    });
  }

  if (err.status === 404) {
    return res.status(404).json({ error: "not_found", message: err.message });
  }

  return res.status(500).json({ error: "internal_error", message: err.message });
}

export function notFound(message) {
  const err = new Error(message);
  err.status = 404;
  return err;
}

/** Wraps an async route handler so rejected promises reach errorHandler instead of hanging. */
export function asyncRoute(handler) {
  return (req, res, next) => handler(req, res, next).catch(next);
}
