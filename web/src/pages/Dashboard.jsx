import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useApi } from "../useApi.js";
import PageHeader from "../components/PageHeader.jsx";
import StatCard from "../components/StatCard.jsx";
import LoadingState from "../components/LoadingState.jsx";
import ErrorState from "../components/ErrorState.jsx";
import EmptyState from "../components/EmptyState.jsx";
import Badge, { criticalityTone } from "../components/Badge.jsx";

const LABEL_COPY = {
  Product: "Products",
  Component: "Components",
  Supplier: "Suppliers",
  Facility: "Facilities",
  Batch: "Batches",
  Retailer: "Retailers",
};

export default function Dashboard() {
  const stats = useApi(api.stats, []);
  const risk = useApi(api.soleSourceRisk, []);

  return (
    <div>
      <PageHeader
        eyebrow="Supply chain graph"
        title="TraceGraph"
        subtitle="Explore Meridian Home & Outdoor's supply chain: which suppliers feed which parts, which parts end up in which products, and — if something goes wrong — exactly how far a recall reaches."
      />

      {stats.status === "loading" && <LoadingState label="Loading graph stats…" />}
      {stats.status === "error" && <ErrorState error={stats.error} onRetry={stats.retry} />}
      {stats.status === "success" && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {stats.data.map((row) => (
            <StatCard key={row.label} label={LABEL_COPY[row.label] ?? row.label} value={row.count.toLocaleString()} />
          ))}
        </div>
      )}

      <div className="mt-10">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-semibold text-slate-100">Single-source risk</h2>
          <p className="text-xs text-slate-500">Parts with exactly one supplier, feeding 2+ products</p>
        </div>

        {risk.status === "loading" && <LoadingState label="Scanning the supplier graph…" />}
        {risk.status === "error" && <ErrorState error={risk.error} onRetry={risk.retry} />}
        {risk.status === "success" && risk.data.length === 0 && (
          <EmptyState title="No single-source risk found" message="Every widely-used part currently has more than one qualified supplier." />
        )}
        {risk.status === "success" && risk.data.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-ink-700">
            <table className="min-w-full divide-y divide-ink-800 text-sm">
              <thead className="bg-ink-900/60 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Component</th>
                  <th className="px-4 py-3 font-medium">Criticality</th>
                  <th className="px-4 py-3 font-medium">Sole supplier</th>
                  <th className="px-4 py-3 font-medium">Products exposed</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-800">
                {risk.data.map((row) => (
                  <tr key={row.component.id} className="hover:bg-ink-900/40">
                    <td className="px-4 py-3 font-medium text-slate-200">{row.component.name}</td>
                    <td className="px-4 py-3">
                      <Badge tone={criticalityTone(row.component.criticality)}>{row.component.criticality}</Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-400">{row.supplier.name}</td>
                    <td className="px-4 py-3 text-slate-400">{row.products.length}</td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/recall/${row.component.id}`} className="text-sm font-medium text-accent-400 hover:text-accent-300">
                        Simulate recall →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
