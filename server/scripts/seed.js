/**
 * Seeds a realistic supply-chain dataset for TraceGraph: a fictional consumer-goods maker
 * ("Meridian Home & Outdoor") with 25 products across 5 categories, each broken into a
 * 3-level bill-of-materials tree (module -> subassembly -> leaf part), sourced from ~20
 * suppliers, manufactured at 8 facilities, shipped in batches to ~20 retailers.
 *
 * A handful of safety-relevant leaf parts (battery cells, food-contact seals) are
 * deliberately reused across many products and given a single sole supplier, so the
 * recall-impact and sole-source-risk demos have real, multi-product blast radius out of the
 * box rather than needing to be found by luck.
 *
 * Idempotent by default (MERGE on stable ids). Pass --wipe to delete all data first.
 */
import "dotenv/config";
import { driver, runQuery, closeDriver } from "../src/db.js";

// Deterministic PRNG so re-running the seed produces the same graph.
function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20260101);
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
const pickN = (arr, n) => {
  const pool = [...arr];
  const out = [];
  for (let i = 0; i < n && pool.length; i++) {
    out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  }
  return out;
};
const int = (min, max) => Math.floor(rng() * (max - min + 1)) + min;

const FACILITIES = [
  { id: "fac-shenzhen", name: "Shenzhen Assembly Plant", location: "Shenzhen, CN", type: "assembly" },
  { id: "fac-dongguan", name: "Dongguan Electronics Works", location: "Dongguan, CN", type: "assembly" },
  { id: "fac-hcmc", name: "Ho Chi Minh City Plant", location: "Ho Chi Minh City, VN", type: "assembly" },
  { id: "fac-monterrey", name: "Monterrey Manufacturing Center", location: "Monterrey, MX", type: "assembly" },
  { id: "fac-bangalore", name: "Bangalore Fabrication Unit", location: "Bangalore, IN", type: "assembly" },
  { id: "fac-katowice", name: "Katowice Precision Works", location: "Katowice, PL", type: "assembly" },
  { id: "fac-penang", name: "Penang Electronics Plant", location: "Penang, MY", type: "assembly" },
  { id: "fac-portland", name: "Portland Final-Fit Facility", location: "Portland, OR, US", type: "final-assembly" },
];

const SUPPLIERS = [
  { id: "sup-01", name: "Yantai PowerCell Co.", country: "China", tier: "tier2" },
  { id: "sup-02", name: "Foshan Precision Metals", country: "China", tier: "tier2" },
  { id: "sup-03", name: "Ningbo Polymer Industries", country: "China", tier: "tier3" },
  { id: "sup-04", name: "Suzhou Circuit Fab", country: "China", tier: "tier1" },
  { id: "sup-05", name: "Hanoi Wire & Cable", country: "Vietnam", tier: "tier2" },
  { id: "sup-06", name: "Danang Molded Plastics", country: "Vietnam", tier: "tier3" },
  { id: "sup-07", name: "Taichung Motor Works", country: "Taiwan", tier: "tier1" },
  { id: "sup-08", name: "Hsinchu Semiconductor", country: "Taiwan", tier: "tier1" },
  { id: "sup-09", name: "Busan Battery Systems", country: "South Korea", tier: "tier1" },
  { id: "sup-10", name: "Incheon Sensor Labs", country: "South Korea", tier: "tier2" },
  { id: "sup-11", name: "Rhein Fastener GmbH", country: "Germany", tier: "tier3" },
  { id: "sup-12", name: "Bavaria Optics & LED", country: "Germany", tier: "tier2" },
  { id: "sup-13", name: "Monterrey Rubber & Seal", country: "Mexico", tier: "tier3" },
  { id: "sup-14", name: "Guadalajara Injection Molding", country: "Mexico", tier: "tier2" },
  { id: "sup-15", name: "Chennai Wire Harness Co.", country: "India", tier: "tier2" },
  { id: "sup-16", name: "Pune Springs & Fasteners", country: "India", tier: "tier3" },
  { id: "sup-17", name: "Penang Chip Assembly", country: "Malaysia", tier: "tier1" },
  { id: "sup-18", name: "Rayong Food-Grade Silicone", country: "Thailand", tier: "tier3" },
  { id: "sup-19", name: "Portland Precision Tooling", country: "United States", tier: "tier1" },
  { id: "sup-20", name: "Ohio Alloy Castings", country: "United States", tier: "tier2" },
];

const RETAILERS = [
  { id: "ret-01", name: "Northgate Outfitters", region: "US-West" },
  { id: "ret-02", name: "TrailMart", region: "US-West" },
  { id: "ret-03", name: "CircuitBarn", region: "US-East" },
  { id: "ret-04", name: "HomeHaven", region: "US-East" },
  { id: "ret-05", name: "BrightBaby Co.", region: "US-East" },
  { id: "ret-06", name: "Prairie Home Supply", region: "US-Central" },
  { id: "ret-07", name: "Coastal Kitchenware", region: "US-West" },
  { id: "ret-08", name: "Summit Camp & Trail", region: "US-Central" },
  { id: "ret-09", name: "EuroHome Direct", region: "EU" },
  { id: "ret-10", name: "Nordic Outfitters", region: "EU" },
  { id: "ret-11", name: "Berlin Warenhaus", region: "EU" },
  { id: "ret-12", name: "Iberia Home Goods", region: "EU" },
  { id: "ret-13", name: "Tokyo Living Store", region: "APAC" },
  { id: "ret-14", name: "Sydney Outdoor Co.", region: "APAC" },
  { id: "ret-15", name: "Singapore HomeMart", region: "APAC" },
  { id: "ret-16", name: "Seoul Family Goods", region: "APAC" },
  { id: "ret-17", name: "GreenLeaf General Store", region: "US-Central" },
  { id: "ret-18", name: "Cascade Retail Group", region: "US-West" },
  { id: "ret-19", name: "Toronto Home & Trail", region: "CA" },
  { id: "ret-20", name: "Vancouver Outfitters", region: "CA" },
];

// Shared leaf parts. Safety-relevant ones are marked criticality "high" and, below, are
// deliberately given exactly one supplier so the sole-source-risk query has real hits.
const LEAF_COMPONENTS = [
  { id: "leaf-liion-cell", name: "Li-ion 18650 Cell", category: "Electronics", criticality: "high" },
  { id: "leaf-lipoly-pack", name: "LiPo Battery Pack 3.7V", category: "Electronics", criticality: "high" },
  { id: "leaf-pcb-a", name: "PCB Assembly Rev A", category: "Electronics", criticality: "medium" },
  { id: "leaf-pcb-b", name: "PCB Assembly Rev B", category: "Electronics", criticality: "medium" },
  { id: "leaf-usbc-ic", name: "USB-C Charging IC", category: "Electronics", criticality: "medium" },
  { id: "leaf-bt-module", name: "Bluetooth 5.0 Module", category: "Electronics", criticality: "low" },
  { id: "leaf-buck-converter", name: "Buck Converter Chip", category: "Electronics", criticality: "medium" },
  { id: "leaf-led-driver", name: "LED Driver Board", category: "Electronics", criticality: "low" },
  { id: "leaf-thermal-fuse", name: "Thermal Fuse", category: "Electronics", criticality: "high" },
  { id: "leaf-hall-sensor", name: "Hall Effect Sensor", category: "Electronics", criticality: "low" },
  { id: "leaf-tactile-button", name: "Tactile Push Button", category: "Electronics", criticality: "low" },
  { id: "leaf-ceramic-cap", name: "Ceramic Capacitor 10uF", category: "Electronics", criticality: "low" },
  { id: "leaf-bldc-motor", name: "Brushless DC Motor 12V", category: "Mechanical", criticality: "medium" },
  { id: "leaf-bearing-608", name: "Stainless Steel Bearing 608", category: "Mechanical", criticality: "low" },
  { id: "leaf-screw-m3", name: "M3x10 Steel Screw", category: "Mechanical", criticality: "low" },
  { id: "leaf-screw-m4", name: "M4x16 Steel Screw", category: "Mechanical", criticality: "low" },
  { id: "leaf-spring", name: "Compression Spring 5mm", category: "Mechanical", criticality: "low" },
  { id: "leaf-nylon-gear", name: "Nylon Gear 24T", category: "Mechanical", criticality: "medium" },
  { id: "leaf-alu-housing", name: "Aluminum Housing Shell", category: "Mechanical", criticality: "low" },
  { id: "leaf-abs-housing", name: "ABS Plastic Housing", category: "Mechanical", criticality: "medium" },
  { id: "leaf-rubber-grip", name: "Rubber Grip Sleeve", category: "Mechanical", criticality: "low" },
  { id: "leaf-gasket", name: "Silicone Gasket Ring", category: "Mechanical", criticality: "medium" },
  { id: "leaf-foodsafe-seal", name: "Food-Grade Silicone Seal", category: "Material", criticality: "high" },
  { id: "leaf-flame-resin", name: "Flame-Retardant ABS Resin", category: "Material", criticality: "high" },
  { id: "leaf-eva-foam", name: "EVA Foam Padding", category: "Material", criticality: "low" },
  { id: "leaf-powder-coat", name: "Powder-Coat Finish Batch", category: "Material", criticality: "low" },
  { id: "leaf-power-cord", name: "AC Power Cord 1.8m", category: "Electrical", criticality: "high" },
  { id: "leaf-copper-wire", name: "18AWG Copper Wire Spool", category: "Electrical", criticality: "medium" },
];

// Sole-sourced, safety-relevant parts — one certified supplier each, on purpose.
const SOLE_SOURCE = {
  "leaf-liion-cell": "sup-09",
  "leaf-lipoly-pack": "sup-01",
  "leaf-thermal-fuse": "sup-08",
  "leaf-foodsafe-seal": "sup-18",
  "leaf-flame-resin": "sup-03",
  "leaf-power-cord": "sup-04",
};

const CATEGORIES = ["Kitchen Appliances", "Outdoor & Camping", "Baby & Nursery", "Personal Electronics", "Power Tools"];

const PRODUCTS = [
  { id: "prod-standmixer", name: "Vero Stand Mixer", category: "Kitchen Appliances", sku: "MER-KA-101", retailPrice: 189.99, hasBattery: false, foodContact: true },
  { id: "prod-kettle", name: "Aria Electric Kettle", category: "Kitchen Appliances", sku: "MER-KA-102", retailPrice: 49.99, hasBattery: false, foodContact: true },
  { id: "prod-blender", name: "Blendcraft Pro Blender", category: "Kitchen Appliances", sku: "MER-KA-103", retailPrice: 89.99, hasBattery: false, foodContact: true },
  { id: "prod-toaster", name: "Sunrise Toaster Oven", category: "Kitchen Appliances", sku: "MER-KA-104", retailPrice: 74.99, hasBattery: false, foodContact: true },
  { id: "prod-grinder", name: "Grindwell Coffee Grinder", category: "Kitchen Appliances", sku: "MER-KA-105", retailPrice: 39.99, hasBattery: false, foodContact: true },

  { id: "prod-camp-stove", name: "Basecamp Dual Stove", category: "Outdoor & Camping", sku: "MER-OC-201", retailPrice: 64.99, hasBattery: false, foodContact: false },
  { id: "prod-lantern", name: "Nightfall LED Lantern", category: "Outdoor & Camping", sku: "MER-OC-202", retailPrice: 34.99, hasBattery: true, foodContact: false },
  { id: "prod-cooler", name: "Glacier Insulated Cooler", category: "Outdoor & Camping", sku: "MER-OC-203", retailPrice: 129.99, hasBattery: false, foodContact: false },
  { id: "prod-campchair", name: "Ridgeline Folding Camp Chair", category: "Outdoor & Camping", sku: "MER-OC-204", retailPrice: 44.99, hasBattery: false, foodContact: false },
  { id: "prod-powerstation", name: "Voyager Portable Power Station", category: "Outdoor & Camping", sku: "MER-OC-205", retailPrice: 299.99, hasBattery: true, foodContact: false },

  { id: "prod-stroller", name: "Meadow Deluxe Stroller", category: "Baby & Nursery", sku: "MER-BN-301", retailPrice: 249.99, hasBattery: false, foodContact: false },
  { id: "prod-monitor", name: "Lullaby Baby Monitor", category: "Baby & Nursery", sku: "MER-BN-302", retailPrice: 79.99, hasBattery: true, foodContact: false },
  { id: "prod-warmer", name: "WarmNest Bottle Warmer", category: "Baby & Nursery", sku: "MER-BN-303", retailPrice: 34.99, hasBattery: false, foodContact: true },
  { id: "prod-carseat", name: "SafeHarbor Convertible Car Seat", category: "Baby & Nursery", sku: "MER-BN-304", retailPrice: 219.99, hasBattery: false, foodContact: false },
  { id: "prod-humidifier", name: "Starlight Nightlight Humidifier", category: "Baby & Nursery", sku: "MER-BN-305", retailPrice: 44.99, hasBattery: false, foodContact: false },

  { id: "prod-powerbank", name: "Voltpack 20000mAh Power Bank", category: "Personal Electronics", sku: "MER-PE-401", retailPrice: 39.99, hasBattery: true, foodContact: false },
  { id: "prod-speaker", name: "Echoline Bluetooth Speaker", category: "Personal Electronics", sku: "MER-PE-402", retailPrice: 59.99, hasBattery: true, foodContact: false },
  { id: "prod-earbudscase", name: "AirCase Wireless Earbuds", category: "Personal Electronics", sku: "MER-PE-403", retailPrice: 29.99, hasBattery: true, foodContact: false },
  { id: "prod-smartplug", name: "Nexus Smart Plug", category: "Personal Electronics", sku: "MER-PE-404", retailPrice: 19.99, hasBattery: false, foodContact: false },
  { id: "prod-usbhub", name: "Junction USB-C Hub", category: "Personal Electronics", sku: "MER-PE-405", retailPrice: 24.99, hasBattery: false, foodContact: false },

  { id: "prod-drill", name: "Ironclad Cordless Drill", category: "Power Tools", sku: "MER-PT-501", retailPrice: 99.99, hasBattery: true, foodContact: false },
  { id: "prod-saw", name: "Timberline Circular Saw", category: "Power Tools", sku: "MER-PT-502", retailPrice: 119.99, hasBattery: true, foodContact: false },
  { id: "prod-blower", name: "Gustwind Battery Leaf Blower", category: "Power Tools", sku: "MER-PT-503", retailPrice: 84.99, hasBattery: true, foodContact: false },
  { id: "prod-grinder-tool", name: "Forgeline Angle Grinder", category: "Power Tools", sku: "MER-PT-504", retailPrice: 74.99, hasBattery: true, foodContact: false },
  { id: "prod-impactdriver", name: "Torqueline Impact Driver", category: "Power Tools", sku: "MER-PT-505", retailPrice: 94.99, hasBattery: true, foodContact: false },
];

const FACILITY_BY_CATEGORY = {
  "Kitchen Appliances": ["fac-dongguan", "fac-shenzhen"],
  "Outdoor & Camping": ["fac-hcmc", "fac-monterrey"],
  "Baby & Nursery": ["fac-bangalore", "fac-katowice"],
  "Personal Electronics": ["fac-shenzhen", "fac-penang"],
  "Power Tools": ["fac-monterrey", "fac-portland"],
};

const MODULE_LABELS = ["Housing Assembly", "Control Board Assembly", "Drive Unit", "Power Assembly"];
const SUB_LABELS = ["Core Module", "Interface Module", "Retention Module"];

function buildGraph() {
  const components = [...LEAF_COMPONENTS.map((c) => ({ ...c, kind: "leaf" }))];
  const subcomponentOf = []; // { childId, parentId, quantity }
  const usedIn = []; // { componentId, productId, quantity }
  const supplies = []; // { supplierId, componentId }
  const batches = [];
  const producedAt = []; // { facilityId, batchId }
  const ofProduct = []; // { batchId, productId }
  const shippedTo = []; // { batchId, retailerId, date, quantity }
  const productFacility = []; // { productId, facilityId }

  for (const product of PRODUCTS) {
    const facilityId = pick(FACILITY_BY_CATEGORY[product.category]);
    productFacility.push({ productId: product.id, facilityId });

    const moduleCount = int(2, 3);
    const modules = pickN(MODULE_LABELS, moduleCount);

    modules.forEach((label, mi) => {
      const moduleId = `${product.id}-mod-${mi + 1}`;
      components.push({ id: moduleId, name: `${product.name} ${label}`, category: "Assembly", criticality: "medium", kind: "module" });
      usedIn.push({ componentId: moduleId, productId: product.id, quantity: 1 });

      const subCount = int(2, 2);
      pickN(SUB_LABELS, subCount).forEach((subLabel, si) => {
        const subId = `${moduleId}-sub-${si + 1}`;
        components.push({ id: subId, name: `${label} ${subLabel}`, category: "Subassembly", criticality: "low", kind: "subassembly" });
        subcomponentOf.push({ childId: subId, parentId: moduleId, quantity: 1 });

        // pick 2-3 leaf parts, biased toward category-relevant ones
        let pool = LEAF_COMPONENTS;
        if (label === "Power Assembly" && product.hasBattery) {
          pool = LEAF_COMPONENTS.filter((c) => ["leaf-liion-cell", "leaf-lipoly-pack", "leaf-thermal-fuse", "leaf-buck-converter", "leaf-power-cord", "leaf-copper-wire"].includes(c.id));
        } else if (label === "Control Board Assembly") {
          pool = LEAF_COMPONENTS.filter((c) => c.category === "Electronics");
        } else if (product.foodContact && si === 0) {
          pool = LEAF_COMPONENTS.filter((c) => ["leaf-foodsafe-seal", "leaf-gasket", "leaf-abs-housing", "leaf-flame-resin"].includes(c.id));
        } else {
          pool = LEAF_COMPONENTS.filter((c) => c.category === "Mechanical" || c.category === "Material");
        }
        if (pool.length === 0) pool = LEAF_COMPONENTS;

        const leaves = pickN(pool, Math.min(int(2, 3), pool.length));
        for (const leaf of leaves) {
          subcomponentOf.push({ childId: leaf.id, parentId: subId, quantity: int(1, 4) });
        }
      });
    });

    // batches + shipments
    const batchCount = int(3, 5);
    for (let b = 0; b < batchCount; b++) {
      const batchId = `${product.id}-batch-${b + 1}`;
      const month = int(1, 12);
      const day = int(1, 28);
      const manufacturedDate = `2025-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const quantity = int(800, 6000);
      batches.push({ id: batchId, lotNumber: `LOT-${product.sku}-${2500 + b}`, manufacturedDate, quantity });
      producedAt.push({ facilityId, batchId });
      ofProduct.push({ batchId, productId: product.id });

      for (const retailer of pickN(RETAILERS, int(1, 3))) {
        shippedTo.push({
          batchId,
          retailerId: retailer.id,
          date: manufacturedDate,
          quantity: int(100, Math.min(quantity, 2000)),
        });
      }
    }
  }

  // de-dupe components by id (leaf components appear once already; modules/subs are unique by construction)
  const uniqueComponents = [...new Map(components.map((c) => [c.id, c])).values()];

  // supplier relationships: sole-sourced leaves get exactly the assigned supplier; everything
  // else (and every leaf not in SOLE_SOURCE) gets 1-2 suppliers at random.
  for (const leaf of LEAF_COMPONENTS) {
    if (SOLE_SOURCE[leaf.id]) {
      supplies.push({ supplierId: SOLE_SOURCE[leaf.id], componentId: leaf.id });
    } else {
      for (const s of pickN(SUPPLIERS, int(1, 2))) {
        supplies.push({ supplierId: s.id, componentId: leaf.id });
      }
    }
  }

  return { components: uniqueComponents, subcomponentOf, usedIn, supplies, batches, producedAt, ofProduct, shippedTo, productFacility };
}

async function wipe() {
  console.log("wiping existing data...");
  await runQuery("MATCH (n) DETACH DELETE n");
}

async function seed() {
  const graph = buildGraph();

  console.log("loading reference nodes...");
  await runQuery(`UNWIND $rows AS row MERGE (f:Facility {id: row.id}) SET f += row`, { rows: FACILITIES });
  await runQuery(`UNWIND $rows AS row MERGE (s:Supplier {id: row.id}) SET s += row`, { rows: SUPPLIERS });
  await runQuery(`UNWIND $rows AS row MERGE (r:Retailer {id: row.id}) SET r += row`, { rows: RETAILERS });
  await runQuery(`UNWIND $rows AS row MERGE (p:Product {id: row.id}) SET p += row`, { rows: PRODUCTS });

  console.log(`loading ${graph.components.length} components...`);
  await runQuery(`UNWIND $rows AS row MERGE (c:Component {id: row.id}) SET c += row`, { rows: graph.components });

  console.log(`loading ${graph.batches.length} batches...`);
  await runQuery(`UNWIND $rows AS row MERGE (b:Batch {id: row.id}) SET b += row`, { rows: graph.batches });

  console.log("wiring relationships...");
  await runQuery(
    `UNWIND $rows AS row
     MATCH (p:Product {id: row.productId}), (f:Facility {id: row.facilityId})
     MERGE (p)-[:MANUFACTURED_AT]->(f)`,
    { rows: graph.productFacility }
  );
  await runQuery(
    `UNWIND $rows AS row
     MATCH (s:Supplier {id: row.supplierId}), (c:Component {id: row.componentId})
     MERGE (s)-[:SUPPLIES]->(c)`,
    { rows: graph.supplies }
  );
  await runQuery(
    `UNWIND $rows AS row
     MATCH (child:Component {id: row.childId}), (parent:Component {id: row.parentId})
     MERGE (child)-[rel:SUBCOMPONENT_OF]->(parent)
     SET rel.quantity = row.quantity`,
    { rows: graph.subcomponentOf }
  );
  await runQuery(
    `UNWIND $rows AS row
     MATCH (c:Component {id: row.componentId}), (p:Product {id: row.productId})
     MERGE (c)-[rel:USED_IN]->(p)
     SET rel.quantity = row.quantity`,
    { rows: graph.usedIn }
  );
  await runQuery(
    `UNWIND $rows AS row
     MATCH (f:Facility {id: row.facilityId}), (b:Batch {id: row.batchId})
     MERGE (f)-[:PRODUCED]->(b)`,
    { rows: graph.producedAt }
  );
  await runQuery(
    `UNWIND $rows AS row
     MATCH (b:Batch {id: row.batchId}), (p:Product {id: row.productId})
     MERGE (b)-[:OF_PRODUCT]->(p)`,
    { rows: graph.ofProduct }
  );
  await runQuery(
    `UNWIND $rows AS row
     MATCH (b:Batch {id: row.batchId}), (r:Retailer {id: row.retailerId})
     MERGE (b)-[rel:SHIPPED_TO]->(r)
     SET rel.date = row.date, rel.quantity = row.quantity`,
    { rows: graph.shippedTo }
  );

  const counts = await runQuery(
    `MATCH (n) RETURN labels(n)[0] AS label, count(*) AS count ORDER BY count DESC`
  );
  console.log("done. node counts:", counts);
}

async function main() {
  if (process.argv.includes("--wipe")) await wipe();
  await seed();
  await closeDriver();
}

main().catch((err) => {
  console.error("seed failed:", err);
  process.exit(1);
});
