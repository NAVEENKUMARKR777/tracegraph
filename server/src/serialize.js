import neo4j from "neo4j-driver";

/**
 * Recursively flattens Neo4j driver types (Node, Relationship, Path, Integer) into plain
 * JSON-safe values. Every route runs its result through this once, so query shapes can
 * change (return a node here, a path there, a map of nodes+rels somewhere else) without
 * each route needing its own bespoke serialisation logic.
 */
export function toPlain(value) {
  if (value === null || value === undefined) return value;

  if (neo4j.isInt(value)) return value.toNumber();

  if (Array.isArray(value)) return value.map(toPlain);

  if (value instanceof neo4j.types.Node) {
    return { ...toPlain(value.properties), _labels: value.labels };
  }

  if (value instanceof neo4j.types.Relationship) {
    return { ...toPlain(value.properties), _type: value.type };
  }

  if (value instanceof neo4j.types.Path) {
    return value.segments.map((segment) => ({
      start: toPlain(segment.start),
      relationship: toPlain(segment.relationship),
      end: toPlain(segment.end),
    }));
  }

  if (typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, val]) => [key, toPlain(val)]));
  }

  return value;
}
