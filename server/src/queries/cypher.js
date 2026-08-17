/**
 * Every Cypher statement the app runs, in one place, each documented with what it answers
 * and why it needs a graph. All statements are parameterised ($name placeholders) and run
 * through the official neo4j-driver — nothing here is ever string-concatenated.
 *
 * Data model (see README for the full diagram):
 *   (:Supplier)-[:SUPPLIES]->(:Component)
 *   (:Component)-[:SUBCOMPONENT_OF]->(:Component)   // child -> parent, forms a BOM tree
 *   (:Component)-[:USED_IN]->(:Product)
 *   (:Product)-[:MANUFACTURED_AT]->(:Facility)
 *   (:Facility)-[:PRODUCED]->(:Batch)-[:OF_PRODUCT]->(:Product)
 *   (:Batch)-[:SHIPPED_TO]->(:Retailer)
 */

export const STATS = /* cypher */ `
  MATCH (n)
  WHERE size(labels(n)) > 0
  RETURN labels(n)[0] AS label, count(*) AS count
  ORDER BY count DESC
`;

export const SEARCH = /* cypher */ `
  MATCH (n)
  WHERE (n:Product OR n:Component OR n:Supplier OR n:Retailer)
    AND toLower(n.name) CONTAINS toLower($term)
  RETURN labels(n)[0] AS type, n.id AS id, n.name AS name, n.category AS category
  ORDER BY n.name
  LIMIT 20
`;

export const LIST_PRODUCTS = /* cypher */ `
  MATCH (p:Product)
  OPTIONAL MATCH (p)-[:MANUFACTURED_AT]->(f:Facility)
  RETURN p.id AS id, p.name AS name, p.category AS category, p.sku AS sku,
         p.retailPrice AS retailPrice, f.name AS facility
  ORDER BY p.name
`;

export const GET_PRODUCT = /* cypher */ `
  MATCH (p:Product {id: $id})
  OPTIONAL MATCH (p)-[:MANUFACTURED_AT]->(f:Facility)
  RETURN p AS product, f AS facility
`;

// Requirement: "at least one multi-hop traversal (2 hops or more)".
// Bill of materials for a product: every component used directly in the product, plus every
// subcomponent nested beneath those (arbitrary depth, via SUBCOMPONENT_OF*). A relational
// schema would need a recursive CTE self-joined against a component table to do this, and it
// would still need a second join back to whichever "used in" table links components to
// products at each level of the recursion.
export const PRODUCT_TOP_COMPONENTS = /* cypher */ `
  MATCH (c:Component)-[u:USED_IN]->(p:Product {id: $productId})
  RETURN c AS component, u.quantity AS quantity
`;

export const COMPONENT_SUBTREE = /* cypher */ `
  UNWIND $topIds AS topId
  MATCH path = (sub:Component)-[:SUBCOMPONENT_OF*1..6]->(top:Component {id: topId})
  RETURN [n IN nodes(path) | n] AS nodes,
         [r IN relationships(path) | {from: startNode(r).id, to: endNode(r).id, quantity: r.quantity}] AS edges
`;

// Requirement: "at least one query a relational database would find awkward."
// Recall impact trace: given one contaminated/defective component, walk UP the BOM tree
// (SUBCOMPONENT_OF*, unbounded direction/depth unknown ahead of time) to every assembly that
// contains it, across to the finished products, down to the manufactured batches, and out to
// the retailers those batches shipped to. This is a variable-depth graph reachability
// question threaded through four different relationship types in one hop-by-hop walk — in
// SQL it's a recursive CTE just to climb the BOM, then three more joins layered on top, and
// the recursion depth (how many assembly levels exist) has to be guessed or capped in advance.
export const RECALL_IMPACT = /* cypher */ `
  MATCH (c:Component {id: $componentId})
  OPTIONAL MATCH (c)-[:SUBCOMPONENT_OF*0..6]->(ancestor:Component)
  WITH c, collect(DISTINCT ancestor) + [c] AS affected
  UNWIND affected AS comp
  MATCH (comp)-[:USED_IN]->(p:Product)
  WITH DISTINCT p
  OPTIONAL MATCH (p)<-[:OF_PRODUCT]-(b:Batch)-[:SHIPPED_TO]->(r:Retailer)
  RETURN p AS product, b AS batch, r AS retailer
  ORDER BY p.name, b.lotNumber
`;

export const GET_COMPONENT = /* cypher */ `
  MATCH (c:Component {id: $id})
  OPTIONAL MATCH (s:Supplier)-[:SUPPLIES]->(c)
  RETURN c AS component, collect(DISTINCT s) AS suppliers
`;

export const LIST_COMPONENTS = /* cypher */ `
  MATCH (c:Component)
  RETURN c.id AS id, c.name AS name, c.category AS category, c.criticality AS criticality
  ORDER BY c.name
`;

export const LIST_SUPPLIERS = /* cypher */ `
  MATCH (s:Supplier)
  OPTIONAL MATCH (s)-[:SUPPLIES]->(c:Component)
  RETURN s.id AS id, s.name AS name, s.country AS country, s.tier AS tier,
         count(DISTINCT c) AS componentCount
  ORDER BY s.name
`;

// Multi-hop: a supplier's real exposure isn't "how many components do they make" — it's how
// many finished products ultimately depend on those components once you walk every BOM tree
// those components sit in. Two graph hops (SUPPLIES then SUBCOMPONENT_OF* then USED_IN) that
// would otherwise be three separate joined subqueries unioned together.
export const SUPPLIER_DETAIL = /* cypher */ `
  MATCH (s:Supplier {id: $id})
  OPTIONAL MATCH (s)-[:SUPPLIES]->(c:Component)
  WITH s, collect(DISTINCT c) AS suppliedComponents
  UNWIND (CASE WHEN size(suppliedComponents) = 0 THEN [null] ELSE suppliedComponents END) AS c
  OPTIONAL MATCH (c)-[:SUBCOMPONENT_OF*0..6]->(ancestor:Component)
  WITH s, suppliedComponents, collect(DISTINCT ancestor) + [x IN suppliedComponents WHERE x IS NOT NULL] AS reachable
  UNWIND (CASE WHEN size(reachable) = 0 THEN [null] ELSE reachable END) AS comp
  OPTIONAL MATCH (comp)-[:USED_IN]->(p:Product)
  RETURN s AS supplier, suppliedComponents, collect(DISTINCT p) AS exposedProducts
`;

// Requirement: another "awkward in relational" analytic query. Single-source risk: components
// that have exactly one supplier AND feed into several finished products. In SQL this is a
// GROUP BY ... HAVING COUNT(supplier) = 1 joined against the same recursive BOM closure used
// above, then joined again for the product fan-out count — three non-trivial layers stacked on
// a self-referential table. Here it's a natural walk outward from each component.
export const SOLE_SOURCE_RISK = /* cypher */ `
  MATCH (s:Supplier)-[:SUPPLIES]->(c:Component)
  WITH c, collect(DISTINCT s) AS suppliers
  WHERE size(suppliers) = 1
  OPTIONAL MATCH (c)-[:SUBCOMPONENT_OF*0..6]->(ancestor:Component)
  WITH c, suppliers[0] AS supplier, collect(DISTINCT ancestor) + [c] AS reachable
  UNWIND reachable AS comp
  MATCH (comp)-[:USED_IN]->(p:Product)
  WITH c, supplier, collect(DISTINCT p) AS products
  WHERE size(products) >= 2
  RETURN c AS component, supplier, products
  ORDER BY size(products) DESC
  LIMIT 25
`;

// Bonus: shortest path between two products through whatever shared suppliers/components
// connect them. A "how are these related" question with an unknown-shape answer — exactly
// what graph shortest-path traversal is for, and exactly what SQL has no native primitive for.
export const PRODUCT_CONNECTION = /* cypher */ `
  MATCH (p1:Product {id: $id1}), (p2:Product {id: $id2})
  MATCH path = shortestPath((p1)-[:USED_IN|SUBCOMPONENT_OF|SUPPLIES*..10]-(p2))
  RETURN path
`;
