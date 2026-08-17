import net from "node:net";
import neo4j from "neo4j-driver";
import { toPlain } from "./serialize.js";

// Node's Happy Eyeballs (RFC 8305) races an IPv4 and a DNS64-synthesised IPv6 connection
// attempt in parallel for every outbound socket. On networks where that synthesised IPv6
// route is a black hole (observed on Docker Desktop, and plausible on some cloud hosts) the
// dead IPv6 attempt stalls the whole connection instead of losing gracefully to the working
// IPv4 one, so bolt+s:// connections to CognoDB time out even though the host is reachable.
// Disabling auto-select makes every socket use plain, single-path IPv4/IPv6 resolution.
net.setDefaultAutoSelectFamily(false);

const { NEO4J_URI, NEO4J_USER, NEO4J_PASSWORD } = process.env;

if (!NEO4J_URI || !NEO4J_USER || !NEO4J_PASSWORD) {
  throw new Error(
    "Missing NEO4J_URI, NEO4J_USER or NEO4J_PASSWORD environment variables. " +
      "Copy .env.example, fill in your CognoDB connection details, and restart."
  );
}

// A single driver instance is reused for the process lifetime; the driver manages its own
// connection pool. This is the pattern CognoDB's docs and the Neo4j driver docs both call for.
export const driver = neo4j.driver(
  NEO4J_URI,
  neo4j.auth.basic(NEO4J_USER, NEO4J_PASSWORD),
  { disableLosslessIntegers: true }
);

export async function verifyConnection() {
  await driver.verifyConnectivity();
}

/**
 * Run a single parameterised Cypher statement in an auto-committed session and return
 * plain-JS records. Every route goes through this helper so query text and parameters are
 * always kept separate (no string-concatenated Cypher anywhere in the app).
 */
export async function runQuery(cypher, params = {}) {
  const session = driver.session();
  try {
    const result = await session.run(cypher, params);
    return result.records.map((record) => toPlain(record.toObject()));
  } finally {
    await session.close();
  }
}

export async function closeDriver() {
  await driver.close();
}
