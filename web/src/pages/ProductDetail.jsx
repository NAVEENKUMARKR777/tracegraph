import { useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import { useApi } from "../useApi.js";
import PageHeader from "../components/PageHeader.jsx";
import LoadingState from "../components/LoadingState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import EmptyState from "../components/EmptyState.jsx";
import Badge, { criticalityTone } from "../components/Badge.jsx";
import GraphView from "../components/GraphView.jsx";

const CRITICALITY_COLOR = { high: "#ef5b5b", medium: "#f5a524", low: "#34d399" };

function buildGraphData(product, bom) {
  const nodes = [
    { id: product.id, label: product.name, color: "#3aa9ff", size: 9, kind: "product" },
    ...bom.nodes.map((n) => {
      let color = "#8892a6";
      if (n.kind === "module") color = "#a78bfa";
      else if (n.kind === "subassembly") color = "#38bdf8";
      else color = CRITICALITY_COLOR[n.criticality] ?? "#8892a6";
      return { id: n.id, label: n.name, color, size: n.kind === "module" ? 7 : 5, kind: n.kind, criticality: n.criticality };
    }),
  ];
  const links = bom.edges.map((e) => ({ source: e.from, target: e.to }));
  return { nodes, links };
}

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const product = useApi(() => api.product(id), [id]);
  const bom = useApi(() => api.productBom(id), [id]);

  const graphData = useMemo(() => {
    if (product.status !== "success" || bom.status !== "success") return null;
    return buildGraphData(product.data.product, bom.data);
  }, [product.status, product.data, bom.status, bom.data]);

  if (product.status === "loading") return <LoadingState label="Loading product…" />;
  if (product.status === "error") return <ErrorState error={product.error} onRetry={product.retry} />;

  const { product: p, facility } = product.data;

  return (
    <div>
      <PageHeader
        eyebrow={p.category}
        title={p.name}
        subtitle={`${p.sku} · $${p.retailPrice?.toFixed(2)} · manufactured at ${facility?.name ?? "an unassigned facility"}${facility ? `, ${facility.location}` : ""}`}
        actions={
          <Link to="/products" className="rounded-lg bg-ink-800 px-3 py-1.5 text-sm font-medium text-slate-300 hover:bg-ink-700">
            ← All products
          </Link>
        }
      />

      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-lg font-semibold text-slate-100">Bill of materials</h2>
        <p className="text-xs text-slate-500">Traversed via SUBCOMPONENT_OF* — click a node to jump to its recall impact</p>
      </div>

      {bom.status === "loading" && <LoadingState label="Walking the BOM tree…" />}
      {bom.status === "error" && <ErrorState error={bom.error} onRetry={bom.retry} />}
      {bom.status === "success" && bom.data.nodes.length === 0 && (
        <EmptyState title="No components recorded" message="This product has no bill-of-materials data yet." />
      )}

      {graphData && graphData.nodes.length > 1 && (
        <>
          <GraphView
            nodes={graphData.nodes}
            links={graphData.links}
            height={460}
            onNodeClick={(node) => {
              if (node.kind && node.kind !== "product") navigate(`/recall/${node.id}`);
            }}
          />
          <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
            <LegendDot color="#3aa9ff" label="Product" />
            <LegendDot color="#a78bfa" label="Module" />
            <LegendDot color="#38bdf8" label="Subassembly" />
            <LegendDot color="#ef5b5b" label="High-criticality part" />
            <LegendDot color="#f5a524" label="Medium-criticality part" />
            <LegendDot color="#34d399" label="Low-criticality part" />
          </div>
        </>
      )}

      {bom.status === "success" && bom.data.nodes.length > 0 && (
        <div className="mt-8 overflow-hidden rounded-xl border border-ink-700">
          <table className="min-w-full divide-y divide-ink-800 text-sm">
            <thead className="bg-ink-900/60 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Part</th>
                <th className="px-4 py-3 font-medium">Level</th>
                <th className="px-4 py-3 font-medium">Criticality</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-800">
              {bom.data.nodes
                .slice()
                .sort((a, b) => (a.kind === "leaf") - (b.kind === "leaf") || a.name.localeCompare(b.name))
                .map((n) => (
                  <tr key={n.id} className="hover:bg-ink-900/40">
                    <td className="px-4 py-3 font-medium text-slate-200">{n.name}</td>
                    <td className="px-4 py-3 text-slate-400 capitalize">{n.kind}</td>
                    <td className="px-4 py-3">
                      <Badge tone={criticalityTone(n.criticality)}>{n.criticality ?? "n/a"}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {n.kind === "leaf" && (
                        <Link to={`/recall/${n.id}`} className="text-sm font-medium text-accent-400 hover:text-accent-300">
                          Simulate recall →
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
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
