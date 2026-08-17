import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api.js";
import { useApi } from "../useApi.js";
import PageHeader from "../components/PageHeader.jsx";
import StatCard from "../components/StatCard.jsx";
import LoadingState from "../components/LoadingState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import EmptyState from "../components/EmptyState.jsx";
import Badge, { criticalityTone } from "../components/Badge.jsx";
import GraphView from "../components/GraphView.jsx";

function buildGraphData(componentId, componentName, impact) {
  const nodes = [{ id: componentId, label: componentName, color: "#ef5b5b", size: 10, kind: "component" }];
  const links = [];
  const seenRetailers = new Set();

  for (const product of impact.affectedProducts) {
    nodes.push({ id: product.id, label: product.name, color: "#3aa9ff", size: 7, kind: "product" });
    links.push({ source: componentId, target: product.id });

    for (const batch of product.batches) {
      if (!batch.retailer) continue;
      if (!seenRetailers.has(batch.retailer.id)) {
        seenRetailers.add(batch.retailer.id);
        nodes.push({ id: batch.retailer.id, label: batch.retailer.name, color: "#34d399", size: 5, kind: "retailer" });
      }
      const linkKey = `${product.id}->${batch.retailer.id}`;
      if (!links.some((l) => `${l.source}->${l.target}` === linkKey)) {
        links.push({ source: product.id, target: batch.retailer.id });
      }
    }
  }

  return { nodes, links };
}

export default function RecallImpact() {
  const { id } = useParams();
  const component = useApi(() => api.component(id), [id]);
  const impact = useApi(() => api.recallImpact(id), [id]);
  const [expanded, setExpanded] = useState(null);

  const graphData = useMemo(() => {
    if (component.status !== "success" || impact.status !== "success") return null;
    return buildGraphData(id, component.data.component.name, impact.data);
  }, [id, component.status, component.data, impact.status, impact.data]);

  if (component.status === "loading") return <LoadingState label="Loading component…" />;
  if (component.status === "error") return <ErrorState error={component.error} onRetry={component.retry} />;

  const { component: c, suppliers } = component.data;

  return (
    <div>
      <PageHeader
        eyebrow="Recall impact simulator"
        title={c.name}
        subtitle={`${c.category ?? "Component"} · supplied by ${suppliers.length ? suppliers.map((s) => s.name).join(", ") : "no suppliers on file"}${
          suppliers.length === 1 ? " (sole source)" : ""
        }`}
        actions={<Badge tone={criticalityTone(c.criticality)}>{c.criticality ?? "n/a"} criticality</Badge>}
      />

      {impact.status === "loading" && <LoadingState label="Tracing recall impact through the BOM tree…" />}
      {impact.status === "error" && <ErrorState error={impact.error} onRetry={impact.retry} />}

      {impact.status === "success" && impact.data.affectedProducts.length === 0 && (
        <EmptyState title="No downstream impact" message="This part isn't used in any finished product currently in the graph." />
      )}

      {impact.status === "success" && impact.data.affectedProducts.length > 0 && (
        <>
          <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatCard label="Products affected" value={impact.data.summary.productCount} />
            <StatCard label="Units in the field" value={impact.data.summary.totalUnits.toLocaleString()} hint="across all shipped batches" />
            <StatCard label="Retailers exposed" value={impact.data.summary.retailerCount} />
          </div>

          {graphData && (
            <>
              <h2 className="mb-3 text-lg font-semibold text-slate-100">Blast radius</h2>
              <GraphView nodes={graphData.nodes} links={graphData.links} height={440} />
              <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                <LegendDot color="#ef5b5b" label="Recalled component" />
                <LegendDot color="#3aa9ff" label="Affected product" />
                <LegendDot color="#34d399" label="Retailer that received shipments" />
              </div>
            </>
          )}

          <h2 className="mb-3 mt-10 text-lg font-semibold text-slate-100">Affected products</h2>
          <div className="space-y-2">
            {impact.data.affectedProducts.map((p) => (
              <div key={p.id} className="overflow-hidden rounded-xl border border-ink-700 bg-ink-900/60">
                <button
                  onClick={() => setExpanded(expanded === p.id ? null : p.id)}
                  className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left"
                >
                  <div>
                    <p className="font-medium text-slate-200">{p.name}</p>
                    <p className="text-xs text-slate-500">
                      {p.batches.length} batch{p.batches.length === 1 ? "" : "es"} ·{" "}
                      {p.batches.reduce((sum, b) => sum + (b.quantity ?? 0), 0).toLocaleString()} units manufactured
                    </p>
                  </div>
                  <span className="text-sm text-slate-500">{expanded === p.id ? "Hide batches ▲" : "Show batches ▼"}</span>
                </button>
                {expanded === p.id && (
                  <table className="min-w-full divide-y divide-ink-800 border-t border-ink-800 text-sm">
                    <thead className="bg-ink-950/40 text-left text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-2 font-medium">Lot</th>
                        <th className="px-4 py-2 font-medium">Manufactured</th>
                        <th className="px-4 py-2 font-medium">Quantity</th>
                        <th className="px-4 py-2 font-medium">Shipped to</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink-800">
                      {p.batches.map((b, i) => (
                        <tr key={`${b.id}-${i}`}>
                          <td className="px-4 py-2 text-slate-300">{b.lotNumber}</td>
                          <td className="px-4 py-2 text-slate-400">{b.manufacturedDate}</td>
                          <td className="px-4 py-2 text-slate-400">{b.quantity?.toLocaleString()}</td>
                          <td className="px-4 py-2 text-slate-400">{b.retailer?.name ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function LegendDot({ color, label }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}
